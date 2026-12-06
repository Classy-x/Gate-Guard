'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/components/Header';
import { MetricCards } from '@/components/MetricCards';
import { LatencyChart } from '@/components/LatencyChart';
import { LiveLogsTable } from '@/components/LiveLogsTable';
import { RegisterServiceModal } from '@/components/RegisterServiceModal';
import { CreateKeyModal } from '@/components/CreateKeyModal';
import { api, Service, ApiKey, RequestLog } from '@/lib/api';
import { Server, Key, Terminal, ExternalLink, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export default function Dashboard() {
  const [services, setServices] = useState<Service[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [logs, setLogs] = useState<RequestLog[]>([]);
  const [stats, setStats] = useState({
    totalRequests: 0,
    avgLatencyMs: 0,
    p95LatencyMs: 0,
    errorCount: 0,
    rateLimitedCount: 0,
  });
  const [isSseConnected, setIsSseConnected] = useState(false);

  // Modals
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);

  // 1. Initial Data Fetch
  const loadInitialData = async () => {
    try {
      const [fetchedServices, fetchedKeys, overview] = await Promise.all([
        api.getServices(),
        api.getKeys(selectedServiceId || undefined),
        api.getOverview(selectedServiceId || undefined),
      ]);

      setServices(fetchedServices);
      setKeys(fetchedKeys);
      setStats(overview.stats);
      setLogs(overview.recentLogs);
    } catch (err: any) {
      console.error('Failed to load initial data:', err.message);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [selectedServiceId]);

  // 2. Real-Time Server-Sent Events (SSE) Stream
  useEffect(() => {
    const sse = new EventSource(api.getLiveSseUrl());

    sse.onopen = () => {
      setIsSseConnected(true);
    };

    sse.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'connected') return;

        // Prepend new incoming log
        setLogs((prev) => [data, ...prev.slice(0, 49)]);

        // Increment live stats
        setStats((prev) => ({
          ...prev,
          totalRequests: prev.totalRequests + 1,
          avgLatencyMs: Math.round((prev.avgLatencyMs + data.latencyMs) / 2),
          errorCount: data.statusCode >= 400 ? prev.errorCount + 1 : prev.errorCount,
          rateLimitedCount: data.statusCode === 429 ? prev.rateLimitedCount + 1 : prev.rateLimitedCount,
        }));
      } catch (err) {
        console.error('Failed to parse SSE event:', err);
      }
    };

    sse.onerror = () => {
      setIsSseConnected(false);
    };

    return () => {
      sse.close();
    };
  }, []);

  const activeService = services.find((s) => s.id === selectedServiceId);

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0f19]">
      <Header
        onOpenServiceModal={() => setIsServiceModalOpen(true)}
        onOpenKeyModal={() => setIsKeyModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-8 w-full space-y-4 sm:space-y-6">
        {/* Service Selector & Quick Test Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-xl bg-[#0f172a] border border-slate-800">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Server className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-slate-400 font-medium">Active Upstream Filter</p>
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 sm:px-2.5 py-1 text-xs sm:text-sm text-slate-100 font-semibold mt-0.5 focus:outline-none focus:border-blue-500 max-w-[220px] sm:max-w-none truncate"
              >
                <option value="">All Services (Global Proxy)</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (/proxy/{s.slug})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeService && (
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-mono bg-slate-900/80 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-700/60 text-slate-300 self-start sm:self-auto">
              <span className="text-slate-500 text-[11px]">Upstream:</span>
              <span className="text-emerald-400 truncate max-w-[200px] sm:max-w-xs">{activeService.targetUrl}</span>
            </div>
          )}
        </div>

        {/* Metric Cards */}
        <MetricCards stats={stats} />

        {/* Charts and Active Keys */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          <LatencyChart logs={logs} />

          {/* Active Keys Card */}
          <Card className="col-span-1">
            <CardHeader className="flex flex-row items-center justify-between p-4 sm:p-5 pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-400" />
                Active API Keys
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setIsKeyModalOpen(true)}>
                + New
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-800/60 max-h-64 overflow-y-auto">
                {keys.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No API keys created yet. Generate one to protect your routes.
                  </div>
                ) : (
                  keys.map((k) => (
                    <div key={k.id} className="p-3 sm:p-3.5 flex items-center justify-between hover:bg-slate-800/20">
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-semibold text-slate-200 truncate">{k.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <code className="text-[10px] sm:text-[11px] font-mono text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded truncate">
                            {k.keyPrefix}
                          </code>
                          <span className="text-[10px] text-slate-500 flex-shrink-0">{k.rateLimitRpm} rpm</span>
                        </div>
                      </div>
                      <Badge className={k.isActive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 flex-shrink-0' : 'bg-slate-700/20 text-slate-400 border-slate-700 flex-shrink-0'}>
                        {k.isActive ? 'ACTIVE' : 'REVOKED'}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Live Logs Table */}
        <LiveLogsTable logs={logs} isConnected={isSseConnected} />

        {/* cURL Interactive Playground Section */}
        <Card className="border-blue-500/20 bg-gradient-to-r from-blue-950/20 to-slate-900">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-start gap-2.5 sm:gap-3">
              <Terminal className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400 flex-shrink-0 mt-0.5" />
              <div className="w-full min-w-0">
                <h4 className="text-sm font-semibold text-slate-100">Live Proxy Testing Playground</h4>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                  Send a curl request from your terminal right now to watch the live telemetry update in real-time:
                </p>
                <div className="mt-3 bg-black/60 p-2.5 sm:p-3 rounded-lg border border-slate-800 font-mono text-[11px] sm:text-xs text-emerald-400 overflow-x-auto whitespace-pre-wrap sm:whitespace-nowrap break-all sm:break-normal">
                  <code>
                    curl -i -H &quot;x-api-key: {keys[0]?.keyPrefix || 'YOUR_API_KEY'}&quot; http://localhost:4000/proxy/{services[0]?.slug || 'your-service'}/posts
                  </code>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Modals */}
      <RegisterServiceModal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        onCreated={(newService) => {
          setServices((prev) => [newService, ...prev]);
          setSelectedServiceId(newService.id);
        }}
      />

      <CreateKeyModal
        isOpen={isKeyModalOpen}
        onClose={() => setIsKeyModalOpen(false)}
        services={services}
        onKeyCreated={(newKey) => setKeys((prev) => [newKey, ...prev])}
      />
    </div>
  );
}
