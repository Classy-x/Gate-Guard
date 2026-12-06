import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMs(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function getStatusBadge(code: number) {
  if (code >= 200 && code < 300) {
    return { text: `${code} OK`, bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' };
  }
  if (code === 429) {
    return { text: '429 RATE LIMIT', bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20' };
  }
  if (code >= 400 && code < 500) {
    return { text: `${code} CLIENT ERR`, bg: 'bg-orange-500/10 text-orange-400 border-orange-500/20' };
  }
  return { text: `${code} SERVER ERR`, bg: 'bg-rose-500/10 text-rose-400 border-rose-500/20' };
}
