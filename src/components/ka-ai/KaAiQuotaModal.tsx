'use client';

import React, { useEffect, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import type { KaiPlanId } from '@/lib/kai-ai/supabaseAdmin';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';

interface KaAiQuotaModalProps {
  open: boolean;
  isLight: boolean;
  activePlan: KaiPlanId;
  initialTab?: 'go' | 'pro';
  onClose: () => void;
  onPlanActivated?: (plan: 'go' | 'pro') => void;
}

const GO_FEATURES = [
  { label: 'Core AI model & Bold answers', free: true, paid: true },
  { label: 'More everyday messages', free: false, paid: true },
  { label: 'More photo, PDF & Office uploads', free: false, paid: true },
  { label: 'More image creation', free: false, paid: true },
  { label: 'Longer personal memory', free: false, paid: true },
];

const PRO_FEATURES = [
  { label: 'Core AI model & Bold answers', free: true, paid: true },
  { label: 'Stronger reasoning AI model', free: false, paid: true },
  { label: 'Expanded multi-file uploads', free: false, paid: true },
  { label: 'Pro image creation & live web search', free: false, paid: true },
  { label: 'Maximum memory & priority speed', free: false, paid: true },
];

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as any).Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Clean ChatGPT-style Get T1 Go / Get T1 Pro Subscription Upgrade Sheet for Tellver.
 */
export function KaAiQuotaModal({
  open,
  isLight,
  activePlan,
  initialTab = 'go',
  onClose,
  onPlanActivated,
}: KaAiQuotaModalProps) {
  const [selectedTier, setSelectedTier] = useState<'go' | 'pro'>(initialTab);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [requestedOk, setRequestedOk] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedTier(initialTab);
      setStatusMsg('');
      setRequestedOk(false);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const isPro = selectedTier === 'pro';
  const priceInr = isPro ? 1099 : 229;
  const rows = isPro ? PRO_FEATURES : GO_FEATURES;
  const isCurrentTier = activePlan === selectedTier;

  const handleUpgradeClick = async () => {
    if (busy || isCurrentTier) return;
    setBusy(true);
    setStatusMsg('');
    setRequestedOk(false);

    try {
      const res = await fetch('/api/kai-ai/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_order', planId: selectedTier }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setStatusMsg(data?.error || 'Could not start checkout right now.');
        return;
      }

      if (data?.mode === 'razorpay' && data?.orderId && data?.keyId) {
        const sdkOk = await loadRazorpayCheckoutScript();
        if (!sdkOk || !(window as any).Razorpay) {
          setStatusMsg('Could not load Razorpay checkout. Please disable ad-blockers and retry.');
          return;
        }

        const rzp = new (window as any).Razorpay({
          key: data.keyId,
          amount: data.amountPaise,
          currency: data.currency || 'INR',
          name: 'Tellver',
          description: `${isPro ? 'T1 Pro' : 'T1 Go'} Monthly Subscription`,
          order_id: data.orderId,
          theme: { color: '#0ea5e9' },
          handler: async (resp: any) => {
            const verifyRes = await fetch('/api/kai-ai/subscription', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'verify_payment',
                planId: selectedTier,
                razorpay_order_id: resp?.razorpay_order_id,
                razorpay_payment_id: resp?.razorpay_payment_id,
                razorpay_signature: resp?.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json().catch(() => null);
            if (verifyRes.ok && verifyData?.ok) {
              onPlanActivated?.(selectedTier);
              onClose();
            } else {
              setStatusMsg(verifyData?.error || 'Payment verification failed.');
            }
          },
        });
        rzp.open();
        return;
      }

      // Payment gateway keys not enabled yet — saved cleanly in DB for activation
      setRequestedOk(true);
      setStatusMsg(
        `Saved! UPI / Razorpay activation for ${isPro ? 'T1 Pro' : 'T1 Go'} (₹${priceInr}/mo) is queued for your account.`
      );
    } catch {
      setStatusMsg('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-black/75 backdrop-blur-[3px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative z-10 w-full sm:max-w-[410px] rounded-t-[30px] sm:rounded-[30px] border p-6 pt-7 space-y-5 shadow-2xl ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-950'
            : 'bg-[#09090B] border-white/10 text-white'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={`absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
            isLight
              ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600'
              : 'bg-white/[0.08] hover:bg-white/[0.14] text-zinc-300'
          }`}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Centered Top Emblem & Heading */}
        <div className="text-center space-y-2 pt-1">
          <div
            className={`mx-auto w-12 h-12 rounded-2xl flex items-center justify-center border ${
              isLight ? 'bg-zinc-900 border-zinc-800' : 'bg-zinc-900 border-white/15'
            }`}
          >
            <KaiBrandEmblem size="md" />
          </div>
          <h2 className="text-[24px] font-bold tracking-tight">
            {isPro ? 'Get T1 Pro' : 'Get T1 Go'}
          </h2>
          <p className={`text-[13.5px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            {isPro ? 'Do more with advanced intelligence' : 'Keep chatting with expanded access'}
          </p>
        </div>

        {/* Segmented Plan Toggle [ Go | Pro ] */}
        <div
          className={`grid grid-cols-2 p-1 rounded-full text-[13px] font-medium border ${
            isLight ? 'bg-zinc-100 border-zinc-200' : 'bg-[#141417] border-white/10'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setSelectedTier('go');
              setStatusMsg('');
              setRequestedOk(false);
            }}
            className={`py-2 rounded-full transition-all cursor-pointer ${
              selectedTier === 'go'
                ? isLight
                  ? 'bg-white text-zinc-950 shadow-xs font-semibold'
                  : 'bg-black text-white shadow-xs font-semibold'
                : isLight
                  ? 'text-zinc-500 hover:text-zinc-900'
                  : 'text-zinc-400 hover:text-white'
            }`}
          >
            Go
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedTier('pro');
              setStatusMsg('');
              setRequestedOk(false);
            }}
            className={`py-2 rounded-full transition-all cursor-pointer ${
              selectedTier === 'pro'
                ? isLight
                  ? 'bg-white text-zinc-950 shadow-xs font-semibold'
                  : 'bg-black text-white shadow-xs font-semibold'
                : isLight
                  ? 'text-zinc-500 hover:text-zinc-900'
                  : 'text-zinc-400 hover:text-white'
            }`}
          >
            Pro
          </button>
        </div>

        {/* Comparison Table Card */}
        <div
          className={`rounded-2xl border p-4 space-y-3.5 ${
            isLight ? 'bg-zinc-50/70 border-zinc-200' : 'bg-white/[0.02] border-white/10'
          }`}
        >
          <div className="grid grid-cols-[1fr_44px_44px] items-center text-[12.5px] font-medium">
            <span className={isLight ? 'text-zinc-500' : 'text-zinc-400'}>Features</span>
            <span className={`text-center ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>Free</span>
            <span className="text-center font-semibold text-sky-400">
              {isPro ? 'Pro' : 'Go'}
            </span>
          </div>

          <div className="space-y-3">
            {rows.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-[1fr_44px_44px] items-center text-[13.5px]"
              >
                <span className={isLight ? 'text-zinc-800 pr-2' : 'text-zinc-200 pr-2'}>
                  {row.label}
                </span>
                <span className="flex justify-center">
                  {row.free ? (
                    <Check className={`w-4 h-4 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`} />
                  ) : (
                    <span className={isLight ? 'text-zinc-400' : 'text-zinc-600'}>—</span>
                  )}
                </span>
                <span className="flex justify-center">
                  <Check className="w-4 h-4 text-sky-400" />
                </span>
              </div>
            ))}
          </div>
        </div>

        {statusMsg && (
          <p
            className={`text-xs text-center leading-relaxed ${
              requestedOk ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {statusMsg}
          </p>
        )}

        {/* Primary CTA Pill */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={busy || isCurrentTier}
            onClick={() => void handleUpgradeClick()}
            className={`w-full h-12 rounded-full text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
              isLight
                ? 'bg-zinc-950 hover:bg-zinc-800 text-white'
                : 'bg-white hover:bg-zinc-200 text-zinc-950'
            }`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {isCurrentTier
                ? `Current Plan (${isPro ? 'Pro' : 'Go'})`
                : `Upgrade for ₹ ${priceInr}`}
            </span>
          </button>

          <p className={`text-center text-[11.5px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            Auto-renews monthly. Cancel anytime.
          </p>
          <p className="text-center text-[11.5px]">
            <a
              href="/kai-ai/claim"
              className={`underline underline-offset-2 ${
                isLight ? 'text-zinc-600 hover:text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Have a Shop QR code? Claim 15-day pass
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
