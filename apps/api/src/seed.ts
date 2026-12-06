import { db, services, apiKeys, eq } from '@gateguard/db';
import crypto from 'crypto';
import { redis } from './redis.js';

async function seed() {
  console.log('🌱 Seeding GateGuard Demo Service and API Key...');

  // 1. Check if demo service already exists
  let demoService = await db.query.services.findFirst({
    where: eq(services.slug, 'jsonplaceholder'),
  });

  if (!demoService) {
    const [created] = await db.insert(services).values({
      name: 'JSONPlaceholder Upstream API',
      slug: 'jsonplaceholder',
      targetUrl: 'https://jsonplaceholder.typicode.com',
    }).returning();
    demoService = created;
    console.log(`✅ Registered Demo Service: ${demoService.name} (/proxy/${demoService.slug})`);
  }

  // 2. Cache service in Redis
  await redis.setex(
    `service:${demoService.slug}`,
    600,
    JSON.stringify({
      id: demoService.id,
      name: demoService.name,
      slug: demoService.slug,
      targetUrl: demoService.targetUrl,
    })
  );

  // 3. Create or get Demo API Key
  const rawApiKey = 'gg_live_demo_test_key_123456';
  const keyHash = crypto.createHash('sha256').update(rawApiKey).digest('hex');

  let demoKey = await db.query.apiKeys.findFirst({
    where: eq(apiKeys.keyHash, keyHash),
  });

  if (!demoKey) {
    const [createdKey] = await db.insert(apiKeys).values({
      serviceId: demoService.id,
      name: 'Demo Client (10 req/min)',
      keyHash,
      keyPrefix: 'gg_live_demo...',
      rateLimitRpm: 10, // 10 req/min for testing rate-limiting easily!
      isActive: true,
    }).returning();
    demoKey = createdKey;
    console.log(`✅ Created Demo API Key with 10 req/min rate limit.`);
  }

  // 4. Cache key in Redis
  await redis.setex(
    `apikey:${keyHash}`,
    600,
    JSON.stringify({
      id: demoKey.id,
      serviceId: demoKey.serviceId,
      rateLimitRpm: demoKey.rateLimitRpm,
      isActive: true,
    })
  );

  console.log('\n🎉 GateGuard is seeded and ready for testing!');
  console.log('Try this cURL command:');
  console.log(`curl -i -H "x-api-key: ${rawApiKey}" http://localhost:4000/proxy/jsonplaceholder/posts/1\n`);

  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
