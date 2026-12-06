import { redis } from '../redis.js';
import { db, requestLogs } from '@gateguard/db';
import { EventEmitter } from 'events';

export const liveLogEmitter = new EventEmitter();

interface PendingLog {
  serviceId: string;
  apiKeyId?: string | null;
  method: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

const REDIS_LOG_QUEUE = 'logs:buffer';
const BATCH_SIZE = 100;
const FLUSH_INTERVAL_MS = 2000;

class BatchLogger {
  private timer: NodeJS.Timeout | null = null;
  private isFlushing = false;

  constructor() {
    this.startFlushTimer();
  }

  /**
   * Pushes log immediately to Redis buffer (sub-millisecond)
   * Also emits to local event emitter for real-time SSE dashboard updates!
   */
  async push(log: PendingLog) {
    try {
      await redis.lpush(REDIS_LOG_QUEUE, JSON.stringify(log));

      // Emit for real-time SSE stream in dashboard
      liveLogEmitter.emit('new_log', log);
    } catch (err: any) {
      console.error('Failed to buffer log in Redis:', err.message);
    }
  }

  private startFlushTimer() {
    this.timer = setInterval(() => {
      this.flushToDatabase().catch((err) => {
        console.error('Error in batch flush:', err);
      });
    }, FLUSH_INTERVAL_MS);
  }

  /**
   * Pops up to BATCH_SIZE logs from Redis and performs a SINGLE bulk insert into PostgreSQL
   */
  async flushToDatabase() {
    if (this.isFlushing) return;
    this.isFlushing = true;

    try {
      // Pop multiple logs atomically using Redis pipeline
      const pipeline = redis.pipeline();
      for (let i = 0; i < BATCH_SIZE; i++) {
        pipeline.rpop(REDIS_LOG_QUEUE);
      }
      const results = await pipeline.exec();

      if (!results) {
        this.isFlushing = false;
        return;
      }

      const rawLogs: PendingLog[] = [];
      for (const [err, val] of results) {
        if (!err && val && typeof val === 'string') {
          try {
            rawLogs.push(JSON.parse(val));
          } catch {
            // ignore malformed
          }
        }
      }

      if (rawLogs.length === 0) {
        this.isFlushing = false;
        return;
      }

      // Single multi-row SQL insert into PostgreSQL
      await db.insert(requestLogs).values(
        rawLogs.map((item) => ({
          serviceId: item.serviceId,
          apiKeyId: item.apiKeyId || null,
          method: item.method,
          path: item.path,
          statusCode: item.statusCode,
          latencyMs: item.latencyMs,
          ipAddress: item.ipAddress || null,
          userAgent: item.userAgent || null,
          createdAt: new Date(item.createdAt),
        }))
      );

      console.log(`📦 [BatchLogger] Flushed ${rawLogs.length} logs to PostgreSQL.`);
    } catch (err: any) {
      console.error('❌ [BatchLogger] Flush failed:', err.message);
    } finally {
      this.isFlushing = false;
    }
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
  }
}

export const batchLogger = new BatchLogger();
