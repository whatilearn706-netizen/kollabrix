'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Loader2,
  MessageSquareHeart,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';

const SHOWCASE_CARDS = [
  {
    badge: 'Photo & Docs',
    title: 'Snap a bill, notice, or homework',
    desc: 'Instant summary, due dates & WhatsApp reply in 1 tap',
    icon: Camera,
  },
  {
    badge: 'Hinglish • हिंदी • EN',
    title: 'Talk naturally, just like a friend',
    desc: 'Remembers your goals, studies & projects across chats',
    icon: MessageSquareHeart,
  },
  {
    badge: 'Life & Career',
    title: 'Zero-fluff interactive clarity',
    desc: 'Tappable diagnostic choices instead of boring blog walls',
    icon: Compass,
  },
];

function GoogleLogo({ className = 'w-5 h-5' }: { className?: string }) {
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
 * Tellver signature Midnight Cobalt & Glassmorphic login gate (replaces generic clone screens).
 */
export function KaAiAuthGate({ isLight, onToggleTheme, nextPath = '/kai-ai' }: KaAiAuthGateProps) {
  const safeNext = nextPath && nextPath.startsWith('/') ? nextPath : '/kai-ai';
  const [cardIdx, setCardIdx] = useState(0);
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
    const timer = setInterval(() => {
      setCardIdx((prev) => (prev + 1) % SHOWCASE_CARDS.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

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

  const activeShowcase = SHOWCASE_CARDS[cardIdx];
  const ShowcaseIcon = activeShowcase.icon;

  return (
    <div
      data-ka-chat-root="true"
      data-ka-light={isLight ? 'true' : undefined}
      style={
        isLight
          ? {
              backgroundColor: '#F8FAFC',
              color: '#0F172A',
              backgroundImage:
                'radial-gradient(60% 45% at 50% 0%, rgba(37, 99, 235, 0.10) 0%, transparent 100%)',
            }
          : {
              backgroundColor: '#0A0D14',
              color: '#F8FAFC',
              backgroundImage:
                'radial-gradient(65% 50% at 50% 0%, rgba(37, 99, 235, 0.22) 0%, rgba(29, 78, 216, 0.06) 55%, transparent 100%)',
            }
      }
      className="h-[100dvh] w-full flex flex-col justify-between overflow-y-auto font-sans"
    >
      {/* Top Bar */}
      <header className="px-4 sm:px-6 pt-4 flex items-center justify-between shrink-0">
        <Link
          href="/ka-ai"
          className={`h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-[13px] font-medium border transition-colors ${
            isLight
              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
              : 'bg-blue-500/10 hover:bg-blue-500/20 border-blue-400/20 text-blue-100'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="inline-flex items-center gap-1.5">
            <KaiBrandEmblem size="sm" isLight={isLight} />
            <span className="font-semibold tracking-tight">Tellver</span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isLight ? 'Switch to Dark mode' : 'Switch to Light mode'}
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-zinc-200'
            }`}
          >
            {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          {showEmailForm && (
            <button
              type="button"
              onClick={() => {
                setShowEmailForm(false);
                setErrorMsg('');
                setInfoMsg('');
              }}
              aria-label="Close login form"
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                  : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-zinc-200'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Center Tellver Glowing Cobalt Orb + Rotating Indian AI Showcase */}
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-6 text-center max-w-[540px] mx-auto w-full">
        <div className="relative flex items-center justify-center mb-6">
          <span
            aria-hidden="true"
            className="absolute w-32 h-32 rounded-full bg-blue-500/25 blur-2xl animate-pulse"
          />
          <span
            aria-hidden="true"
            className={`absolute w-24 h-24 rounded-full border ${
              isLight ? 'border-blue-500/30 bg-blue-500/10' : 'border-blue-400/30 bg-blue-500/15'
            }`}
          />
          <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-700 shadow-[0_0_38px_rgba(37,99,235,0.65)] flex items-center justify-center border border-blue-300/35">
            <KaiBrandEmblem size="md" isLight={false} />
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-medium border mb-3 ${
            isLight
              ? 'bg-blue-50 border-blue-200 text-blue-700'
              : 'bg-blue-500/15 border-blue-400/25 text-blue-200'
          }`}
        >
          <Sparkles className="w-3 h-3" />
          <span>Powered by Tellver T1 AI</span>
        </span>

        <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-tight leading-[1.18]">
          Your everyday Indian AI
        </h1>
        <p className={`mt-2 text-[14px] sm:text-[15px] max-w-[400px] leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
          Built for Hinglish, Hindi &amp; English — talk life, solve homework, scan bills &amp; get things done fast.
        </p>

        {/* Live Rotating Use-Case Card */}
        <div
          key={cardIdx}
          className={`mt-5 w-full rounded-2xl border px-4 py-3 text-left flex items-center gap-3.5 transition-all duration-300 ${
            isLight
              ? 'bg-white/90 border-slate-200 shadow-sm'
              : 'bg-[#111726]/90 border-blue-400/20 shadow-[0_8px_30px_rgba(0,0,0,0.35)]'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/25 to-indigo-500/25 border border-blue-400/25 flex items-center justify-center shrink-0 text-blue-400">
            <ShowcaseIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-semibold uppercase tracking-wide ${isLight ? 'text-blue-600' : 'text-blue-300'}`}>
                {activeShowcase.badge}
              </span>
              <span className="flex items-center gap-1">
                {SHOWCASE_CARDS.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${
                      i === cardIdx
                        ? 'w-4 bg-blue-500'
                        : isLight
                          ? 'w-1.5 bg-slate-300'
                          : 'w-1.5 bg-white/20'
                    }`}
                  />
                ))}
              </span>
            </div>
            <p className="text-[14px] font-medium truncate mt-0.5">{activeShowcase.title}</p>
            <p className={`text-[12px] truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              {activeShowcase.desc}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Glassmorphic Sign-In Card */}
      <div className="w-full sm:max-w-[440px] sm:mx-auto sm:pb-6">
        <div
          className={`rounded-t-[28px] sm:rounded-[28px] border-t sm:border backdrop-blur-xl px-5 pt-5 pb-[max(22px,env(safe-area-inset-bottom))] space-y-3 ${
            isLight
              ? 'bg-white/95 border-slate-200 shadow-lg'
              : 'bg-[#111726]/85 border-blue-400/20 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]'
          }`}
        >
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-400 font-medium">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-400 font-medium flex items-center gap-2">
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
                className="w-full h-[52px] rounded-2xl px-4 text-[15.5px] font-semibold inline-flex items-center justify-center gap-3 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-[0_6px_24px_rgba(37,99,235,0.35)]"
              >
                {googleLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center">
                    <GoogleLogo className="w-4 h-4" />
                  </span>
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
                className={`w-full h-[48px] rounded-2xl px-4 text-[14.5px] font-medium border inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-slate-100'
                }`}
              >
                Log in or sign up with Email
              </button>

              <p className={`text-center text-[11.5px] pt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Free daily chats • Plans from <span className="font-semibold text-blue-400">₹229/mo via UPI</span>
              </p>
            </div>
          ) : (
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <div className="flex items-center justify-between pb-1">
                <h2 className="text-[16px] font-semibold">
                  {authMode === 'login' ? 'Log in to Tellver' : 'Create your Tellver account'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode((m) => (m === 'login' ? 'signup' : 'login'));
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300 underline underline-offset-2 cursor-pointer"
                >
                  {authMode === 'login' ? 'Create account' : 'Have an account? Log in'}
                </button>
              </div>

              {authMode === 'signup' && (
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className={`w-full h-11 px-4 rounded-xl border text-[14.5px] focus:outline-none ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                      : 'bg-white/[0.06] border-white/10 text-white placeholder:text-slate-400 focus:border-blue-400'
                  }`}
                />
              )}

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className={`w-full h-11 px-4 rounded-xl border text-[14.5px] focus:outline-none ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                    : 'bg-white/[0.06] border-white/10 text-white placeholder:text-slate-400 focus:border-blue-400'
                }`}
              />

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className={`w-full h-11 pl-4 pr-11 rounded-xl border text-[14.5px] focus:outline-none ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                      : 'bg-white/[0.06] border-white/10 text-white placeholder:text-slate-400 focus:border-blue-400'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${
                    isLight ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="submit"
                disabled={formLoading}
                className="w-full h-11 rounded-xl text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white"
              >
                {formLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{authMode === 'login' ? 'Continue' : 'Sign up'}</span>
              </button>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading}
                className={`w-full h-11 rounded-xl text-[14px] font-medium inline-flex items-center justify-center gap-2.5 border transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-white'
                }`}
              >
                <GoogleLogo className="w-4 h-4" />
                <span>Continue with Google</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
