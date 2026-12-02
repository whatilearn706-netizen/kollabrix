'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Moon, Sun, X } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { KaBrandEmblem } from '@/components/brands/KaBrandSuite';

const ROTATING_PHRASES = [
  'KAI AI',
  "Let's brainstorm",
  "Let's learn",
  "Let's explore",
  "Let's collaborate",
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
 * Full-screen ChatGPT-style onboarding & login gate for KΛI.
 * Requires users to sign in with Google or Email before chatting or claiming a pass.
 */
export function KaAiAuthGate({ isLight, onToggleTheme, nextPath = '/kai-ai' }: KaAiAuthGateProps) {
  const safeNext = nextPath && nextPath.startsWith('/') ? nextPath : '/kai-ai';
  const [phraseIdx, setPhraseIdx] = useState(0);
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
      setPhraseIdx((prev) => (prev + 1) % ROTATING_PHRASES.length);
    }, 2200);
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

  return (
    <div
      data-ka-chat-root="true"
      data-ka-light={isLight ? 'true' : undefined}
      style={
        isLight
          ? { backgroundColor: '#FFFFFF', color: '#111827' }
          : { backgroundColor: '#000000', color: '#FFFFFF' }
      }
      className={`h-[100dvh] w-full flex flex-col justify-between overflow-hidden font-sans ${
        isLight ? 'bg-white text-zinc-900' : 'bg-black text-white'
      }`}
    >
      {/* Top Bar */}
      <header className="px-4 sm:px-6 pt-4 flex items-center justify-between shrink-0">
        <Link
          href="/ka-ai"
          className={`h-9 px-3 rounded-full inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors ${
            isLight
              ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
              : 'bg-white/[0.1] hover:bg-white/[0.16] text-zinc-200'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="inline-flex items-center gap-1.5">
            <span className={`rounded px-1 py-0.5 ${isLight ? 'bg-zinc-900' : ''}`}>
              <KaBrandEmblem size="sm" />
            </span>
            <span>KAI AI</span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isLight ? 'Switch to Dark mode' : 'Switch to Light mode'}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isLight
                ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                : 'bg-white/[0.1] hover:bg-white/[0.16] text-zinc-200'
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
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                isLight
                  ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                  : 'bg-white/[0.1] hover:bg-white/[0.16] text-zinc-200'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Center Rotating ChatGPT-style Headline + Solid Dot */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center select-none">
        <div
          key={phraseIdx}
          className="inline-flex items-center justify-center gap-2.5 animate-in fade-in duration-300"
        >
          <h1 className="text-[32px] sm:text-[42px] font-semibold tracking-tight leading-tight">
            {ROTATING_PHRASES[phraseIdx]}
          </h1>
          <span
            aria-hidden="true"
            className={`inline-block w-6 h-6 sm:w-7 sm:h-7 rounded-full shrink-0 ${
              isLight ? 'bg-zinc-950' : 'bg-white'
            }`}
          />
        </div>
      </div>

      {/* Bottom ChatGPT-style Action Sheet */}
      <div className="w-full sm:max-w-[440px] sm:mx-auto sm:pb-6">
        <div
          style={
            isLight
              ? { backgroundColor: '#F4F4F5', borderColor: '#E4E4E7' }
              : { backgroundColor: '#1C1C1E', borderColor: 'rgba(255,255,255,0.08)' }
          }
          className={`rounded-t-[28px] sm:rounded-[28px] border-t sm:border px-5 pt-5 pb-[max(22px,env(safe-area-inset-bottom))] space-y-3 ${
            isLight ? 'bg-[#F4F4F5] border-zinc-200' : 'bg-[#1C1C1E] border-white/[0.08]'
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
                className={`w-full h-[52px] rounded-2xl px-4 text-[15.5px] font-medium inline-flex items-center justify-center gap-3 transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-60 ${
                  isLight
                    ? 'bg-zinc-950 hover:bg-zinc-800 text-white'
                    : 'bg-white hover:bg-zinc-100 text-zinc-950'
                }`}
              >
                {googleLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <GoogleLogo className="w-5 h-5" />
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
                className={`w-full h-[52px] rounded-2xl px-4 text-[15.5px] font-medium inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-900'
                    : 'bg-[#2C2C2E] hover:bg-[#3A3A3C] text-white'
                }`}
              >
                Log in or sign up
              </button>

              <p className={`text-center text-[11.5px] pt-1 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Free everyday AI in Hindi, Hinglish &amp; English • Sign in to continue
              </p>
            </div>
          ) : (
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <div className="flex items-center justify-between pb-1">
                <h2 className="text-[16px] font-semibold">
                  {authMode === 'login' ? 'Log in to KAI AI' : 'Create your KAI AI account'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode((m) => (m === 'login' ? 'signup' : 'login'));
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`text-xs font-medium underline underline-offset-2 cursor-pointer ${
                    isLight ? 'text-zinc-600 hover:text-zinc-950' : 'text-zinc-300 hover:text-white'
                  }`}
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
                      ? 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400'
                      : 'bg-[#2C2C2E] border-white/10 text-white placeholder:text-zinc-400 focus:border-white/30'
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
                    ? 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400'
                    : 'bg-[#2C2C2E] border-white/10 text-white placeholder:text-zinc-400 focus:border-white/30'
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
                      ? 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400'
                      : 'bg-[#2C2C2E] border-white/10 text-white placeholder:text-zinc-400 focus:border-white/30'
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
                className={`w-full h-11 rounded-xl text-[14.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                  isLight
                    ? 'bg-zinc-950 hover:bg-zinc-800 text-white'
                    : 'bg-white hover:bg-zinc-100 text-zinc-950'
                }`}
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
                    ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-800'
                    : 'bg-[#2C2C2E] hover:bg-[#3A3A3C] border-white/10 text-white'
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
