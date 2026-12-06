import { pgTable, text, varchar, timestamp, integer, boolean, bigserial, uuid, index } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// 1. Upstream Services configured by developers
export const services = pgTable('services', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  slug: varchar('slug', { length: 50 }).notNull().unique(), // e.g. "weather" => /proxy/weather/*
  targetUrl: text('target_url').notNull(),                  // e.g. "https://api.weather.com"
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 2. API Keys generated for clients
export const apiKeys = pgTable('api_keys', {
  id: uuid('id').defaultRandom().primaryKey(),
  serviceId: uuid('service_id').references(() => services.id, { onDelete: 'cascade' }).notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  keyHash: varchar('key_hash', { length: 64 }).notNull().unique(), // SHA-256 hash
  keyPrefix: varchar('key_prefix', { length: 15 }).notNull(),       // e.g. "gg_live_a1b2..."
  rateLimitRpm: integer('rate_limit_rpm').default(60).notNull(),    // Requests per minute
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 3. Request Logs for analytics
export const requestLogs = pgTable('request_logs', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  serviceId: uuid('service_id').references(() => services.id, { onDelete: 'cascade' }).notNull(),
  apiKeyId: uuid('api_key_id').references(() => apiKeys.id, { onDelete: 'set null' }),
  method: varchar('method', { length: 10 }).notNull(),
  path: text('path').notNull(),
  statusCode: integer('status_code').notNull(),
  latencyMs: integer('latency_ms').notNull(),
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('idx_logs_service_created').on(table.serviceId, table.createdAt),
  index('idx_logs_status').on(table.statusCode),
]);

export type Service = typeof services.$inferSelect;
export type NewService = typeof services.$inferInsert;

export type ApiKey = typeof apiKeys.$inferSelect;
export type NewApiKey = typeof apiKeys.$inferInsert;

export type RequestLog = typeof requestLogs.$inferSelect;
export type NewRequestLog = typeof requestLogs.$inferInsert;
