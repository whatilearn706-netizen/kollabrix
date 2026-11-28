'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  CheckCircle2,
  Sparkles,
  Zap,
  ShieldCheck,
  Loader2,
  CreditCard,
  QrCode,
  Flame,
  Brain,
} from 'lucide-react';
import type { KaEntitlementSummary, KaPlanId } from '@/lib/spark/plans';

interface KaPricingModalProps {
  open: boolean;
  onClose: () => void;
  entitlements: KaEntitlementSummary | null;
  reason?: string;
  onPlanActivated: (entitlements: KaEntitlementSummary) => void;
  initialTab?: 'plans' | 'refills';
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as any).Razorpay) return resolve(true);
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function KaPricingModal({
  open,
  onClose,
  entitlements,
  reason,
  onPlanActivated,
  initialTab = 'plans',
}: KaPricingModalProps) {
  const [activeTab, setActiveTab] = useState<'plans' | 'refills'>(initialTab);
  const [proBilling, setProBilling] = useState<'pro_monthly' | 'pro_semester'>('pro_monthly');
  const [loadingPlan, setLoadingPlan] = useState<KaPlanId | null>(null);
  const [utrInput, setUtrInput] = useState('');
  const [showUpiFor, setShowUpiFor] = useState<KaPlanId | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [razorpayConfig, setRazorpayConfig] = useState<{ enabled: boolean; keyId: string | null } | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      fetch('/api/spark/checkout/razorpay/config')
        .then((r) => r.json())
        .then((d) => setRazorpayConfig(d))
        .catch(() => setRazorpayConfig({ enabled: false, keyId: null }));
    }
  }, [open, initialTab]);

  if (!open) return null;

  const isAuth = Boolean(entitlements?.isAuthenticated);
  const currentPlan = entitlements?.planId || 'free';

  const handleRazorpayPayment = async (planId: KaPlanId) => {
    setFeedback(null);
    setLoadingPlan(planId);
    try {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        setFeedback({ type: 'err', text: 'Could not load payment gateway SDK. Please check your connection.' });
        setLoadingPlan(null);
        return;
      }

      const orderRes = await fetch('/api/spark/checkout/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.orderId) {
        setFeedback({ type: 'err', text: orderData.error || 'Failed to initialize checkout order.' });
        setLoadingPlan(null);
        return;
      }

      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Kollabrix KΛ AI',
        description: `${orderData.planName} Activation`,
        order_id: orderData.orderId,
        prefill: {
          name: orderData.userName || '',
          email: orderData.userEmail || '',
        },
        theme: {
          color: '#06b6d4',
        },
        handler: async function (response: any) {
          try {
            setFeedback({ type: 'ok', text: 'Payment received! Verifying cryptographic signature...' });
            const verifyRes = await fetch('/api/spark/checkout/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                planId,
              }),
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.entitlements) {
              onPlanActivated(verifyData.entitlements);
              setFeedback({ type: 'ok', text: verifyData.message || 'Payment Successful! Pro access activated.' });
              setTimeout(() => onClose(), 1200);
            } else {
              setFeedback({ type: 'err', text: verifyData.error || 'Payment signature verification failed.' });
            }
          } catch {
            setFeedback({ type: 'err', text: 'Error finalizing payment verification with server.' });
          } finally {
            setLoadingPlan(null);
          }
        },
        modal: {
          ondismiss: function () {
            setLoadingPlan(null);
          },
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        setFeedback({ type: 'err', text: response.error?.description || 'Payment was declined or cancelled.' });
        setLoadingPlan(null);
      });
      rzp.open();
    } catch {
      setFeedback({ type: 'err', text: 'Network error launching Razorpay.' });
      setLoadingPlan(null);
    }
  };

  const handleActivate = async (planId: KaPlanId, mode: 'activate_demo' | 'submit_upi') => {
    if (razorpayConfig?.enabled && mode === 'activate_demo') {
      return handleRazorpayPayment(planId);
    }

    setFeedback(null);
    setLoadingPlan(planId);
    try {
      const res = await fetch('/api/spark/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId,
          action: mode === 'submit_upi' ? 'submit_upi' : 'activate_demo',
          utrNumber: utrInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedback({ type: 'err', text: data.error || 'Activation failed.' });
      } else {
        onPlanActivated(data.entitlements);
        setFeedback({ type: 'ok', text: data.message || 'Plan activated successfully!' });
        setShowUpiFor(null);
        setUtrInput('');
        setTimeout(() => onClose(), 1400);
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while contacting activation gateway.' });
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ka-pricing-title"
      className="fixed inset-0 z-[9999] overflow-y-auto bg-black/85 backdrop-blur-3xl flex items-center justify-center p-4 sm:p-6 lg:p-8 select-none"
    >
      {/* Forma AI Ambient Cosmic Sphere & Glow Mesh */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[700px] sm:w-[950px] h-[450px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.22),rgba(30,58,138,0.15),transparent_70%)] blur-3xl" />
        <div className="absolute bottom-[-15%] right-[10%] w-[500px] h-[350px] rounded-full bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.12),transparent_70%)] blur-2xl" />
      </div>

      <div className="relative z-10 w-full max-w-6xl my-auto space-y-8">
        {/* Top Minimal Navigation Bar */}
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-white/10 text-xs font-mono text-zinc-300">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>KΛ AI 2.0 · TRANSPARENT ARCHITECTURE</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close pricing modal"
            className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hero Title Section */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h1
            id="ka-pricing-title"
            className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white"
          >
            Pricing Built for Builders.
          </h1>
          <p className="text-sm sm:text-base text-zinc-400">
            Instant access to genuine Gemini 3.1 Pro deep reasoning, 4,096-token un-truncated code, and 1-click PDF notes.
          </p>

          {reason && (
            <div className="inline-block mt-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-xs text-amber-300 font-medium">
              {reason}
            </div>
          )}

          {feedback && (
            <div
              className={`mt-2 px-4 py-2 rounded-2xl text-xs font-semibold ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/15 border border-emerald-400/30 text-emerald-300'
                  : 'bg-rose-500/15 border border-rose-400/30 text-rose-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Clean Switcher Pill (Plans vs Pro Refills) */}
          <div className="pt-2 flex items-center justify-center">
            <div className="inline-flex p-1 rounded-full bg-white/[0.05] border border-white/10 backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setActiveTab('plans')}
                className={`px-5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'plans'
                    ? 'bg-white text-black shadow-lg'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Subscription Passes
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('refills')}
                className={`px-5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'refills'
                    ? 'bg-white text-black shadow-lg'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>+ Pro Refill Packs</span>
              </button>
            </div>
          </div>
        </div>

        {/* STATE 1: Core 3 Floating Frosted Glass Cards (Forma AI Reference) */}
        {activeTab === 'plans' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-7 items-stretch">
            {/* CARD 1: Free Tier */}
            <div className="rounded-[32px] bg-[#0A0D14]/75 backdrop-blur-2xl border border-white/[0.08] p-7 sm:p-8 flex flex-col justify-between space-y-7 hover:border-white/20 transition-all">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-400">Free</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/[0.07] border border-white/10 text-[10px] font-mono text-zinc-300">
                    STARTER
                  </span>
                </div>

                <div>
                  <div className="text-4xl sm:text-5xl font-black text-white tracking-tight">₹0</div>
                  <p className="text-xs text-zinc-400 mt-2">
                    For learners taking their first steps on Kollabrix.
                  </p>
                </div>

                <div className="pt-2 space-y-3">
                  <div className="flex items-center gap-2.5 text-xs text-zinc-300 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span>4 KΛ-1 Fast queries / day</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-zinc-300 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span>2 Practice IDE Bug Coach hints</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-zinc-300 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span>Campus Teammates &amp; Hackathons</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-zinc-300 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span>Standard response speed</span>
                  </div>
                </div>
              </div>

              {isAuth ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3.5 rounded-full bg-white/[0.05] border border-white/10 text-zinc-400 font-bold text-xs text-center cursor-default"
                >
                  Current Tier
                </button>
              ) : (
                <Link
                  href="/login"
                  className="w-full py-3.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 text-white font-bold text-xs text-center transition-all"
                >
                  Sign In Free
                </Link>
              )}
            </div>

            {/* CARD 2: Hackathon Sprint Pass (₹149 / 7 days) */}
            <div className="rounded-[32px] bg-[#0A0D14]/85 backdrop-blur-2xl border border-sky-400/30 p-7 sm:p-8 flex flex-col justify-between space-y-7 hover:border-sky-400/60 transition-all shadow-[0_12px_45px_rgba(56,189,248,0.08)]">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-sky-300">Sprint Pass</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-[10px] font-mono text-sky-300 font-bold">
                    7-DAY PASS
                  </span>
                </div>

                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl sm:text-5xl font-black text-white tracking-tight">₹149</span>
                    <span className="text-xs font-mono text-zinc-400">/ 7 days</span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-2">
                    Built for hackathon weekend — split ₹37/person in a squad.
                  </p>
                </div>

                <div className="pt-2 space-y-3">
                  <div className="flex items-center gap-2.5 text-xs text-zinc-200 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                    <span><strong>12 Real Gemini Pro</strong> Reasoning Audits</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-zinc-200 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>30 KΛ-1 Fast queries / day</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-zinc-200 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>Full 4,096-token un-truncated code</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-zinc-200 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>1-Click PDF exports for project notes</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={loadingPlan === 'hackathon_pass'}
                  onClick={() => handleActivate('hackathon_pass', 'activate_demo')}
                  className="w-full py-3.5 rounded-full bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-[0_0_25px_rgba(56,189,248,0.35)]"
                >
                  {loadingPlan === 'hackathon_pass' && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{currentPlan === 'hackathon_pass' ? 'Extend Sprint (₹149)' : 'Choose Sprint Pass'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowUpiFor(showUpiFor === 'hackathon_pass' ? null : 'hackathon_pass')}
                  className="w-full text-center text-[11px] font-mono text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  {showUpiFor === 'hackathon_pass' ? 'Hide Direct UPI' : 'Pay via Direct UPI QR / UTR →'}
                </button>
              </div>
            </div>

            {/* CARD 3: KΛ Pro Builder (Forma AI Glowing Aura Reference) */}
            <div className="rounded-[32px] bg-[#0A0D14]/90 backdrop-blur-2xl border-2 border-cyan-400/70 p-7 sm:p-8 flex flex-col justify-between space-y-7 shadow-[0_0_65px_rgba(56,189,248,0.25)] relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-cyan-300">Pro</span>
                  <div className="inline-flex gap-1 p-0.5 rounded-full bg-white/[0.08] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setProBilling('pro_monthly')}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold transition-all ${
                        proBilling === 'pro_monthly'
                          ? 'bg-cyan-400 text-black'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setProBilling('pro_semester')}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold transition-all ${
                        proBilling === 'pro_semester'
                          ? 'bg-cyan-400 text-black'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Semester (Save 57%)
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl sm:text-5xl font-black text-white tracking-tight">
                      {proBilling === 'pro_monthly' ? '₹350' : '₹899'}
                    </span>
                    <span className="text-xs font-mono text-zinc-400">
                      {proBilling === 'pro_monthly' ? '/ month' : '/ 6 months'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-2">
                    For serious placements, major projects, and hackathon finals.
                  </p>
                </div>

                <div className="pt-2 space-y-3">
                  <div className="flex items-center gap-2.5 text-xs text-zinc-100 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>
                      <strong>{proBilling === 'pro_monthly' ? '40' : '240'} Genuine Gemini Pro</strong> Reasoning Audits
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-zinc-100 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>50 KΛ-1 Fast queries / day sitewide</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-zinc-100 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>Full 4,096-token un-truncated code</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-zinc-100 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>1-Click PDF exports + Priority Boost</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={loadingPlan === proBilling}
                  onClick={() => handleActivate(proBilling, 'activate_demo')}
                  className="w-full py-3.5 rounded-full bg-white hover:bg-zinc-200 text-black font-black text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-[0_0_30px_rgba(255,255,255,0.45)]"
                >
                  {loadingPlan === proBilling && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{currentPlan === proBilling ? 'Active Pro Tier' : `Unlock KΛ Pro (${proBilling === 'pro_monthly' ? '₹350' : '₹899'})`}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowUpiFor(showUpiFor === proBilling ? null : proBilling)}
                  className="w-full text-center text-[11px] font-mono text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  {showUpiFor === proBilling ? 'Hide Direct UPI' : 'Pay via Direct UPI QR / UTR →'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* STATE 2: Pro Refills Add-On Cards (When Pro Audits are Exhausted) */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-7 items-stretch">
            {/* Refill 10 */}
            <div className="rounded-[32px] bg-[#0A0D14]/80 backdrop-blur-2xl border border-white/[0.1] p-7 sm:p-8 flex flex-col justify-between space-y-6 hover:border-amber-400/40 transition-all">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-300">Quick Sprint</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-[10px] font-mono text-amber-300 font-bold">
                    MICRO PACK
                  </span>
                </div>
                <div>
                  <div className="text-4xl font-black text-white">₹49</div>
                  <p className="text-xs text-zinc-400 mt-2">10 Real KΛ-Pro Deep Audits.</p>
                </div>
                <div className="pt-2 space-y-2.5 text-xs text-zinc-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>10 Genuine Gemini Pro Reasoning runs</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Valid for 30 days</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Instant activation via UPI / Card</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={loadingPlan === 'refill_10'}
                onClick={() => handleActivate('refill_10', 'activate_demo')}
                className="w-full py-3.5 rounded-full bg-white/[0.1] hover:bg-white text-white hover:text-black font-bold text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                {loadingPlan === 'refill_10' && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Buy 10 Audits (₹49)</span>
              </button>
            </div>

            {/* Refill 25 */}
            <div className="rounded-[32px] bg-[#0A0D14]/85 backdrop-blur-2xl border-2 border-amber-400/60 p-7 sm:p-8 flex flex-col justify-between space-y-6 hover:border-amber-400 transition-all shadow-[0_0_50px_rgba(245,158,11,0.18)]">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-amber-300">War-Room Pack</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] font-mono text-amber-300 font-bold">
                    MOST POPULAR REFILL
                  </span>
                </div>
                <div>
                  <div className="text-4xl font-black text-white">₹119</div>
                  <p className="text-xs text-zinc-400 mt-2">25 Real KΛ-Pro Deep Audits.</p>
                </div>
                <div className="pt-2 space-y-2.5 text-xs text-zinc-200">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span><strong>25 Genuine Gemini Pro</strong> Reasoning runs</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Save 20% vs Quick Sprint</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Instant stack on current active plan</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={loadingPlan === 'refill_25'}
                onClick={() => handleActivate('refill_25', 'activate_demo')}
                className="w-full py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(245,158,11,0.35)]"
              >
                {loadingPlan === 'refill_25' && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Buy 25 Audits (₹119)</span>
              </button>
            </div>

            {/* Refill 60 */}
            <div className="rounded-[32px] bg-[#0A0D14]/80 backdrop-blur-2xl border border-white/[0.1] p-7 sm:p-8 flex flex-col justify-between space-y-6 hover:border-cyan-400/40 transition-all">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-300">Architect Beast</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-[10px] font-mono text-cyan-300 font-bold">
                    POWER BUNDLE
                  </span>
                </div>
                <div>
                  <div className="text-4xl font-black text-white">₹249</div>
                  <p className="text-xs text-zinc-400 mt-2">60 Real KΛ-Pro Deep Audits.</p>
                </div>
                <div className="pt-2 space-y-2.5 text-xs text-zinc-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>60 Genuine Gemini Pro Reasoning runs</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>Best per-token rate (~₹4.15/audit)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>Never expire while subscription is active</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={loadingPlan === 'refill_60'}
                onClick={() => handleActivate('refill_60', 'activate_demo')}
                className="w-full py-3.5 rounded-full bg-white/[0.1] hover:bg-white text-white hover:text-black font-bold text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                {loadingPlan === 'refill_60' && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Buy 60 Audits (₹249)</span>
              </button>
            </div>
          </div>
        )}

        {/* Optional UPI Direct Drawer if chosen */}
        {showUpiFor && (
          <div className="p-6 rounded-[28px] bg-[#0E131F]/90 border border-white/15 max-w-xl mx-auto space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-white uppercase">
                <QrCode className="w-4 h-4 text-cyan-400" />
                <span>Direct UPI Activation: {showUpiFor}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowUpiFor(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 rounded-xl bg-black/40 border border-white/10 text-xs font-mono space-y-1.5 text-zinc-300">
              <p>UPI ID: <strong className="text-white">goyalmayank142@okaxis</strong></p>
              <p>Name: <strong className="text-white">Mayank Goyal</strong></p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Enter 12-digit UPI UTR / Ref Number"
                value={utrInput}
                onChange={(e) => setUtrInput(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-full bg-white/[0.06] border border-white/15 text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                disabled={loadingPlan === showUpiFor || !utrInput.trim()}
                onClick={() => handleActivate(showUpiFor, 'submit_upi')}
                className="px-5 py-2.5 rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs disabled:opacity-50 cursor-pointer"
              >
                {loadingPlan === showUpiFor ? 'Verifying...' : 'Submit UTR'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
