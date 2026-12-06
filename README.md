# 🛡️ GateGuard: High-Performance API Analytics & Rate-Limiting Reverse Proxy

[![Stack: Next.js 14](https://img.shields.io/badge/Frontend-Next.js%2014-black?logo=next.js)](https://nextjs.org/)
[![Backend: Express + Node.js](https://img.shields.io/badge/Backend-Express%20%2B%20Node.js-green?logo=node.js)](https://nodejs.org/)
[![Database: PostgreSQL + Drizzle](https://img.shields.io/badge/Database-PostgreSQL%2016%20%2B%20Drizzle-blue?logo=postgresql)](https://orm.drizzle.team/)
[![Cache & Queue: Redis](https://img.shields.io/badge/Cache%20%26%20Queue-Redis%207-red?logo=redis)](https://redis.io/)
[![UI: Tailwind + shadcn/ui](https://img.shields.io/badge/UI-Tailwind%20%2B%20shadcn%2Fui-38bdf8?logo=tailwindcss)](https://ui.shadcn.com/)

A production-grade **API Gateway & Telemetry Platform** that sits in front of backend microservices to enforce cryptographic API-key validation, low-latency sliding-window rate limiting, and real-time request observability.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    Client["Client / Mobile App / Developer"]
    
    subgraph Gateway["GateGuard Gateway (Port 4000)"]
        ProxyRouter["Express Proxy Router<br/>/proxy/:serviceSlug/*"]
        KeyValidator["SHA-256 API Key Validator"]
        RateLimiter["Sliding Window Limiter<br/>(Redis Sorted Set)"]
        StreamPipe["HTTP Duplex Streamer"]
        BatchQueue["Log Ingestion Buffer<br/>(Redis LPUSH)"]
    end

    subgraph Storage["Datastores"]
        Redis[("Redis 7<br/>• Key Cache (sub-ms)<br/>• ZSET Rolling Window<br/>• Ingestion Buffer")]
        Postgres[("PostgreSQL 16<br/>• Services & Keys<br/>• Request Logs<br/>• Time-Series Indexes")]
    end

    subgraph Upstream["Target Backend Services"]
        Target1["Weather API"]
        Target2["Internal Microservice"]
    end

    subgraph Dashboard["Next.js Web UI (Port 3000)"]
        WebUI["Next.js App Router<br/>Tailwind + shadcn/ui"]
        SSEListener["Server-Sent Events (SSE)<br/>Live Telemetry Stream"]
    end

    Client -->|1. Request with x-api-key| ProxyRouter
    ProxyRouter --> KeyValidator
    KeyValidator <-->|Check Cached Hash| Redis
    KeyValidator --> RateLimiter
    RateLimiter <-->|Atomic ZREMRANGE + ZCARD| Redis
    
    RateLimiter -->|If Allowed| StreamPipe
    RateLimiter -->|If Exceeded: HTTP 429| Client
    
    StreamPipe -->|2. Forward Request| Target1
    Target1 -->|3. Upstream Response| StreamPipe
    StreamPipe -->|4. Pipe Response| Client
    
    StreamPipe -.->|Async Push Log| BatchQueue
    BatchQueue -->|LPUSH| Redis
    Redis -->|Worker Flushes 100/batch| Postgres
    BatchQueue -.->|SSE Broadcast| SSEListener
    SSEListener --> WebUI
```

---

## ⚡ Core Engineering Highlights

### 1. Sliding Window Log Rate Limiter (Redis ZSET)
* **The Problem:** Standard fixed-window counters allow 2x burst traffic at the boundary of a time window (e.g. 60 requests at `11:59:59` and 60 at `12:00:01`).
* **Our Solution:** Implements a true **Sliding Window Counter** using Redis Sorted Sets (`ZSET`). Old timestamps older than `now - 60s` are removed atomically using `ZREMRANGEBYSCORE`, and the current rolling count is evaluated via `ZCARD` in a single Redis pipeline transaction.

### 2. High-Throughput Batch Ingestion Pipeline
* **The Problem:** Writing directly to PostgreSQL on every single API request causes connection pool exhaustion and database bottlenecks at scale.
* **Our Solution:** The proxy pushes request telemetry to an in-memory Redis buffer (`LPUSH logs:buffer`) in `< 1ms`. A background worker periodically flushes up to 100 logs in a **single multi-row SQL `INSERT` statement**, protecting database performance.

### 3. Cryptographic API Key Security
* Raw API keys (e.g. `gg_live_32char...`) are presented to the developer **only once** upon generation.
* The database stores only an irreversible **SHA-256 hash**, adhering to strict industry security standards (similar to Stripe and GitHub).

### 4. Real-Time Telemetry via Server-Sent Events (SSE)
* The Next.js dashboard establishes an SSE connection (`/api/analytics/live`).
* As requests pass through the gateway, telemetry events are broadcast to the browser in real time without polling.

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js 18+ (tested on Node 22)
- Docker & Docker Compose
- pnpm 9+

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Classy-x/Gate-Guard.git
cd Gate-Guard
cp .env.example .env
pnpm install
```

### 2. Start Postgres & Redis
```bash
docker-compose up -d
```

### 3. Build Shared DB Package, Push Schema & Seed Demo Data
```bash
pnpm --filter @gateguard/db build
pnpm db:push
pnpm seed
```

### 4. Run the Monorepo
```bash
# Starts both the Express API (Port 4000) and Next.js Dashboard (Port 3000)
pnpm dev
```

Visit the dashboard at **http://localhost:3000**.

---

## 🧪 Interactive Testing with cURL

1. Register an upstream service on the dashboard (or use the preconfigured `jsonplaceholder` service).
2. Generate an API Key with a limit of 10 req/min.
3. Send requests through the proxy:

```bash
# Valid Request (200 OK)
curl -i -H "x-api-key: YOUR_KEY" http://localhost:4000/proxy/weather/posts/1

# Test Rate Limiter (send 15 rapid requests to trigger 429)
for i in {1..15}; do curl -i -H "x-api-key: YOUR_KEY" http://localhost:4000/proxy/weather/posts/1; done
```

Watch the live logs and latency graphs update dynamically on the web dashboard!
