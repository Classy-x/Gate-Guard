import { Router, Request, Response } from 'express';
import { db, services, eq, desc } from '@gateguard/db';
import { z } from 'zod';
import { redis } from '../redis.js';

export const serviceRouter = Router();

const createServiceSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/, 'Slug must be alphanumeric with hyphens'),
  targetUrl: z.string().url('Must be a valid target URL (e.g. https://api.weather.com)'),
});

// GET /api/services
serviceRouter.get('/', async (_req: Request, res: Response) => {
  try {
    const allServices = await db.query.services.findMany({
      orderBy: [desc(services.createdAt)],
    });
    res.json(allServices);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/services
serviceRouter.post('/', async (req: Request, res: Response) => {
  try {
    const parsed = createServiceSchema.parse(req.body);

    // Verify slug uniqueness
    const existing = await db.query.services.findFirst({
      where: eq(services.slug, parsed.slug),
    });
    if (existing) {
      res.status(409).json({ error: `Slug '${parsed.slug}' is already taken.` });
      return;
    }

    const [created] = await db.insert(services).values(parsed).returning();
    res.status(201).json(created);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors[0].message });
      return;
    }
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/services/:id
serviceRouter.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const found = await db.query.services.findFirst({
      where: eq(services.id, id),
    });

    if (!found) {
      res.status(404).json({ error: 'Service not found' });
      return;
    }

    await db.delete(services).where(eq(services.id, id));
    // Invalidate Redis cache
    await redis.del(`service:${found.slug}`);

    res.json({ success: true, message: 'Service deleted' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
