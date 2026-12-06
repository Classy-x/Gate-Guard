'use client';

import React, { useState } from 'react';
import { Button } from './ui/button';
import { api, Service, ApiKey } from '@/lib/api';
import { X, Key, Copy, Check, ShieldAlert } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  services: Service[];
  onKeyCreated: (key: ApiKey) => void;
}

export function CreateKeyModal({ isOpen, onClose, services, onKeyCreated }: Props) {
  const [serviceId, setServiceId] = useState('');
  const [name, setName] = useState('');
  const [rateLimitRpm, setRateLimitRpm] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdKey, setCreatedKey] = useState<ApiKey | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceId) {
      setError('Please select a service first.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const key = await api.createKey({ serviceId, name, rateLimitRpm });
      setCreatedKey(key);
      onKeyCreated(key);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (createdKey?.rawApiKey) {
      navigator.clipboard.writeText(createdKey.rawApiKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClose = () => {
    setCreatedKey(null);
    setName('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-[#0f172a] border border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Key className="w-5 h-5 text-amber-400" />
            <h3 className="font-semibold text-slate-100 text-base">Generate Protected API Key</h3>
          </div>
          <button onClick={handleClose} className="text-slate-400 hover:text-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        {createdKey ? (
          <div className="p-5 space-y-4">
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg text-xs flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                Please save this key now! GateGuard stores only an irreversible SHA-256 hash. You won&apos;t be able to view it again.
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Your Secret API Key</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={createdKey.rawApiKey || ''}
                  className="w-full font-mono text-xs bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-emerald-400 focus:outline-none"
                />
                <Button variant="outline" size="sm" onClick={handleCopy}>
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            <div className="bg-slate-900 p-3 rounded-lg border border-slate-800 text-xs space-y-1">
              <p className="text-slate-400">Rate Limit: <span className="text-slate-200 font-bold">{createdKey.rateLimitRpm} req/min</span></p>
              <p className="text-slate-400">Usage Header: <code className="text-blue-400">x-api-key: {createdKey.keyPrefix}</code></p>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="primary" onClick={handleClose}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="p-5 space-y-4">
            {error && (
              <div className="p-3 text-xs bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Target Service</label>
              <select
                required
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="">Select an upstream service...</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (/proxy/{s.slug})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Key Label</label>
              <input
                type="text"
                required
                placeholder="e.g. Mobile Client (iOS)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Sliding Window Limit (Requests / minute)
              </label>
              <input
                type="number"
                min="1"
                max="100000"
                required
                value={rateLimitRpm}
                onChange={(e) => setRateLimitRpm(parseInt(e.target.value) || 60)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">Exceeding requests will receive HTTP 429.</p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={loading}>
                {loading ? 'Generating...' : 'Generate Key'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
