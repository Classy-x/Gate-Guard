const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export interface Service {
  id: string;
  name: string;
  slug: string;
  targetUrl: string;
  createdAt: string;
}

export interface ApiKey {
  id: string;
  serviceId: string;
  name: string;
  keyPrefix: string;
  rateLimitRpm: number;
  isActive: boolean;
  createdAt: string;
  rawApiKey?: string;
}

export interface RequestLog {
  id: number;
  serviceId: string;
  apiKeyId?: string;
  method: string;
  path: string;
  statusCode: number;
  latencyMs: number;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface OverviewMetrics {
  stats: {
    totalRequests: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    errorCount: number;
    rateLimitedCount: number;
  };
  recentLogs: RequestLog[];
}

export const api = {
  // Services
  async getServices(): Promise<Service[]> {
    const res = await fetch(`${API_BASE}/api/services`);
    if (!res.ok) throw new Error('Failed to fetch services');
    return res.json();
  },

  async createService(data: { name: string; slug: string; targetUrl: string }): Promise<Service> {
    const res = await fetch(`${API_BASE}/api/services`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to create service');
    }
    return res.json();
  },

  // Keys
  async getKeys(serviceId?: string): Promise<ApiKey[]> {
    const url = serviceId ? `${API_BASE}/api/keys?serviceId=${serviceId}` : `${API_BASE}/api/keys`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch API keys');
    return res.json();
  },

  async createKey(data: { serviceId: string; name: string; rateLimitRpm: number }): Promise<ApiKey> {
    const res = await fetch(`${API_BASE}/api/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to create API key');
    }
    return res.json();
  },

  async toggleKey(id: string): Promise<ApiKey> {
    const res = await fetch(`${API_BASE}/api/keys/${id}/toggle`, { method: 'PATCH' });
    if (!res.ok) throw new Error('Failed to toggle API key');
    return res.json();
  },

  // Analytics
  async getOverview(serviceId?: string): Promise<OverviewMetrics> {
    const url = serviceId ? `${API_BASE}/api/analytics/overview?serviceId=${serviceId}` : `${API_BASE}/api/analytics/overview`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch analytics');
    return res.json();
  },

  getLiveSseUrl(): string {
    return `${API_BASE}/api/analytics/live`;
  },
};
