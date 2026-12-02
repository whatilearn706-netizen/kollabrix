'use client';

import React, { useEffect, useState } from 'react';
import { Brain, Loader2, Plus, Shield, Sparkles, Trash2, X } from 'lucide-react';
import type { KaiMemoryFact, KaiPlanId } from '@/lib/kai-ai/supabaseAdmin';

interface KaAiSettingsModalProps {
  open: boolean;
  isLight: boolean;
  activePlan: KaiPlanId;
  onClose: () => void;
  onOpenUpgrade: () => void;
  onAccountDeleted: () => void;
}

/**
 * KAI AI Settings Modal: Lightweight User Memory + Privacy/Terms + Delete Account.
 */
export function KaAiSettingsModal({
  open,
  isLight,
  activePlan,
  onClose,
  onOpenUpgrade,
  onAccountDeleted,
}: KaAiSettingsModalProps) {
  const [tab, setTab] = useState<'memory' | 'privacy'>('memory');
  const [loading, setLoading] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [facts, setFacts] = useState<KaiMemoryFact[]>([]);
  const [newFact, setNewFact] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setStatusMsg('');
    setDeleteConfirm('');
    setLoading(true);
    fetch('/api/kai-ai/memory')
      .then((r) => r.json())
      .then((d) => {
        if (typeof d?.enabled === 'boolean') setEnabled(d.enabled);
        if (Array.isArray(d?.facts)) setFacts(d.facts);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const updateMemory = async (payload: Record<string, any>) => {
    const res = await fetch('/api/kai-ai/memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (res?.ok) {
      const d = await res.json();
      if (typeof d?.enabled === 'boolean') setEnabled(d.enabled);
      if (Array.isArray(d?.facts)) setFacts(d.facts);
    }
  };

  const clearAllFacts = async () => {
    const res = await fetch('/api/kai-ai/memory', { method: 'DELETE' }).catch(() => null);
    if (res?.ok) setFacts([]);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm.trim().toUpperCase() !== 'DELETE') {
      setStatusMsg('Type DELETE to confirm account removal.');
      return;
    }
    setDeleting(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/kai-ai/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE', scope: 'full_account' }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        setStatusMsg(d?.error || 'Could not delete account right now.');
        return;
      }
      onAccountDeleted();
    } catch {
      setStatusMsg('Network error while deleting account.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative z-10 w-full sm:max-w-[460px] max-h-[88dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] border p-5 sm:p-6 space-y-4 shadow-2xl ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#18181B] border-white/10 text-zinc-100'
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold">Settings &amp; Memory</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
              isLight ? 'hover:bg-zinc-100 text-zinc-500' : 'hover:bg-white/10 text-zinc-400'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div
          className={`grid grid-cols-2 p-1 rounded-xl text-xs font-medium ${
            isLight ? 'bg-zinc-100' : 'bg-white/[0.06]'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('memory')}
            className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'memory'
                ? isLight
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'bg-white/[0.14] text-white'
                : isLight
                  ? 'text-zinc-600'
                  : 'text-zinc-400'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>Memory</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('privacy')}
            className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'privacy'
                ? isLight
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'bg-white/[0.14] text-white'
                : isLight
                  ? 'text-zinc-600'
                  : 'text-zinc-400'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Privacy &amp; Account</span>
          </button>
        </div>

        {tab === 'memory' ? (
          <div className="space-y-4">
            <div
              className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                isLight ? 'border-zinc-200 bg-zinc-50' : 'border-white/10 bg-white/[0.03]'
              }`}
            >
              <div>
                <div className="text-[13.5px] font-medium">Remember preferences across chats</div>
                <div className={`text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                  Example: &quot;I am in Class 10&quot;, &quot;Keep answers short&quot;
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => void updateMemory({ enabled: !enabled })}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                  enabled
                    ? isLight
                      ? 'bg-zinc-900'
                      : 'bg-white'
                    : isLight
                      ? 'bg-zinc-300'
                      : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full transition-transform ${
                    enabled ? 'translate-x-5' : 'translate-x-0'
                  } ${isLight ? 'bg-white' : enabled ? 'bg-zinc-950' : 'bg-zinc-300'}`}
                />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFact.trim()) return;
                void updateMemory({ addFact: newFact.trim() });
                setNewFact('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newFact}
                onChange={(e) => setNewFact(e.target.value)}
                placeholder="Add fact (e.g. Class 10 CBSE, prefer simple Hindi)"
                className={`flex-1 px-3.5 py-2 rounded-xl border text-[13px] focus:outline-none ${
                  isLight
                    ? 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400'
                    : 'bg-white/[0.05] border-white/10 text-white placeholder:text-zinc-500'
                }`}
              />
              <button
                type="submit"
                className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                  isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>

            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {loading ? (
                <div className="py-4 text-center text-xs text-zinc-400">Loading memory...</div>
              ) : facts.length === 0 ? (
                <p className={`py-3 text-center text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                  No saved memories yet.
                </p>
              ) : (
                facts.map((f) => (
                  <div
                    key={f.id}
                    className={`px-3 py-2 rounded-xl border text-[13px] flex items-center justify-between gap-2 ${
                      isLight ? 'border-zinc-200 bg-zinc-50' : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    <span className="flex-1">{f.text}</span>
                    <button
                      type="button"
                      onClick={() => void updateMemory({ removeFactId: f.id })}
                      aria-label="Remove fact"
                      className="text-zinc-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {facts.length > 0 && (
              <button
                type="button"
                onClick={() => void clearAllFacts()}
                className="text-xs font-medium text-rose-500 hover:underline cursor-pointer"
              >
                Clear all saved memory
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-[13px]">
            <div
              className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                isLight ? 'border-zinc-200 bg-zinc-50' : 'border-white/10 bg-white/[0.03]'
              }`}
            >
              <div>
                <div className="font-medium">Subscription Plan</div>
                <div className={`text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                  {activePlan === 'pro'
                    ? 'T1 Pro (₹1,099/mo)'
                    : activePlan === 'shop_pro_pass'
                      ? 'T1 Pro (Shop Gift Pass)'
                      : activePlan === 'go'
                        ? 'T1 Go (₹229/mo)'
                        : activePlan === 'shop_pass'
                          ? 'T1 Go (Shop Gift Pass)'
                          : 'Free Plan'}
                </div>
              </div>
              {activePlan !== 'pro' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenUpgrade();
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-all ${
                    isLight
                      ? 'bg-gradient-to-r from-zinc-800 to-zinc-950 hover:opacity-95 text-white border border-zinc-700/60 shadow-xs'
                      : 'bg-gradient-to-r from-zinc-200 via-zinc-100 to-zinc-300 hover:brightness-95 text-zinc-950 border border-white/40 shadow-xs'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Upgrade</span>
                </button>
              )}
            </div>

            <div
              className={`rounded-xl border p-3.5 space-y-2 text-xs leading-relaxed ${
                isLight ? 'border-zinc-200 text-zinc-600' : 'border-white/10 text-zinc-300'
              }`}
            >
              <div className="font-semibold text-[13px]">Privacy Policy &amp; Terms Summary</div>
              <p>
                • Your chats and memories are isolated per account and never shared with other users.
              </p>
              <p>
                • Uploaded photos and documents are processed solely to answer your question.
              </p>
              <p>
                • You can flag inaccurate/unsafe replies directly under any answer or delete all your
                data anytime below.
              </p>
            </div>

            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-rose-500">Delete Account &amp; Data</div>
              <p className={`text-xs ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
                Permanently deletes your synced Tellver chats, memory, usage logs, and account.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder='Type DELETE to confirm'
                  className={`flex-1 px-3 py-2 rounded-lg border text-xs focus:outline-none ${
                    isLight
                      ? 'bg-white border-zinc-200 text-zinc-900'
                      : 'bg-black/40 border-white/15 text-white'
                  }`}
                />
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteAccount}
                  className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {deleting && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>Delete</span>
                </button>
              </div>
              {statusMsg && <p className="text-xs text-rose-500">{statusMsg}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
