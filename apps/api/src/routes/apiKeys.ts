import { Router, Request, Response } from 'express';
import { db, apiKeys, services, eq, desc } from '@gateguard/db';
import { z } from 'zod';
import crypto from 'crypto';
import { redis } from '../redis.js';

export const apiKeyRouter = Router();

const createApiKeySchema = z.object({
  serviceId: z.string().uuid(),
  name: z.string().min(2).max(100),
  rateLimitRpm: z.number().int().min(1).max(100000).default(60),
});

// GET /api/keys?serviceId=...
apiKeyRouter.get('/', async (req: Request, res: Response) => {
  try {
    const serviceId = req.query.serviceId as string;
    const query = serviceId 
      ? db.query.apiKeys.findMany({ where: eq(apiKeys.serviceId, serviceId), orderBy: [desc(apiKeys.createdAt)] })
      : db.query.apiKeys.findMany({ orderBy: [desc(apiKeys.createdAt)] });

    const keys = await query;
    res.json(keys);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/keys
apiKeyRouter.post('/', async (req: Request, res: Response) => {
  try {
    const parsed = createApiKeySchema.parse(req.body);

    // Verify service exists
    const service = await db.query.services.findFirst({
      where: eq(services.id, parsed.serviceId),
    });
    if (!service) {
      res.status(404).json({ error: 'Service does not exist' });
      return;
    }

    // Generate secure random key: gg_live_32char_hex
    const rawSecret = crypto.randomBytes(16).toString('hex');
    const rawApiKey = `gg_live_${rawSecret}`;
    const keyHash = crypto.createHash('sha256').update(rawApiKey).digest('hex');
    const keyPrefix = `gg_live_${rawSecret.slice(0, 4)}...`;

    const [created] = await db.insert(apiKeys).values({
      serviceId: parsed.serviceId,
      name: parsed.name,
      keyHash,
      keyPrefix,
      rateLimitRpm: parsed.rateLimitRpm,
      isActive: true,
    }).returning();

    // Cache immediately in Redis
    await redis.setex(
      `apikey:${keyHash}`,
      300,
      JSON.stringify({
        id: created.id,
        serviceId: created.serviceId,
        rateLimitRpm: created.rateLimitRpm,
        isActive: true,
      })
    );

    // Note: Return rawApiKey ONLY ONCE on creation
    res.status(201).json({
      ...created,
      rawApiKey, // UI will display this once with copy button!
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/keys/:id/toggle (Deactivate or Reactivate key)
apiKeyRouter.patch('/:id/toggle', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const found = await db.query.apiKeys.findFirst({ where: eq(apiKeys.id, id) });
    if (!found) {
      res.status(404).json({ error: 'API Key not found' });
      return;
    }

    const updatedStatus = !found.isActive;
    const [updated] = await db.update(apiKeys)
      .set({ isActive: updatedStatus })
      .where(eq(apiKeys.id, id))
      .returning();

    // Invalidate Redis cache
    await redis.del(`apikey:${found.keyHash}`);

    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/keys/:id
apiKeyRouter.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const found = await db.query.apiKeys.findFirst({ where: eq(apiKeys.id, id) });
    if (found) {
      await db.delete(apiKeys).where(eq(apiKeys.id, id));
      await redis.del(`apikey:${found.keyHash}`);
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
