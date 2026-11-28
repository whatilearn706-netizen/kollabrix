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
        name: 'Kollabrix KΛ AI',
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
            Whether you are preparing for hackathons or cracking placements, KΛ AI offers flexible plans designed to grow with your needs.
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
                <span>+ Pro Refill Packs</span>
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
                  For individuals and early experimentation
                </p>

                {/* CTA Button placed directly below price/subtitle (Neuraxis style) */}
                <div className="mt-6 mb-7">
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
                <ul className="space-y-3">
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>4 KΛ-1 Fast queries / day</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>2 Practice IDE Bug Coach hints</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>Campus Teammates &amp; Hackathons</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>Access to essential AI tools</span>
                  </li>
                </ul>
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
                  For professionals and growing developers
                </p>

                {/* CTA Button directly below price/subtitle (Neuraxis style) */}
                <div className="mt-6 mb-7">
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
                {/* Feature Checklist */}
                <ul className="space-y-3">
                  <li className="flex items-center gap-2.5 text-xs text-white font-medium">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>
                      <strong>{proBilling === 'pro_monthly' ? '40' : '240'} Genuine KΛ-Pro</strong> Reasoning Audits
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-white font-medium">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>50 KΛ-1 Fast queries / day sitewide</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-white font-medium">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>AI 3-Judge Roast &amp; Verified Builder Passport</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-white font-medium">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>1-Click PDF exports + Priority Boost</span>
                  </li>
                </ul>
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
                  For hackathon weekend &amp; sprint builds
                </p>

                {/* CTA Button directly below price/subtitle (Neuraxis style) */}
                <div className="mt-6 mb-7">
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
                {/* Feature Checklist */}
                <ul className="space-y-3">
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span><strong>12 Real KΛ-Pro</strong> Reasoning Audits</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>30 KΛ-1 Fast queries / day</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>Bespoke PPT Pitch Deck (.pptx) &amp; Starter Repo</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>1-Click PDF exports for project notes</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        ) : (
          /* =========================================================================
              STATE 2: Pro Refills (Neuraxis Layout: Button Above Features)
             ========================================================================= */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
            {/* Refill 1: Quick Sprint (10 Audits) */}
            <div className="rounded-[32px] bg-[#0A0E18]/80 backdrop-blur-2xl border border-white/[0.08] p-7 sm:p-8 flex flex-col justify-between hover:border-white/15 transition-all">
              <div>
                <span className="text-sm font-semibold text-slate-300">Quick Sprint</span>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-4xl font-black text-white">₹49</span>
                  <span className="text-xs text-slate-400 font-medium">10 audits</span>
                </div>
                <p className="text-xs text-slate-400 mt-2">For quick late-night bug fixes</p>

                <div className="mt-6 mb-7">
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

                <ul className="space-y-3">
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span><strong>10 Genuine KΛ-Pro</strong> Reasoning runs</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>Valid for 30 days</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>Instant activation via UPI</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Refill 2: War-Room Pack (Center Featured Card with Luminous Blue Dome Glow) */}
            <div className="rounded-[32px] bg-gradient-to-b from-[#1D4ED8]/30 via-[#0B132B]/95 to-[#070B16] backdrop-blur-2xl border-2 border-blue-500/70 p-7 sm:p-8 flex flex-col justify-between shadow-[0_0_60px_rgba(29,78,216,0.3)] relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-400 to-transparent" />

              <div>
                <span className="text-sm font-extrabold uppercase tracking-wider text-blue-300">WAR-ROOM PACK</span>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-4xl sm:text-5xl font-black text-white">₹119</span>
                  <span className="text-xs text-blue-200 font-medium">25 audits</span>
                </div>
                <p className="text-xs text-blue-200/80 mt-2">For hackathon finals &amp; deep architectural reviews</p>

                <div className="mt-6 mb-7">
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

                <ul className="space-y-3">
                  <li className="flex items-center gap-2.5 text-xs text-white font-medium">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span><strong>25 Genuine KΛ-Pro</strong> Reasoning runs</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-white font-medium">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>Save 20% vs Quick Sprint</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-white font-medium">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>Instant stack on current active plan</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Refill 3: Architect Beast (60 Audits) */}
            <div className="rounded-[32px] bg-[#0A0E18]/80 backdrop-blur-2xl border border-white/[0.08] p-7 sm:p-8 flex flex-col justify-between hover:border-white/15 transition-all">
              <div>
                <span className="text-sm font-semibold text-slate-300">Architect Beast</span>
                <div className="flex items-baseline gap-1.5 mt-2">
                  <span className="text-4xl font-black text-white">₹249</span>
                  <span className="text-xs text-slate-400 font-medium">60 audits</span>
                </div>
                <p className="text-xs text-slate-400 mt-2">For heavy placement &amp; FAANG interview prep</p>

                <div className="mt-6 mb-7">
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

                <ul className="space-y-3">
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span><strong>60 Genuine KΛ-Pro</strong> Reasoning runs</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>Zero Expiry — Keep Audits Forever Until Used</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>Priority Deep Queue &amp; Multi-file Architecture</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
