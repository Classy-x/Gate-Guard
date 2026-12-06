import { Request, Response } from 'express';
import { redis } from '../redis.js';
import { db, services, apiKeys, eq } from '@gateguard/db';
import { checkRateLimit } from '../limiter/slidingWindow.js';
import { batchLogger } from '../queue/batchLogger.js';
import crypto from 'crypto';

interface CachedService {
  id: string;
  name: string;
  slug: string;
  targetUrl: string;
}

interface CachedApiKey {
  id: string;
  serviceId: string;
  rateLimitRpm: number;
  isActive: boolean;
}

/**
 * Resolves upstream service details, checking Redis cache first
 */
async function getService(slug: string): Promise<CachedService | null> {
  const cacheKey = `service:${slug}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const found = await db.query.services.findFirst({
    where: eq(services.slug, slug),
  });

  if (!found) return null;

  const data: CachedService = {
    id: found.id,
    name: found.name,
    slug: found.slug,
    targetUrl: found.targetUrl,
  };

  // Cache in Redis for 10 minutes
  await redis.setex(cacheKey, 600, JSON.stringify(data));
  return data;
}

/**
 * Resolves API key details from raw header, checking Redis cache first
 */
async function getApiKey(rawKey: string): Promise<CachedApiKey | null> {
  const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
  const cacheKey = `apikey:${keyHash}`;

  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const found = await db.query.apiKeys.findFirst({
    where: eq(apiKeys.keyHash, keyHash),
  });

  if (!found || !found.isActive) return null;

  const data: CachedApiKey = {
    id: found.id,
    serviceId: found.serviceId,
    rateLimitRpm: found.rateLimitRpm,
    isActive: found.isActive,
  };

  // Cache in Redis for 5 minutes
  await redis.setex(cacheKey, 300, JSON.stringify(data));
  return data;
}

/**
 * Streaming Reverse Proxy Handler
 * 
 * Handles incoming: /proxy/:serviceSlug/*
 * Forwards to: targetUrl/*
 */
export async function proxyHandler(req: Request, res: Response) {
  const startTime = Date.now();
  const { serviceSlug } = req.params;
  const subPath = req.params[0] ? `/${req.params[0]}` : '';
  const queryString = req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : '';

  // 1. Resolve Target Service
  const service = await getService(serviceSlug);
  if (!service) {
    res.status(404).json({ error: 'Service not found in GateGuard registry' });
    return;
  }

  // 2. Validate API Key
  const rawApiKey = (req.headers['x-api-key'] as string) || (req.query['api_key'] as string);
  if (!rawApiKey) {
    res.status(401).json({ error: 'Missing x-api-key header or api_key query param' });
    return;
  }

  const apiKey = await getApiKey(rawApiKey);
  if (!apiKey || apiKey.serviceId !== service.id) {
    res.status(403).json({ error: 'Invalid or revoked API key for this service' });
    return;
  }

  // 3. Sliding Window Rate Limiting Check
  const rateLimit = await checkRateLimit(apiKey.id, apiKey.rateLimitRpm);

  // Set standard rate limit headers
  res.setHeader('X-RateLimit-Limit', rateLimit.limit);
  res.setHeader('X-RateLimit-Remaining', rateLimit.remaining);
  res.setHeader('X-RateLimit-Reset', rateLimit.resetSeconds);

  if (!rateLimit.allowed) {
    const latency = Date.now() - startTime;
    res.status(429).json({
      error: 'Too Many Requests',
      message: `Rate limit of ${rateLimit.limit} req/min exceeded. Please retry after ${rateLimit.resetSeconds}s.`,
    });

    // Record 429 log
    batchLogger.push({
      serviceId: service.id,
      apiKeyId: apiKey.id,
      method: req.method,
      path: subPath || '/',
      statusCode: 429,
      latencyMs: latency,
      ipAddress: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      createdAt: new Date().toISOString(),
    });
    return;
  }

  // 4. Construct Target URL & Forward Request using Streams
  const cleanBase = service.targetUrl.endsWith('/') ? service.targetUrl.slice(0, -1) : service.targetUrl;
  const targetFullUrl = `${cleanBase}${subPath}${queryString}`;

  try {
    // Strip hop-by-hop and internal headers
    const forwardedHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string' && !['host', 'connection', 'x-api-key'].includes(k.toLowerCase())) {
        forwardedHeaders[k] = v;
      }
    }
    forwardedHeaders['x-forwarded-by'] = 'GateGuard-Reverse-Proxy';

    // Fetch upstream
    const upstreamRes = await fetch(targetFullUrl, {
      method: req.method,
      headers: forwardedHeaders,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : (req as any),
      // @ts-ignore
      duplex: 'half',
    });

    const latency = Date.now() - startTime;

    // Copy upstream headers to client
    upstreamRes.headers.forEach((val, key) => {
      if (!['content-encoding', 'transfer-encoding'].includes(key.toLowerCase())) {
        res.setHeader(key, val);
      }
    });

    res.status(upstreamRes.status);

    // Stream upstream response back to client
    if (upstreamRes.body) {
      // @ts-ignore
      const { Readable } = await import('stream');
      // @ts-ignore
      Readable.fromWeb(upstreamRes.body).pipe(res);
    } else {
      res.end();
    }

    // 5. Asynchronously push request log to batch queue
    batchLogger.push({
      serviceId: service.id,
      apiKeyId: apiKey.id,
      method: req.method,
      path: subPath || '/',
      statusCode: upstreamRes.status,
      latencyMs: latency,
      ipAddress: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      createdAt: new Date().toISOString(),
    });

  } catch (err: any) {
    const latency = Date.now() - startTime;
    console.error('Proxy dispatch error:', err.message);

    res.status(502).json({
      error: 'Bad Gateway',
      message: `Failed to connect to upstream service at ${targetFullUrl}`,
      details: err.message,
    });

    batchLogger.push({
      serviceId: service.id,
      apiKeyId: apiKey.id,
      method: req.method,
      path: subPath || '/',
      statusCode: 502,
      latencyMs: latency,
      ipAddress: (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      createdAt: new Date().toISOString(),
    });
  }
}
