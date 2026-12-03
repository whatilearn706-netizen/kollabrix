'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Moon,
  Paperclip,
  Sun,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';

interface PreviewScenario {
  id: 'life' | 'bill' | 'study';
  tabLabel: string;
  userPrompt: string;
  attachment?: string;
  replyLead: string;
  highlights: Array<{ label: string; tag?: string }>;
  footerChip?: string;
}

const PREVIEW_SCENARIOS: PreviewScenario[] = [
  {
    id: 'life',
    tabLabel: 'Life & Career',
    userPrompt: 'Bhai samajh nhi aarha, padhai aur career dono stuck lag raha hai.',
    replyLead: 'Ek minute ruk aur deep breath le — pehle samajhte hain exact bottleneck kahan hai:',
    highlights: [
      { label: 'Daily routine break ho raha hai', tag: 'A' },
      { label: 'Exam ya job clarity nahi mil rahi', tag: 'B' },
      { label: 'Mehnat ke baad bhi result slow hai', tag: 'C' },
    ],
    footerChip: 'Remembers your context across chats',
  },
  {
    id: 'bill',
    tabLabel: 'Bill & Photo',
    userPrompt: 'Explain this electricity notice simply.',
    attachment: 'electricity_bill_dec.jpg',
    replyLead: 'Amount Due: ₹2,480 · Due Date: 12 Dec 2026 (avoid ₹180 late fee).',
    highlights: [
      { label: 'Auto-pay active nahi hai — UPI se 12 Dec se pehle pay karein' },
      { label: 'Is mahine usage +42 units zyada hai (geyser / heater load)' },
    ],
    footerChip: '1-tap Share Summary on WhatsApp',
  },
  {
    id: 'study',
    tabLabel: 'Study & Notes',
    userPrompt: "Class 10 Ohm's Law short revision in Hinglish",
    replyLead: 'Formula: V = I × R (Voltage = Current × Resistance · Unit: Ohm Ω)',
    highlights: [
      { label: 'Constant temperature par current voltage ke directly proportional hota hai' },
      { label: 'Resistance badhne par circuit mein current kam ho jata hai' },
    ],
    footerChip: 'Quiz me (3 exam MCQs)',
  },
];

function GoogleLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

interface KaAiAuthGateProps {
  isLight: boolean;
  onToggleTheme: () => void;
  nextPath?: string;
}

/**
 * Tellver minimal Matte Obsidian auth page:
 * - Mobile: Live Tellver T1 preview clearly at the top; Google/Email login cleanly anchored at bottom.
 * - Desktop: Minimal small headline + Google/Email login on left; live preview window on right.
 */
export function KaAiAuthGate({ isLight, onToggleTheme, nextPath = '/kai-ai' }: KaAiAuthGateProps) {
  const safeNext = nextPath && nextPath.startsWith('/') ? nextPath : '/kai-ai';
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [pausedCycle, setPausedCycle] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [googleLoading, setGoogleLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (pausedCycle) return;
    const timer = setInterval(() => {
      setScenarioIdx((prev) => (prev + 1) % PREVIEW_SCENARIOS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [pausedCycle]);

  const clearExplicitSignout = () => {
    try {
      localStorage.removeItem('linkora_explicit_signout');
      sessionStorage.removeItem('linkora_explicit_signout');
      sessionStorage.removeItem('linkora_signing_out');
    } catch {}
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!isSupabaseConfigured()) {
      setErrorMsg('Authentication is not configured in environment.');
      return;
    }
    clearExplicitSignout();
    setGoogleLoading(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kollabrix.in';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });
      if (error) {
        setErrorMsg(error.message || 'Could not start Google login.');
        setGoogleLoading(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not start Google login.');
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!isSupabaseConfigured()) {
      setErrorMsg('Authentication is not configured in environment.');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg('Please enter your email and password.');
      return;
    }
    if (authMode === 'signup' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    clearExplicitSignout();
    setFormLoading(true);
    try {
      if (authMode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setErrorMsg(error.message || 'Incorrect email or password.');
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
            data: {
              full_name: fullName.trim() || cleanEmail.split('@')[0],
            },
          },
        });
        if (error) {
          setErrorMsg(error.message || 'Could not create account.');
        } else if (!data.session) {
          setInfoMsg('Check your email inbox to confirm your account, then log in.');
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setFormLoading(false);
    }
  };

  const scenario = PREVIEW_SCENARIOS[scenarioIdx];

  return (
    <div
      data-ka-chat-root="true"
      data-ka-light={isLight ? 'true' : undefined}
      style={
        isLight
          ? { backgroundColor: '#FAFAF9', color: '#09090B' }
          : { backgroundColor: '#111113', color: '#FAFAFA' }
      }
      className="min-h-[100dvh] w-full flex flex-col justify-between overflow-x-hidden font-sans"
    >
      {/* Minimal Top Bar */}
      <header className="w-full max-w-[1220px] mx-auto px-4 sm:px-8 pt-4 sm:pt-5 flex items-center justify-between shrink-0">
        <Link
          href="/ka-ai"
          className={`inline-flex items-center gap-2 text-[14px] font-medium transition-opacity hover:opacity-75 ${
            isLight ? 'text-zinc-800' : 'text-zinc-200'
          }`}
        >
          <ArrowLeft className="w-4 h-4 opacity-70" />
          <span className="inline-flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-lg inline-flex items-center justify-center ${
                isLight ? 'bg-zinc-900' : 'bg-[#19191C] border border-white/10'
              }`}
            >
              <KaiBrandEmblem size="sm" isLight={false} className="w-3.5 h-3.5" />
            </span>
            <span className="font-semibold tracking-tight">Tellver</span>
          </span>
        </Link>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isLight ? 'Switch to Dark mode' : 'Switch to Light mode'}
          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
            isLight
              ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
              : 'bg-[#19191C] hover:bg-zinc-800 border-white/10 text-zinc-300'
          }`}
        >
          {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Content: Mobile puts Showcase Preview on TOP & Login below; Desktop splits cleanly side-by-side */}
      <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-8 py-4 lg:py-10 flex flex-col justify-between lg:justify-center">
        <div className="w-full flex-1 lg:flex-initial grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-12 items-center">
          {/* Top on Mobile / Right on Desktop: Live Tellver T1 Preview Frame */}
          <div className="order-1 lg:order-2 lg:col-span-7 w-full self-start lg:self-center">
            {/* Compact minimal mobile label above preview */}
            <div className="lg:hidden mb-3 flex items-center justify-between px-0.5">
              <div className="inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span className={`text-[14px] font-medium tracking-tight ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                  Ask in English, Hindi &amp; Hinglish
                </span>
              </div>
            </div>

            <div
              onMouseEnter={() => setPausedCycle(true)}
              onMouseLeave={() => setPausedCycle(false)}
              className={`rounded-2xl border overflow-hidden transition-colors ${
                isLight
                  ? 'bg-white border-zinc-200 shadow-[0_8px_30px_rgba(0,0,0,0.05)] lg:shadow-[0_18px_55px_rgba(0,0,0,0.07)]'
                  : 'bg-[#161619] border-white/[0.08] shadow-[0_18px_60px_rgba(0,0,0,0.45)] lg:shadow-[0_26px_85px_rgba(0,0,0,0.58)]'
              }`}
            >
              {/* Frame Title Bar */}
              <div
                className={`px-3.5 sm:px-4 lg:px-5 py-2.5 sm:py-3 lg:py-3.5 border-b flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${
                  isLight ? 'border-zinc-200/80 bg-zinc-50/70' : 'border-white/[0.06] bg-[#19191C]'
                }`}
              >
                <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
                  <span className="flex items-center gap-1.5 opacity-45">
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-current" />
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-current" />
                    <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-current" />
                  </span>
                  <span className={`text-[11.5px] sm:text-[12px] lg:text-[12.5px] font-medium ml-1 whitespace-nowrap ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    Tellver T1
                  </span>
                </div>

                {/* Interactive Scenario Tabs */}
                <div className="grid grid-cols-3 sm:flex items-center gap-1">
                  {PREVIEW_SCENARIOS.map((s, idx) => {
                    const active = idx === scenarioIdx;
                    const Icon =
                      s.id === 'bill' ? Camera : s.id === 'study' ? BookOpen : MessageSquare;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setPausedCycle(true);
                          setScenarioIdx(idx);
                        }}
                        className={`px-1.5 sm:px-2.5 lg:px-3 py-1.5 sm:py-1 rounded-md text-[10.5px] sm:text-[11.5px] lg:text-[12px] font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                          active
                            ? isLight
                              ? 'bg-zinc-900 text-white'
                              : 'bg-white text-zinc-950'
                            : isLight
                              ? 'text-zinc-600 hover:bg-zinc-200/70'
                              : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200'
                        }`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span className="truncate">{s.tabLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Conversation Body Preview */}
              <div className="p-3.5 sm:p-6 lg:p-7 space-y-3.5 sm:space-y-5 lg:min-h-[365px] flex flex-col justify-between">
                <div className="space-y-3 sm:space-y-4 lg:space-y-5">
                  {/* User Bubble */}
                  <div className="flex justify-end">
                    <div
                      className={`max-w-[88%] sm:max-w-[85%] rounded-2xl border px-3 sm:px-3.5 lg:px-4 py-2 sm:py-2.5 lg:py-3 text-[12.5px] sm:text-[13.5px] lg:text-[14.5px] leading-relaxed space-y-1.5 ${
                        isLight
                          ? 'bg-[#F1F1EF] border-zinc-200/80 text-zinc-900'
                          : 'bg-[#222226] border-white/[0.08] text-zinc-100'
                      }`}
                    >
                      {scenario.attachment && (
                        <div
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono ${
                            isLight ? 'bg-white text-zinc-700 border border-zinc-200' : 'bg-black/35 text-zinc-300'
                          }`}
                        >
                          <Paperclip className="w-3 h-3" />
                          <span>{scenario.attachment}</span>
                        </div>
                      )}
                      <div>{scenario.userPrompt}</div>
                    </div>
                  </div>

                  {/* Tellver Reply */}
                  <div className="flex items-start gap-2.5 sm:gap-3">
                    <div
                      className={`w-6 h-6 lg:w-7 lg:h-7 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                        isLight ? 'bg-zinc-900 border-zinc-900' : 'bg-[#19191C] border-white/15'
                      }`}
                    >
                      <KaiBrandEmblem size="sm" isLight={false} className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 space-y-2 sm:space-y-2.5 min-w-0">
                      <p className={`text-[12.5px] sm:text-[13.5px] lg:text-[14.5px] leading-relaxed font-medium ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                        {scenario.replyLead}
                      </p>

                      <div className="space-y-1.5 lg:space-y-2">
                        {scenario.highlights.map((item, i) => (
                          <div
                            key={i}
                            className={`rounded-xl border px-2.5 sm:px-3 lg:px-3.5 py-1.5 sm:py-2 lg:py-2.5 text-[12px] sm:text-[12.5px] lg:text-[13.5px] flex items-center gap-2 sm:gap-2.5 ${
                              i === 0 && scenario.id === 'life'
                                ? isLight
                                  ? 'bg-zinc-50 border-blue-500/40 text-zinc-900'
                                  : 'bg-[#1F1F23] border-blue-400/35 text-zinc-100'
                                : isLight
                                  ? 'bg-zinc-50/70 border-zinc-200/80 text-zinc-700'
                                  : 'bg-white/[0.025] border-white/[0.07] text-zinc-300'
                            }`}
                          >
                            {item.tag ? (
                              <span
                                className={`w-5 h-5 rounded-md text-[10.5px] font-semibold flex items-center justify-center shrink-0 ${
                                  i === 0
                                    ? 'bg-blue-500 text-white'
                                    : isLight
                                      ? 'bg-zinc-200 text-zinc-700'
                                      : 'bg-white/10 text-zinc-300'
                                }`}
                              >
                                {item.tag}
                              </span>
                            ) : (
                              <Check className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`} />
                            )}
                            <span className="leading-snug">{item.label}</span>
                          </div>
                        ))}
                      </div>

                      {scenario.footerChip && (
                        <div className="hidden sm:block pt-0.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] lg:text-[11.5px] font-medium border ${
                              isLight
                                ? 'bg-zinc-50 border-zinc-200 text-zinc-600'
                                : 'bg-white/[0.03] border-white/10 text-zinc-400'
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                            <span>{scenario.footerChip}</span>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quiet Mock Composer Bar (hidden on small mobile to preserve breathing room) */}
                <div
                  className={`hidden sm:flex rounded-xl border px-3.5 lg:px-4 py-2 lg:py-2.5 items-center justify-between ${
                    isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-400' : 'bg-[#111113] border-white/[0.08] text-zinc-500'
                  }`}
                >
                  <span className="text-[12.5px] lg:text-[13px]">Ask anything in English, Hindi, or Hinglish...</span>
                  <span
                    className={`w-6 h-6 lg:w-7 lg:h-7 rounded-full flex items-center justify-center ${
                      isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                    }`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom on Mobile / Left on Desktop: Small Minimal Title + Clean Auth Buttons */}
          <div className="order-2 lg:order-1 lg:col-span-5 space-y-4 sm:space-y-5 max-w-[400px] mx-auto lg:mx-0 w-full mt-auto lg:mt-0 pt-2 lg:pt-0 pb-[max(12px,env(safe-area-inset-bottom))] lg:pb-0">
            <div className="hidden lg:block space-y-2">
              <div className="inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span
                  className={`text-[12.5px] font-medium tracking-tight ${
                    isLight ? 'text-zinc-500' : 'text-zinc-400'
                  }`}
                >
                  Tellver T1
                </span>
              </div>

              <h1 className="text-[26px] leading-[1.25] tracking-[-0.02em] font-medium">
                Ask in Hindi, Hinglish &amp; English.
              </h1>
            </div>

            {errorMsg && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-500 font-medium">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-500 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{infoMsg}</span>
              </div>
            )}

            {!showEmailForm ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading}
                  className={`w-full h-[48px] sm:h-[50px] rounded-xl px-4 text-[14.5px] font-medium inline-flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 ${
                    isLight
                      ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                      : 'bg-white hover:bg-zinc-200 text-zinc-950'
                  }`}
                >
                  {googleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <GoogleLogo className="w-4 h-4" />
                  )}
                  <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setShowEmailForm(true);
                    setErrorMsg('');
                  }}
                  className={`w-full h-[44px] sm:h-[46px] rounded-xl px-4 text-[14px] font-medium border inline-flex items-center justify-center transition-colors cursor-pointer ${
                    isLight
                      ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-800'
                      : 'bg-[#19191C] hover:bg-white/[0.06] border-white/10 text-zinc-200'
                  }`}
                >
                  Log in or sign up with Email
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleEmailSubmit}
                className={`rounded-2xl border p-4 space-y-3 ${
                  isLight ? 'bg-white border-zinc-200 shadow-xs' : 'bg-[#19191C] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-medium">
                    {authMode === 'login' ? 'Log in with Email' : 'Create account'}
                  </h2>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode((m) => (m === 'login' ? 'signup' : 'login'));
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className={`text-xs font-medium underline underline-offset-2 cursor-pointer ${
                        isLight ? 'text-zinc-700 hover:text-zinc-950' : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      {authMode === 'login' ? 'Create account' : 'Log in'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowEmailForm(false);
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      aria-label="Close email form"
                      className={`p-1 rounded-md cursor-pointer ${
                        isLight ? 'text-zinc-500 hover:bg-zinc-100' : 'text-zinc-400 hover:bg-white/10'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {authMode === 'signup' && (
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className={`w-full h-10 px-3.5 rounded-lg border text-[14px] focus:outline-none ${
                      isLight
                        ? 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500'
                        : 'bg-[#111113] border-white/10 text-white placeholder:text-zinc-500 focus:border-white/30'
                    }`}
                  />
                )}

                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className={`w-full h-10 px-3.5 rounded-lg border text-[14px] focus:outline-none ${
                    isLight
                      ? 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500'
                      : 'bg-[#111113] border-white/10 text-white placeholder:text-zinc-500 focus:border-white/30'
                  }`}
                />

                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className={`w-full h-10 pl-3.5 pr-10 rounded-lg border text-[14px] focus:outline-none ${
                      isLight
                        ? 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500'
                        : 'bg-[#111113] border-white/10 text-white placeholder:text-zinc-500 focus:border-white/30'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${
                      isLight ? 'text-zinc-500' : 'text-zinc-400'
                    }`}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={formLoading}
                  className={`w-full h-10 rounded-lg text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                    isLight ? 'bg-zinc-900 hover:bg-zinc-800 text-white' : 'bg-white hover:bg-zinc-200 text-zinc-950'
                  }`}
                >
                  {formLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{authMode === 'login' ? 'Continue' : 'Create account'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Quiet Footer (Desktop only so mobile stays crisp & uncluttered above Safari bar) */}
      <footer className="hidden lg:flex w-full max-w-[1220px] mx-auto px-8 pb-5 items-center justify-between text-[11.5px] text-zinc-500">
        <span>Tellver · Built for India</span>
        <span>Kollabrix</span>
      </footer>
    </div>
  );
}
