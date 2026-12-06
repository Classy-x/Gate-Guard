'use client';

import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { RequestLog } from '@/lib/api';
import { formatMs, getStatusBadge } from '@/lib/utils';
import { Radio } from 'lucide-react';

interface LiveLogsTableProps {
  logs: RequestLog[];
  isConnected: boolean;
}

export function LiveLogsTable({ logs, isConnected }: LiveLogsTableProps) {
  return (
    <Card>
      <CardHeader className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle>Live Traffic Inspector</CardTitle>
              <span className="text-[10px] font-semibold font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {logs.length} logged
              </span>
            </div>
            <CardDescription className="text-[11px] sm:text-xs">
              Streaming request logs pushed directly from Redis buffer
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Radio className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isConnected ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
            <span className="text-xs text-slate-400 font-medium">
              {isConnected ? 'Connected to SSE' : 'Reconnecting...'}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="max-h-[380px] overflow-y-auto overflow-x-auto border-t border-slate-800/60">
          <table className="w-full text-left text-xs min-w-[620px]">
            <thead className="sticky top-0 z-10 bg-[#0d1322] border-b border-slate-800 text-slate-400 uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-2.5 px-4 bg-[#0d1322]">Method</th>
                <th className="py-2.5 px-4 bg-[#0d1322]">Path</th>
                <th className="py-2.5 px-4 bg-[#0d1322]">Status</th>
                <th className="py-2.5 px-4 bg-[#0d1322]">Latency</th>
                <th className="py-2.5 px-4 bg-[#0d1322]">Client IP</th>
                <th className="py-2.5 px-4 bg-[#0d1322]">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No requests logged yet. Waiting for incoming proxy calls...
                  </td>
                </tr>
              ) : (
                logs.map((log, idx) => {
                  const badge = getStatusBadge(log.statusCode);
                  return (
                    <tr key={log.id || idx} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 px-4">
                        <span className={`font-bold ${
                          log.method === 'GET' ? 'text-blue-400' :
                          log.method === 'POST' ? 'text-emerald-400' :
                          log.method === 'DELETE' ? 'text-rose-400' : 'text-amber-400'
                        }`}>
                          {log.method}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-200 max-w-[200px] truncate" title={log.path}>
                        {log.path}
                      </td>
                      <td className="py-2.5 px-4">
                        <Badge className={badge.bg}>{badge.text}</Badge>
                      </td>
                      <td className="py-2.5 px-4 text-slate-300 font-medium">
                        {formatMs(log.latencyMs)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-400">
                        {log.ipAddress || '127.0.0.1'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">
                        {new Date(log.createdAt).toLocaleTimeString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
