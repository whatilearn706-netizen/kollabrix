'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Gift,
  Image as ImageIcon,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';
import { KaAiAuthGate } from '@/components/ka-ai/KaAiAuthGate';

const DEVICE_TOKEN_KEY = 'kai_shop_dev_token_v1';
const DEVICE_CLAIMED_KEY = 'kai_shop_pass_claimed_v1';
const PENDING_PASS_KEY = 'kai_pending_shop_pass_v1';
const THEME_KEY = 'kai_ai_everyday_theme_v1';

function getOrCreateDeviceToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    let tok = localStorage.getItem(DEVICE_TOKEN_KEY);
    if (!tok) {
      tok =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(DEVICE_TOKEN_KEY, tok);
    }
    return tok;
  } catch {
    return '';
  }
}

function ClaimPassContent() {
  const searchParams = useSearchParams();
  const urlCode = (
    searchParams.get('pass') ||
    searchParams.get('claim') ||
    searchParams.get('code') ||
    ''
  )
    .trim()
    .toUpperCase();
  const { user, isLoading: authLoading } = useAuth();

  const [isLight, setIsLight] = useState(false);
  const [codeInput, setCodeInput] = useState(urlCode);
  const [activeCode, setActiveCode] = useState(urlCode);
  const [checking, setChecking] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [pendingAutoClaim, setPendingAutoClaim] = useState(false);
  const autoClaimFiredRef = useRef(false);

  const [checkState, setCheckState] = useState<{
    status: string;
    eligible: boolean;
    deviceLocked: boolean;
    shopName: string;
    passDays: number;
    passTier: 'go' | 'pro';
  }>({
    status: urlCode ? 'checking' : 'no_code',
    eligible: false,
    deviceLocked: false,
    shopName: '',
    passDays: 15,
    passTier: 'go',
  });

  const [claimedResult, setClaimedResult] = useState<{
    shopName: string;
    passDays: number;
    passTier: 'go' | 'pro';
    expiresAt: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    try {
      const t = localStorage.getItem(THEME_KEY);
      if (t === 'light') setIsLight(true);
      const savedPending = localStorage.getItem(PENDING_PASS_KEY);
      if (!urlCode && savedPending) {
        setCodeInput(savedPending);
        setActiveCode(savedPending);
        setPendingAutoClaim(true);
      } else if (urlCode && savedPending === urlCode) {
        setPendingAutoClaim(true);
      }
    } catch {}
  }, [urlCode]);

  const checkEligibility = useCallback(async (targetCode: string) => {
    setChecking(true);
    setErrorMsg('');
    const devToken = getOrCreateDeviceToken();
    let localClaimed = false;
    try {
      localClaimed = localStorage.getItem(DEVICE_CLAIMED_KEY) === '1';
    } catch {}

    try {
      const qs = new URLSearchParams();
      if (targetCode) qs.set('code', targetCode);
      if (devToken) qs.set('dev', devToken);
      const res = await fetch(`/api/kai-ai/shop-pass?${qs.toString()}`, { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (data) {
        const isLocked = Boolean(data.deviceLocked || localClaimed);
        const resolvedStatus = isLocked ? 'device_locked' : data.status || 'invalid';
        if (
          resolvedStatus === 'device_locked' ||
          resolvedStatus === 'used' ||
          resolvedStatus === 'account_claimed' ||
          resolvedStatus === 'paid_plan' ||
          resolvedStatus === 'invalid' ||
          resolvedStatus === 'revoked'
        ) {
          try {
            localStorage.removeItem(PENDING_PASS_KEY);
          } catch {}
        }
        setCheckState({
          status: resolvedStatus,
          eligible: !isLocked && Boolean(data.eligible),
          deviceLocked: isLocked,
          shopName: data.shopName || '',
          passDays: Number(data.passDays || 15),
          passTier: data.passTier === 'pro' ? 'pro' : 'go',
        });
      }
    } catch {
      setErrorMsg('Could not check pass right now.');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkEligibility(activeCode);
  }, [activeCode, user?.id, checkEligibility]);

  const performClaim = useCallback(async (targetCode: string) => {
    if (!targetCode) return;
    setClaiming(true);
    setErrorMsg('');
    const devToken = getOrCreateDeviceToken();

    try {
      const res = await fetch('/api/kai-ai/shop-pass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: targetCode, deviceToken: devToken }),
      });
      const data = await res.json().catch(() => null);

      if (res.status === 401) {
        setPendingAutoClaim(true);
        setShowAuth(true);
        return;
      }

      if (!res.ok || !data?.ok) {
        try {
          localStorage.removeItem(PENDING_PASS_KEY);
        } catch {}
        setPendingAutoClaim(false);
        if (data?.deviceLocked) {
          try {
            localStorage.setItem(DEVICE_CLAIMED_KEY, '1');
          } catch {}
          setCheckState((prev) => ({ ...prev, status: 'device_locked', eligible: false, deviceLocked: true }));
        }
        setErrorMsg(data?.error || 'Could not claim this pass.');
        return;
      }

      try {
        localStorage.setItem(DEVICE_CLAIMED_KEY, '1');
        localStorage.removeItem(PENDING_PASS_KEY);
      } catch {}
      setShowAuth(false);
      setPendingAutoClaim(false);
      setClaimedResult({
        shopName: data.shopName || checkState.shopName || 'Partner Shop',
        passDays: Number(data.passDays || 15),
        passTier: data.passTier === 'pro' ? 'pro' : checkState.passTier,
        expiresAt: data.expiresAt || '',
      });
    } catch {
      setErrorMsg('Network issue while activating your pass. Please retry.');
    } finally {
      setClaiming(false);
    }
  }, [checkState.shopName, checkState.passTier]);

  // Auto-claim cleanly the instant a user finishes logging in / returning from Google OAuth
  useEffect(() => {
    let hasPending = pendingAutoClaim;
    try {
      if (!hasPending && activeCode && localStorage.getItem(PENDING_PASS_KEY) === activeCode) {
        hasPending = true;
      }
    } catch {}
    if (
      user?.id &&
      hasPending &&
      activeCode &&
      !claiming &&
      !claimedResult &&
      !errorMsg &&
      checkState.status === 'ready' &&
      !autoClaimFiredRef.current
    ) {
      autoClaimFiredRef.current = true;
      void performClaim(activeCode);
    }
  }, [user?.id, pendingAutoClaim, activeCode, claiming, claimedResult, errorMsg, checkState.status, performClaim]);

  if (showAuth && !user) {
    const returnNext = activeCode
      ? `/kai-ai/claim?pass=${encodeURIComponent(activeCode)}`
      : '/kai-ai/claim';
    return (
      <div className="min-h-[100dvh] w-full flex flex-col">
        <div
          className={`px-4 py-2.5 text-center text-xs font-medium border-b ${
            isLight
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
          }`}
        >
          Log in or create your free account to unlock your{' '}
          <strong>
            {checkState.passDays}-Day {checkState.passTier === 'pro' ? 'T1 Pro' : 'T1 Go'} Pass
          </strong>
          {checkState.shopName ? ` from ${checkState.shopName}` : ''}
        </div>
        <div className="flex-1">
          <KaAiAuthGate
            isLight={isLight}
            nextPath={returnNext}
            onToggleTheme={() => setIsLight((p) => !p)}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      data-ka-chat-root="true"
      data-ka-light={isLight ? 'true' : undefined}
      className={`min-h-[100dvh] w-full flex flex-col items-center justify-center p-4 sm:p-6 ${
        isLight ? 'bg-white text-zinc-950' : 'bg-black text-white'
      }`}
    >
      <div
        className={`w-full max-w-[440px] rounded-3xl border p-6 sm:p-7 space-y-5 shadow-2xl ${
          isLight
            ? 'bg-white border-zinc-200'
            : 'bg-[#0C0C0E] border-white/15'
        }`}
      >
        <div className="flex items-center justify-between">
          <Link href="/kai-ai" className="inline-flex items-center gap-2.5">
            <KaiBrandEmblem size="md" isLight={isLight} />
            <span className="text-[17px] font-semibold tracking-tight">Tellver</span>
          </Link>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
              isLight
                ? 'bg-zinc-100 border-zinc-200 text-zinc-700'
                : 'bg-white/[0.06] border-white/10 text-zinc-300'
            }`}
          >
            1-Time Shop Offer
          </span>
        </div>

        {checking || authLoading ? (
          <div className="py-12 text-center space-y-3">
            <Loader2 className="w-7 h-7 animate-spin mx-auto text-zinc-400" />
            <p className="text-sm text-zinc-400">Checking QR pass...</p>
          </div>
        ) : claimedResult ? (
          <div className="space-y-5 py-2 text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight">
                {claimedResult.passDays}-Day{' '}
                {claimedResult.passTier === 'pro' ? 'T1 Pro' : 'T1 Go'} Pass Active!
              </h1>
              <p className={`text-sm ${isLight ? 'text-zinc-600' : 'text-zinc-300'}`}>
                Gifted by <strong>{claimedResult.shopName}</strong>
                {claimedResult.passTier === 'pro' ? ' · ₹1,099 Plan Unlocked' : ''}
              </p>
            </div>
            <div
              className={`rounded-2xl border p-4 text-left space-y-2.5 text-[13px] ${
                isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-700' : 'bg-white/[0.04] border-white/10 text-zinc-200'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Step-by-step homework &amp; exam help in simple words (Hindi, Hinglish &amp; English)</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Click a photo of any book question, notes, or PDF to understand it fast</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Personal study tutor &amp; visual project helper — completely free for {claimedResult.passDays} days</span>
              </div>
            </div>
            <Link
              href="/kai-ai"
              className={`w-full h-12 rounded-full font-semibold text-[15px] inline-flex items-center justify-center gap-2 transition-all ${
                isLight
                  ? 'bg-zinc-950 hover:bg-zinc-800 text-white'
                  : 'bg-gradient-to-b from-zinc-200 via-zinc-100 to-zinc-300 hover:brightness-95 text-zinc-950'
              }`}
            >
              <span>Start Asking Questions</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : checkState.deviceLocked || checkState.status === 'device_locked' ? (
          <div className="space-y-4 py-2 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold">Shop Offer Already Used on This Phone</h1>
            <p className={`text-sm leading-relaxed ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
              Each phone can claim this free shop gift only once. Open Tellver below to continue with your account.
            </p>
            <Link
              href="/kai-ai"
              className={`w-full h-11 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-2 ${
                isLight ? 'bg-zinc-950 text-white' : 'bg-white text-zinc-950'
              }`}
            >
              <span>Open Tellver</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : checkState.status === 'ready' ? (
          <div className="space-y-5">
            <div className="space-y-2 text-center">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                <Gift className="w-6 h-6" />
              </div>
              {checkState.shopName && (
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Gift from {checkState.shopName}
                </p>
              )}
              <h1 className="text-2xl font-bold tracking-tight">
                Unlock {checkState.passDays} Days {checkState.passTier === 'pro' ? 'T1 Pro' : 'T1 Go'} Free
              </h1>
              <p className={`text-[13.5px] ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
                {checkState.passTier === 'pro'
                  ? '₹1,099 Plan Gift — Pro reasoning, live web search & visuals in Hindi, Hinglish & English.'
                  : 'Personal study & everyday assistant in English, Hindi, and Hinglish.'}
              </p>
            </div>

            <div
              className={`rounded-2xl border p-4 space-y-3 text-[13px] ${
                isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-700' : 'bg-white/[0.04] border-white/10 text-zinc-200'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span><strong>Easy step-by-step study help</strong> — turn tough Math, Science &amp; school doubts into simple answers</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Camera className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Snap homework, notes or PDFs</strong> — click a photo and get clear solutions in seconds</span>
              </div>
              <div className="flex items-start gap-2.5">
                <ImageIcon className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <span><strong>Smart everyday &amp; project visuals</strong> — built for students &amp; parents, ₹0 cost with zero auto-charge</span>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-center text-rose-400 leading-relaxed">{errorMsg}</p>
            )}

            <button
              type="button"
              disabled={claiming}
              onClick={() => {
                if (!user?.id) {
                  try {
                    if (activeCode) localStorage.setItem(PENDING_PASS_KEY, activeCode);
                  } catch {}
                  setPendingAutoClaim(true);
                  setShowAuth(true);
                } else {
                  void performClaim(activeCode);
                }
              }}
              className={`w-full h-12 rounded-full font-semibold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60 ${
                isLight
                  ? 'bg-zinc-950 hover:bg-zinc-800 text-white'
                  : 'bg-gradient-to-b from-zinc-200 via-zinc-100 to-zinc-300 hover:brightness-95 text-zinc-950'
              }`}
            >
              {claiming && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{user?.id ? `Claim ${checkState.passDays} Days Free` : 'Continue to Claim'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>1-time gift pass · 100% Free, no card or auto-charge</span>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center space-y-1.5">
              <QrCode className="w-10 h-10 mx-auto text-zinc-400" />
              <h1 className="text-xl font-bold">
                {checkState.status === 'used'
                  ? 'QR Slip Already Claimed'
                  : checkState.status === 'account_claimed'
                    ? 'Account Already Claimed Shop Pass'
                    : checkState.status === 'paid_plan'
                      ? 'Active Paid Plan Found'
                      : checkState.status === 'revoked'
                        ? 'QR Offer Paused'
                        : 'Enter Your Shop Pass Code'}
              </h1>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
                {checkState.status === 'used'
                  ? 'Each printed shop QR pamphlet only works once. Ask at the counter on your next visit!'
                  : checkState.status === 'account_claimed'
                    ? 'Your account has already activated a free 15-day Shop Pass before.'
                    : checkState.status === 'paid_plan'
                      ? 'You already enjoy full Tellver T1 Go / T1 Pro benefits.'
                      : 'Type the code printed under the QR on your shop pamphlet (e.g. KAI-8F2K9P).'}
              </p>
            </div>

            {checkState.status !== 'used' &&
              checkState.status !== 'account_claimed' &&
              checkState.status !== 'paid_plan' && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="KAI-XXXXXX"
                    className={`flex-1 px-3.5 py-2.5 rounded-xl border font-mono text-sm focus:outline-none ${
                      isLight
                        ? 'bg-zinc-50 border-zinc-200 text-zinc-950'
                        : 'bg-white/[0.05] border-white/15 text-white'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setActiveCode(codeInput.trim().toUpperCase())}
                    className={`px-4 rounded-xl text-sm font-semibold cursor-pointer ${
                      isLight ? 'bg-zinc-950 text-white' : 'bg-white text-zinc-950'
                    }`}
                  >
                    Check
                  </button>
                </div>
              )}

            <Link
              href="/kai-ai"
              className={`w-full h-11 rounded-full font-semibold text-sm inline-flex items-center justify-center gap-2 border ${
                isLight
                  ? 'border-zinc-200 hover:bg-zinc-50 text-zinc-900'
                  : 'border-white/15 hover:bg-white/[0.06] text-zinc-200'
              }`}
            >
              <span>Open Tellver</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function KaiClaimPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] w-full bg-black text-white flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
        </div>
      }
    >
      <ClaimPassContent />
    </Suspense>
  );
}
