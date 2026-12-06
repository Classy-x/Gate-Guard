import express from 'express';
import cors from 'cors';
import * as dotenv from 'dotenv';
import { proxyHandler } from './proxy/handler.js';
import { serviceRouter } from './routes/services.js';
import { apiKeyRouter } from './routes/apiKeys.js';
import { analyticsRouter } from './routes/analytics.js';
import './queue/batchLogger.js'; // Starts background batch worker

dotenv.config({ path: '../../.env' });

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());

// Management REST APIs (use JSON parser)
app.use('/api/services', express.json(), serviceRouter);
app.use('/api/keys', express.json(), apiKeyRouter);
app.use('/api/analytics', express.json(), analyticsRouter);

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({
    status: 'healthy',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Reverse Proxy Gateway Route: /proxy/:serviceSlug/*
// Note: Handled without express.json() to allow full raw HTTP streaming of request bodies
app.all('/proxy/:serviceSlug/*', proxyHandler);
app.all('/proxy/:serviceSlug', proxyHandler);

app.listen(PORT, () => {
  console.log(`\n🛡️  GateGuard API Proxy & Engine is running!`);
  console.log(`📡 Management API:  http://localhost:${PORT}/api`);
  console.log(`⚡ Proxy Gateway:   http://localhost:${PORT}/proxy/:serviceSlug/*`);
  console.log(`🩺 Health Probe:    http://localhost:${PORT}/health\n`);
});
