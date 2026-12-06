import { Redis } from 'ioredis';
import * as dotenv from 'dotenv';
dotenv.config({ path: '../../.env' });

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  retryStrategy(times: number) {
    const delay = Math.min(times * 100, 3000);
    return delay;
  },
});

redis.on('connect', () => {
  console.log('⚡ [Redis] Connected successfully');
});

redis.on('error', (err: any) => {
  console.error('❌ [Redis] Connection error:', err.message);
});
