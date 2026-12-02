'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  CheckCircle2,
  Zap,
  Loader2,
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
        setFeedback({ type: 'err', text: 'Could not load payment gateway. Please check your internet.' });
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
        name: 'Kollabrix T1 ΛI',
        description: `${orderData.planName} Activation`,
        order_id: orderData.orderId,
        prefill: {
          name: orderData.userName || '',
          email: orderData.userEmail || '',
        },
        theme: {
          color: '#2563eb',
        },
        handler: async function (response: any) {
          try {
            setFeedback({ type: 'ok', text: 'Verifying payment...' });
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
              setFeedback({ type: 'ok', text: verifyData.message || 'Payment Successful! Pro access active.' });
              setTimeout(() => onClose(), 1200);
            } else {
              setFeedback({ type: 'err', text: verifyData.error || 'Payment signature verification failed.' });
            }
          } catch {
            setFeedback({ type: 'err', text: 'Error finalizing payment verification.' });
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
      setFeedback({ type: 'err', text: 'Network error launching payment.' });
      setLoadingPlan(null);
    }
  };

  const handleActivate = async (planId: KaPlanId) => {
    if (razorpayConfig?.enabled) {
      return handleRazorpayPayment(planId);
    }

    setFeedback(null);
    setLoadingPlan(planId);
    try {
      const res = await fetch('/api/spark/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, action: 'activate_demo' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedback({ type: 'err', text: data.error || 'Activation failed.' });
      } else {
        onPlanActivated(data.entitlements);
        setFeedback({ type: 'ok', text: data.message || 'Plan activated successfully!' });
        setTimeout(() => onClose(), 1200);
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
      className="fixed inset-0 z-[9999] overflow-y-auto bg-[#030712]/90 backdrop-blur-3xl flex items-center justify-center p-4 sm:p-6 lg:p-8 select-none"
    >
      {/* Neuraxis Dark Royal Blue Ambient Glow (Reference https://pin.it/3twwFTUYf) */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[900px] sm:w-[1200px] h-[600px] rounded-full bg-[radial-gradient(ellipse_at_center,#1d4ed830,transparent_70%)] blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-5xl my-auto space-y-7">
        {/* Top Minimal Close Button */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pricing modal"
            className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Neuraxis Editorial Headline */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h1
            id="ka-pricing-title"
            className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white"
          >
            Pricing that scales with you
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-xl mx-auto">
            Whether you are preparing for hackathons or cracking placements, T1 ΛI offers flexible plans designed to grow with your needs.
          </p>

          {reason && (
            <div className="inline-block mt-1 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/25 text-xs text-blue-300 font-medium">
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

          {/* Neuraxis Pill Switcher */}
          <div className="pt-2 flex items-center justify-center">
            <div className="inline-flex p-1 rounded-full bg-[#0B101E] border border-white/10 backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setActiveTab('plans')}
                className={`px-6 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'plans'
                    ? 'bg-blue-600 text-white shadow-lg'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Subscription Passes
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('refills')}
                className={`px-6 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'refills'
                    ? 'bg-blue-600 text-white shadow-lg'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-blue-300" />
                <span>Power Top-Ups</span>
              </button>
            </div>
          </div>
        </div>

        {/* =========================================================================
            STATE 1: Subscription Passes (Neuraxis Layout: Button Above Features)
           ========================================================================= */}
        {activeTab === 'plans' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
            {/* CARD 1: Starter (Free Tier) */}
            <div className="rounded-[32px] bg-[#0A0E18]/80 backdrop-blur-2xl border border-white/[0.08] p-7 sm:p-8 flex flex-col justify-between hover:border-white/15 transition-all">
              <div>
                <span className="text-sm font-semibold text-slate-300">Starter</span>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-4xl sm:text-5xl font-black text-white tracking-tight">₹0</span>
                  <span className="text-xs text-slate-400 font-medium">per month</span>
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  Try T1 ΛI free before your next lab or build
                </p>

                {/* CTA Button placed directly below price/subtitle (Neuraxis style) */}
                <div className="mt-6 mb-6">
                  {isAuth ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3 rounded-full bg-white/[0.06] border border-white/10 text-slate-400 font-bold text-xs text-center cursor-default"
                    >
                      Current Tier
                    </button>
                  ) : (
                    <Link
                      href="/login"
                      className="block w-full py-3 rounded-full bg-white hover:bg-slate-200 text-slate-950 font-bold text-xs text-center transition-all shadow-md"
                    >
                      Sign In Free
                    </Link>
                  )}
                </div>

                {/* Feature Checklist */}
                <div className="border-t border-white/[0.08] pt-5 space-y-3">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    What you get
                  </div>
                  <ul className="space-y-3">
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Daily T1 ΛI chat — no toggles, just ask</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Live Code Canvas with Python &amp; UI preview</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Campus Hackathons &amp; Teammate Discovery</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Practice IDE hints when you get stuck</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* CARD 2: PRO (Featured Center Card with Luminous Blue Dome Glow) */}
            <div className="rounded-[32px] bg-gradient-to-b from-[#1D4ED8]/30 via-[#0B132B]/95 to-[#070B16] backdrop-blur-2xl border-2 border-blue-500/70 p-7 sm:p-8 flex flex-col justify-between shadow-[0_0_60px_rgba(29,78,216,0.3)] relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-400 to-transparent" />

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold uppercase tracking-wider text-blue-300">PRO</span>
                  <div className="inline-flex gap-1 p-0.5 rounded-full bg-black/40 border border-white/10">
                    <button
                      type="button"
                      onClick={() => setProBilling('pro_monthly')}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold transition-all ${
                        proBilling === 'pro_monthly'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setProBilling('pro_semester')}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold transition-all ${
                        proBilling === 'pro_semester'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Semester (Save 57%)
                    </button>
                  </div>
                </div>

                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-4xl sm:text-5xl font-black text-white tracking-tight">
                    {proBilling === 'pro_monthly' ? '₹350' : '₹899'}
                  </span>
                  <span className="text-xs text-blue-200 font-medium">
                    {proBilling === 'pro_monthly' ? 'per month' : 'per 6 months'}
                  </span>
                </div>
                <p className="text-xs text-blue-200/80 mt-2">
                  Your 24/7 Senior Engineer for placements, startups &amp; finals
                </p>

                {/* CTA Button directly below price/subtitle (Neuraxis style) */}
                <div className="mt-6 mb-6">
                  <button
                    type="button"
                    disabled={loadingPlan === proBilling}
                    onClick={() => handleActivate(proBilling)}
                    className="w-full py-3.5 rounded-full bg-white hover:bg-slate-200 text-slate-950 font-black text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-[0_0_25px_rgba(255,255,255,0.4)]"
                  >
                    {loadingPlan === proBilling && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{currentPlan === proBilling ? 'Active Pro Tier' : 'Buy Now'}</span>
                  </button>
                </div>

                {/* Feature Checklist */}
                <div className="border-t border-blue-400/20 pt-5 space-y-3">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-blue-300">
                    Everything in Starter, plus
                  </div>
                  <ul className="space-y-3">
                    <li className="flex items-start gap-2.5 text-xs text-white font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>
                        <strong>Full-Power Auto Brain</strong> — deep reasoning &amp; live web search automatically
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-white font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>Upload sketches or Figma UI → instant SQL + working React app</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-white font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>AI 3-Judge Roast &amp; 1-Click .pptx Pitch Deck Generator</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-white font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>Personal Builder Memory, PDF exports &amp; Priority Squad Boost</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* CARD 3: Sprint Pass (7-Day Hackathon Pass) */}
            <div className="rounded-[32px] bg-[#0A0E18]/80 backdrop-blur-2xl border border-white/[0.08] p-7 sm:p-8 flex flex-col justify-between hover:border-white/15 transition-all">
              <div>
                <span className="text-sm font-semibold text-slate-300">Sprint Pass</span>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-4xl sm:text-5xl font-black text-white tracking-tight">₹149</span>
                  <span className="text-xs text-slate-400 font-medium">per 7 days</span>
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  Built for 48-hour hackathons when every minute counts
                </p>

                {/* CTA Button directly below price/subtitle (Neuraxis style) */}
                <div className="mt-6 mb-6">
                  <button
                    type="button"
                    disabled={loadingPlan === 'hackathon_pass'}
                    onClick={() => handleActivate('hackathon_pass')}
                    className="w-full py-3 rounded-full bg-white hover:bg-slate-200 text-slate-950 font-bold text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md"
                  >
                    {loadingPlan === 'hackathon_pass' && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{currentPlan === 'hackathon_pass' ? 'Extend Sprint' : 'Buy Now'}</span>
                  </button>
                </div>

                {/* Feature Checklist */}
                <div className="border-t border-white/[0.08] pt-5 space-y-3">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    Hackathon war room
                  </div>
                  <ul className="space-y-3">
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>
                        <strong>7 Days of Full-Power T1 ΛI</strong> — code, debug &amp; search nonstop
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Bespoke 7-Slide .pptx Pitch Deck &amp; Working Starter Repo</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Live AI Jury Roast to stress-test your pitch before judges do</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Sketch-to-App + 1-Click PDF exports for your squad</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* =========================================================================
              STATE 2: Pro Refills (Neuraxis Layout: Button Above Features)
             ========================================================================= */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
            {/* Refill 1: Quick Boost */}
            <div className="rounded-[32px] bg-[#0A0E18]/80 backdrop-blur-2xl border border-white/[0.08] p-7 sm:p-8 flex flex-col justify-between hover:border-white/15 transition-all">
              <div>
                <span className="text-sm font-semibold text-slate-300">Quick Boost</span>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-4xl font-black text-white">₹49</span>
                  <span className="text-xs text-slate-400 font-medium">1x recharge</span>
                </div>
                <p className="text-xs text-slate-400 mt-2">For late-night debugging &amp; last-minute submissions</p>

                <div className="mt-6 mb-6">
                  <button
                    type="button"
                    disabled={loadingPlan === 'refill_10'}
                    onClick={() => handleActivate('refill_10')}
                    className="w-full py-3 rounded-full bg-white hover:bg-slate-200 text-slate-950 font-bold text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md"
                  >
                    {loadingPlan === 'refill_10' && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Buy Now</span>
                  </button>
                </div>

                <div className="border-t border-white/[0.08] pt-5 space-y-3">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    Instant boost
                  </div>
                  <ul className="space-y-3">
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span><strong>Instant full-speed</strong> T1 ΛI capacity recharge</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Auto-handles deep code &amp; live web search</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Valid for 30 days · Instant UPI activation</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Refill 2: War-Room Pack (Center Featured Card with Luminous Blue Dome Glow) */}
            <div className="rounded-[32px] bg-gradient-to-b from-[#1D4ED8]/30 via-[#0B132B]/95 to-[#070B16] backdrop-blur-2xl border-2 border-blue-500/70 p-7 sm:p-8 flex flex-col justify-between shadow-[0_0_60px_rgba(29,78,216,0.3)] relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-400 to-transparent" />

              <div>
                <span className="text-sm font-extrabold uppercase tracking-wider text-blue-300">WAR-ROOM PACK</span>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-4xl sm:text-5xl font-black text-white">₹119</span>
                  <span className="text-xs text-blue-200 font-medium">3x heavy boost</span>
                </div>
                <p className="text-xs text-blue-200/80 mt-2">For hackathon finals, demos &amp; full-stack builds</p>

                <div className="mt-6 mb-6">
                  <button
                    type="button"
                    disabled={loadingPlan === 'refill_25'}
                    onClick={() => handleActivate('refill_25')}
                    className="w-full py-3.5 rounded-full bg-white hover:bg-slate-200 text-slate-950 font-black text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-[0_0_25px_rgba(255,255,255,0.4)]"
                  >
                    {loadingPlan === 'refill_25' && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Buy Now</span>
                  </button>
                </div>

                <div className="border-t border-blue-400/20 pt-5 space-y-3">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-blue-300">
                    Most popular top-up
                  </div>
                  <ul className="space-y-3">
                    <li className="flex items-start gap-2.5 text-xs text-white font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span><strong>3x Heavy Capacity</strong> — debug, architect &amp; search freely</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-white font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>Save 20% compared to Quick Boost</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-white font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>Stacks instantly on your active pass</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Refill 3: Architect Beast */}
            <div className="rounded-[32px] bg-[#0A0E18]/80 backdrop-blur-2xl border border-white/[0.08] p-7 sm:p-8 flex flex-col justify-between hover:border-white/15 transition-all">
              <div>
                <span className="text-sm font-semibold text-slate-300">Architect Beast</span>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-4xl font-black text-white">₹249</span>
                  <span className="text-xs text-slate-400 font-medium">6x max reserve</span>
                </div>
                <p className="text-xs text-slate-400 mt-2">For placement season &amp; major capstone projects</p>

                <div className="mt-6 mb-6">
                  <button
                    type="button"
                    disabled={loadingPlan === 'refill_60'}
                    onClick={() => handleActivate('refill_60')}
                    className="w-full py-3 rounded-full bg-white hover:bg-slate-200 text-slate-950 font-bold text-xs text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md"
                  >
                    {loadingPlan === 'refill_60' && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Buy Now</span>
                  </button>
                </div>

                <div className="border-t border-white/[0.08] pt-5 space-y-3">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    Zero expiry reserve
                  </div>
                  <ul className="space-y-3">
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span><strong>6x Max Reserve</strong> for deep multi-file &amp; system design</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Never expires — stays in your account until used</span>
                    </li>
                    <li className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>Priority queue + full live web &amp; canvas power</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
