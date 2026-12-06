'use client';

import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { RequestLog } from '@/lib/api';

interface LatencyChartProps {
  logs: RequestLog[];
}

export function LatencyChart({ logs }: LatencyChartProps) {
  // Take last 30 logs in chronological order
  const chartData = [...logs]
    .slice(0, 30)
    .reverse()
    .map((log, index) => {
      const time = new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      return {
        id: index,
        time,
        latency: log.latencyMs,
        status: log.statusCode,
      };
    });

  return (
    <Card className="col-span-1 lg:col-span-2">
      <CardHeader className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle>Real-Time Latency Stream</CardTitle>
            <CardDescription className="text-[11px] sm:text-xs">
              Response time (ms) for recent proxy dispatches
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 text-xs self-start sm:self-auto">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-slate-400">Live SSE Feed</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-2 p-3 sm:p-5">
        {chartData.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-slate-500 text-sm">
            <p>No traffic recorded yet.</p>
            <p className="text-xs text-slate-600 mt-1">Send requests to your proxy URL to see real-time charts.</p>
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} unit="ms" />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-xs shadow-lg">
                          <p className="text-slate-300 font-medium">Time: {data.time}</p>
                          <p className="text-blue-400 font-bold mt-1">Latency: {data.latency} ms</p>
                          <p className="text-slate-400 mt-0.5">Status: {data.status}</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="latency"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#latencyGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
