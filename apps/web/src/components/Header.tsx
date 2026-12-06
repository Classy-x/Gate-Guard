'use client';

import React from 'react';
import { ShieldCheck, Plus, Key, Activity } from 'lucide-react';
import { Button } from './ui/button';

interface HeaderProps {
  onOpenServiceModal: () => void;
  onOpenKeyModal: () => void;
  selectedSlug?: string;
}

export function Header({ onOpenServiceModal, onOpenKeyModal, selectedSlug }: HeaderProps) {
  return (
    <header className="border-b border-slate-800/80 bg-[#0d1322]/90 backdrop-blur sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 flex-shrink-0">
            <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="truncate">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-bold text-slate-100 text-base sm:text-lg tracking-tight">GateGuard</span>
              <span className="text-[9px] sm:text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                Proxy
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden md:block">
              High-Performance API Rate Limiter & Telemetry Gateway
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          <Button variant="outline" size="sm" onClick={onOpenKeyModal} className="px-2.5 sm:px-3">
            <Key className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
            <span className="hidden sm:inline">New Key</span>
          </Button>

          <Button variant="primary" size="sm" onClick={onOpenServiceModal} className="px-2.5 sm:px-3">
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Register Service</span>
            <span className="sm:hidden">Service</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
