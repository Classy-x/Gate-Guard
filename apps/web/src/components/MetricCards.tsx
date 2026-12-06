'use client';

import React from 'react';
import { Card, CardContent } from './ui/card';
import { Activity, Clock, ShieldAlert, Zap } from 'lucide-react';
import { formatMs } from '@/lib/utils';

interface MetricCardsProps {
  stats: {
    totalRequests: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    errorCount: number;
    rateLimitedCount: number;
  };
}

export function MetricCards({ stats }: MetricCardsProps) {
  const errorRate = stats.totalRequests > 0
    ? ((stats.errorCount / stats.totalRequests) * 100).toFixed(1)
    : '0.0';

  const cards = [
    {
      label: 'Total Requests',
      value: stats.totalRequests.toLocaleString(),
      subtext: 'Routed through proxy',
      icon: Activity,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10 border-blue-500/20',
    },
    {
      label: 'Avg Response Time',
      value: formatMs(stats.avgLatencyMs),
      subtext: `p95 Latency: ${formatMs(stats.p95LatencyMs)}`,
      icon: Clock,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10 border-emerald-500/20',
    },
    {
      label: 'Rate Limited (429)',
      value: stats.rateLimitedCount.toLocaleString(),
      subtext: 'Blocked by Redis sliding window',
      icon: ShieldAlert,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/20',
    },
    {
      label: 'Error Rate',
      value: `${errorRate}%`,
      subtext: `${stats.errorCount} total non-2xx errors`,
      icon: Zap,
      color: 'text-rose-400',
      bg: 'bg-rose-500/10 border-rose-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {cards.map((c, i) => {
        const Icon = c.icon;
        return (
          <Card key={i} className="hover:border-slate-700 transition-colors">
            <CardContent className="p-3.5 sm:p-5 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-slate-400 truncate">{c.label}</p>
                <h4 className="text-xl sm:text-2xl font-bold text-slate-100 mt-0.5 sm:mt-1 tracking-tight truncate">
                  {c.value}
                </h4>
                <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 sm:mt-1 truncate hidden sm:block">
                  {c.subtext}
                </p>
              </div>
              <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center border flex-shrink-0 ${c.bg}`}>
                <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${c.color}`} />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
