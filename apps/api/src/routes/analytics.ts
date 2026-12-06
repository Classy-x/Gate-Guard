import { Router, Request, Response } from 'express';
import { db, requestLogs, desc, sql, eq } from '@gateguard/db';
import { liveLogEmitter } from '../queue/batchLogger.js';

export const analyticsRouter = Router();

// GET /api/analytics/overview
analyticsRouter.get('/overview', async (req: Request, res: Response) => {
  try {
    const serviceId = req.query.serviceId as string;
    const whereClause = serviceId ? eq(requestLogs.serviceId, serviceId) : undefined;

    // Aggregate key metrics in PostgreSQL
    const [stats] = await db
      .select({
        totalRequests: sql<number>`count(*)::int`,
        avgLatencyMs: sql<number>`round(coalesce(avg(${requestLogs.latencyMs}), 0))::int`,
        p95LatencyMs: sql<number>`coalesce(percentile_cont(0.95) within group (order by ${requestLogs.latencyMs}), 0)::int`,
        errorCount: sql<number>`count(*) filter (where ${requestLogs.statusCode} >= 400)::int`,
        rateLimitedCount: sql<number>`count(*) filter (where ${requestLogs.statusCode} = 429)::int`,
      })
      .from(requestLogs)
      .where(whereClause);

    // Recent 50 logs
    const recentLogs = await db.query.requestLogs.findMany({
      where: whereClause,
      orderBy: [desc(requestLogs.createdAt)],
      limit: 50,
    });

    res.json({
      stats: {
        totalRequests: stats?.totalRequests || 0,
        avgLatencyMs: stats?.avgLatencyMs || 0,
        p95LatencyMs: stats?.p95LatencyMs || 0,
        errorCount: stats?.errorCount || 0,
        rateLimitedCount: stats?.rateLimitedCount || 0,
      },
      recentLogs,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/live (Server-Sent Events for real-time live log stream)
analyticsRouter.get('/live', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  // Send initial ping
  res.write(`data: ${JSON.stringify({ type: 'connected', time: new Date() })}\n\n`);

  const onNewLog = (log: any) => {
    res.write(`data: ${JSON.stringify(log)}\n\n`);
  };

  liveLogEmitter.on('new_log', onNewLog);

  // Keep-alive heartbeat every 15 seconds
  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    liveLogEmitter.off('new_log', onNewLog);
  });
});
