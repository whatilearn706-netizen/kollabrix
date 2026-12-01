'use client';

import React, { useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';

interface KaAiQuotaModalProps {
  open: boolean;
  isLight: boolean;
  pointsUsed: number;
  dailyLimit: number;
  reason?: string | null;
  onClose: () => void;
}

/**
 * Clean ChatGPT-style Daily Limit & Upgrade sheet for KAI AI.
 */
export function KaAiQuotaModal({
  open,
  isLight,
  pointsUsed,
  dailyLimit,
  reason,
  onClose,
}: KaAiQuotaModalProps) {
  const [waitlistJoined, setWaitlistJoined] = useState(false);
  if (!open) return null;

  const pct = Math.min(100, Math.round((pointsUsed / Math.max(1, dailyLimit)) * 100));
  const isImageTrialUsed = reason === 'IMAGE_TRIAL_USED' || reason === 'IMAGE_LIMIT';
  const isGlobalCap = reason === 'GLOBAL_CAP';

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
        className={`relative z-10 w-full sm:max-w-[420px] rounded-t-[28px] sm:rounded-[28px] border p-6 space-y-5 shadow-2xl ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : 'bg-[#18181B] border-white/10 text-zinc-100'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center ${
                isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[17px] font-semibold">
                {isImageTrialUsed
                  ? 'Free image trial used'
                  : isGlobalCap
                    ? 'Daily AI capacity reached'
                    : 'Daily free limit reached'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                {isImageTrialUsed
                  ? 'Free accounts include 1 complimentary trial image'
                  : 'Resets automatically every day at midnight IST'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
              isLight ? 'hover:bg-zinc-100 text-zinc-500' : 'hover:bg-white/10 text-zinc-400'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className={`rounded-2xl border p-4 space-y-2.5 ${
            isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-white/[0.04] border-white/10'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium">
            <span>Today&apos;s Free Usage</span>
            <span>
              {pointsUsed} / {dailyLimit} points
            </span>
          </div>
          <div
            className={`h-2 w-full rounded-full overflow-hidden ${
              isLight ? 'bg-zinc-200' : 'bg-white/10'
            }`}
          >
            <div
              style={{ width: `${pct}%` }}
              className={`h-full rounded-full transition-all ${
                isLight ? 'bg-zinc-900' : 'bg-white'
              }`}
            />
          </div>
          <p className={`text-[11.5px] leading-relaxed ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
            Short chats use <strong>1 pt</strong> (up to 30/day). Long prompts &amp; links use{' '}
            <strong>10 pts</strong>, photos/Office files use <strong>15 pts</strong>, live web search
            uses <strong>25 pts</strong>, plus <strong>1 free trial image</strong> per account.
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 space-y-2 text-[13px] ${
            isLight ? 'border-zinc-200' : 'border-white/10'
          }`}
        >
          <div className="font-semibold flex items-center justify-between">
            <span>KAI Go (Coming Soon)</span>
            <span className={`text-xs font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              ₹99 / month
            </span>
          </div>
          <ul className={`space-y-1 text-xs ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>Unlimited everyday chats &amp; study help</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>Higher photo, PDF, DOCX/Excel &amp; image limits</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>Cross-device cloud history &amp; priority speed</span>
            </li>
          </ul>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setWaitlistJoined(true)}
            className={`w-full h-11 rounded-full text-[14px] font-medium transition-colors cursor-pointer ${
              isLight
                ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                : 'bg-white hover:bg-zinc-200 text-zinc-950'
            }`}
          >
            {waitlistJoined ? 'Requested Early Pro Access ✓' : 'Upgrade / Notify Me'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className={`w-full h-10 rounded-full text-[13px] font-medium cursor-pointer transition-colors ${
              isLight ? 'text-zinc-600 hover:bg-zinc-100' : 'text-zinc-300 hover:bg-white/[0.06]'
            }`}
          >
            Okay, I&apos;ll come back tomorrow
          </button>
        </div>
      </div>
    </div>
  );
}
