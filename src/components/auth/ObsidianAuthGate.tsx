'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { BrandLogo } from '@/components/ui/BrandLogo';

export interface ObsidianAuthGateProps {
  initialMode?: 'login' | 'signup';
  mode?: 'login' | 'signup';
  onModeChange?: (mode: 'login' | 'signup') => void;
  onClose?: () => void;
  redirectUrl?: string;
}

function GoogleIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

function GitHubIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

/**
 * 3D Obsidian Prism Core with orbital radar rings & emerald constellation nodes.
 */
function PrismConstellationVisual() {
  return (
    <div className="relative w-full h-[215px] sm:h-[245px] flex items-center justify-center my-3 select-none">
      {/* Subtle radial glow behind prism */}
      <div
        aria-hidden="true"
        className="absolute w-52 h-52 rounded-full blur-3xl opacity-45 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(16,185,129,0.22) 0%, rgba(148,163,184,0.12) 45%, transparent 75%)',
        }}
      />

      {/* Concentric radar rings + emerald constellation hairlines + central 3D prism */}
      <svg
        viewBox="0 0 360 240"
        className="w-full h-full max-w-[340px]"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="prismLeft" x1="180" y1="54" x2="128" y2="152" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#1E293B" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#090D16" />
          </linearGradient>
          <linearGradient id="prismRight" x1="180" y1="54" x2="232" y2="152" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.35" />
            <stop offset="60%" stopColor="#0F172A" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#05070B" />
          </linearGradient>
          <linearGradient id="prismBase" x1="126" y1="148" x2="234" y2="148" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="50%" stopColor="#334155" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#0B0F17" />
          </linearGradient>
        </defs>

        {/* Orbital radar rings */}
        <ellipse cx="180" cy="126" rx="146" ry="52" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <ellipse cx="180" cy="126" rx="112" ry="38" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <ellipse cx="180" cy="126" rx="76" ry="25" stroke="rgba(16,185,129,0.16)" strokeWidth="1" />

        {/* Emerald constellation rays */}
        <line x1="180" y1="56" x2="180" y2="28" stroke="rgba(52,211,153,0.55)" strokeWidth="1.2" />
        <line x1="138" y1="138" x2="82" y2="174" stroke="rgba(52,211,153,0.45)" strokeWidth="1.2" />
        <line x1="222" y1="138" x2="278" y2="174" stroke="rgba(52,211,153,0.45)" strokeWidth="1.2" />

        {/* 3D Faceted Obsidian Prism */}
        <polygon points="180,54 126,144 180,164" fill="url(#prismLeft)" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <polygon points="180,54 234,144 180,164" fill="url(#prismRight)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
        <polygon points="126,144 180,164 234,144 180,130" fill="url(#prismBase)" opacity="0.7" />
        {/* Specular center ridge */}
        <line x1="180" y1="54" x2="180" y2="164" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" />
      </svg>

      {/* Node 1: Top */}
      <div className="absolute top-1 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0E131C]/95 border border-white/[0.12] shadow-[0_8px_24px_rgba(0,0,0,0.7)] text-[10px] font-mono tracking-wider text-zinc-200 whitespace-nowrap">
        <span>YOU · BUILDER</span>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
      </div>

      {/* Node 2: Bottom Left */}
      <div className="absolute bottom-3 left-2 sm:left-5 inline-flex items-center px-3 py-1.5 rounded-full bg-[#0E131C]/95 border border-white/[0.1] shadow-[0_8px_24px_rgba(0,0,0,0.7)] text-[10px] font-mono tracking-wider text-zinc-300 whitespace-nowrap">
        AI / ML SEAT
      </div>

      {/* Node 3: Bottom Right */}
      <div className="absolute bottom-3 right-2 sm:right-5 inline-flex items-center px-3 py-1.5 rounded-full bg-[#0E131C]/95 border border-white/[0.1] shadow-[0_8px_24px_rgba(0,0,0,0.7)] text-[10px] font-mono tracking-wider text-zinc-300 whitespace-nowrap">
        SHIPPED 48H
      </div>
    </div>
  );
}

/**
 * V3 Squad Constellation Split Auth Gate shared by AuthModal, /login, and /signup.
 */
export function ObsidianAuthGate({
  initialMode = 'signup',
  mode: controlledMode,
  onModeChange,
  onClose,
  redirectUrl = '/explore',
}: ObsidianAuthGateProps) {
  const [internalMode, setInternalMode] = useState<'login' | 'signup'>(initialMode);
  const activeMode = controlledMode ?? internalMode;

  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isGitHubLoading, setIsGitHubLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlError = params.get('error_description') || params.get('error');
      if (urlError) {
        const decoded = decodeURIComponent(urlError.replace(/\+/g, ' '));
        if (decoded.includes('Unable to exchange external code')) {
          setError(
            'OAuth Setup Notice: External code exchange failed. Please verify provider settings and callback URI in your Supabase dashboard.'
          );
        } else {
          setError(decoded);
        }
      }
    }
  }, []);

  const switchMode = (next: 'login' | 'signup') => {
    setError(null);
    setInfoMessage(null);
    if (onModeChange) {
      onModeChange(next);
    } else {
      setInternalMode(next);
    }
  };

  const handleGoogleOAuth = async () => {
    setError(null);
    setInfoMessage(null);

    if (!isSupabaseConfigured()) {
      setError('Supabase credentials are not configured yet.');
      return;
    }

    const canonicalOrigin =
      typeof window !== 'undefined' ? window.location.origin : 'https://kollabrix.in';

    try {
      setIsGoogleLoading(true);
      const { error: googleError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${canonicalOrigin}/auth/callback?next=${encodeURIComponent(redirectUrl)}`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (googleError) {
        if (
          googleError.message.includes('provider is not enabled') ||
          googleError.message.includes('Unsupported provider')
        ) {
          setError(
            'Google provider is not enabled in your Supabase project. Enable it in Authentication -> Providers -> Google.'
          );
        } else {
          setError(googleError.message);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in could not be initiated.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleGitHubOAuth = async () => {
    setError(null);
    setInfoMessage(null);

    if (!isSupabaseConfigured()) {
      setError('Supabase credentials are not configured yet.');
      return;
    }

    const canonicalOrigin =
      typeof window !== 'undefined' ? window.location.origin : 'https://kollabrix.in';

    try {
      setIsGitHubLoading(true);
      const { data, error: githubError } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo: `${canonicalOrigin}/auth/callback?next=${encodeURIComponent(redirectUrl)}`,
          skipBrowserRedirect: true,
        },
      });

      if (githubError) {
        await handleGoogleOAuth();
        return;
      }

      if (data?.url) {
        const res = await fetch(data.url).catch(() => null);
        if (res && !res.ok) {
          const errJson = await res.json().catch(() => null);
          if (
            errJson?.msg?.includes('provider is not enabled') ||
            errJson?.error_code === 'validation_failed'
          ) {
            await handleGoogleOAuth();
            return;
          }
        }
        window.location.href = data.url;
      }
    } catch {
      await handleGoogleOAuth();
    } finally {
      setIsGitHubLoading(false);
    }
  };

  const isAnyLoading = isGoogleLoading || isGitHubLoading;

  return (
    <div className="relative w-full max-w-[900px] rounded-3xl bg-[#090B10] border border-white/[0.11] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.94)] overflow-hidden text-white select-none">
      {/* Crisp Specular Top Rim */}
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent z-20 pointer-events-none"
      />

      <div className="grid grid-cols-1 md:grid-cols-12">
        {/* Left Half: Squad Constellation & Prism Core */}
        <div className="md:col-span-6 relative p-6 sm:p-8 flex flex-col justify-between bg-[#06080C] border-b md:border-b-0 md:border-r border-white/[0.08] overflow-hidden">
          {/* Diagonal Platinum-Emerald Studio Light Beam */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-12 w-72 h-96 rotate-[28deg] opacity-35 blur-3xl"
            style={{
              background:
                'linear-gradient(180deg, rgba(226,232,240,0.22) 0%, rgba(16,185,129,0.14) 55%, transparent 100%)',
            }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <Link href="/" className="inline-flex items-center">
              <BrandLogo size="sm" wordmarkColor="light" />
            </Link>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="md:hidden p-2 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="hidden md:block relative z-10">
            <PrismConstellationVisual />
          </div>

          <div className="relative z-10 pt-4 md:pt-0 space-y-1.5">
            <h2 className="text-xl sm:text-[26px] font-bold tracking-tight text-white leading-tight">
              Build With The Top 1%.
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              40+ campuses · Live squads &amp; OA drops.
            </p>
          </div>
        </div>

        {/* Right Half: Minimal High-Contrast Auth Dock */}
        <div className="md:col-span-6 relative p-6 sm:p-9 lg:p-10 flex flex-col justify-center bg-[#090B10]">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="hidden md:flex absolute right-5 top-5 z-20 w-8 h-8 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-400 hover:text-white items-center justify-center transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="w-full max-w-[340px] mx-auto space-y-6">
            {/* Segmented Mode Pill */}
            <div className="flex justify-center">
              <div className="inline-flex items-center p-1 rounded-full bg-[#11151E] border border-white/[0.08] w-full">
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`flex-1 py-2 px-4 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    activeMode === 'signup'
                      ? 'bg-[#FAFAFA] text-[#09090B] font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`flex-1 py-2 px-4 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    activeMode === 'login'
                      ? 'bg-[#FAFAFA] text-[#09090B] font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
              </div>
            </div>

            {/* Heading */}
            <div className="text-center space-y-1.5">
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-white">
                {activeMode === 'login' ? 'Welcome back.' : 'Enter Kollabrix.'}
              </h1>
              <p className="text-xs sm:text-sm text-zinc-400">
                Instant one-click access. No passwords.
              </p>
            </div>

            {/* Alerts */}
            {error && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {infoMessage && (
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-start gap-2.5 text-xs text-emerald-300 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{infoMessage}</span>
              </div>
            )}

            {/* OAuth Actions */}
            <div className="space-y-3.5">
              <button
                type="button"
                onClick={handleGoogleOAuth}
                disabled={isAnyLoading}
                className="w-full flex items-center justify-center gap-3 py-3.5 px-5 rounded-full bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] font-semibold text-xs sm:text-sm shadow-[0_0_28px_rgba(255,255,255,0.16)] transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
              >
                <GoogleIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>
                  {isGoogleLoading ? 'Connecting to Google...' : 'Continue with Google'}
                </span>
              </button>

              <div className="relative flex items-center justify-center py-0.5">
                <div className="w-full border-t border-white/[0.08]" />
                <span className="absolute bg-[#090B10] px-3 text-[10px] font-mono uppercase text-zinc-500 tracking-widest">
                  OR
                </span>
              </div>

              <button
                type="button"
                onClick={handleGitHubOAuth}
                disabled={isAnyLoading}
                className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-full bg-[#10141D] hover:bg-[#171C28] border border-white/[0.12] hover:border-white/[0.22] text-white font-semibold text-xs sm:text-sm transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
              >
                <GitHubIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-white" />
                <span>
                  {isGitHubLoading ? 'Connecting to GitHub...' : 'Continue with GitHub'}
                </span>
                <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 text-[9px] font-mono tracking-wider uppercase">
                  SYNC REPOS
                </span>
              </button>
            </div>

            {/* Faculty & Legal Footer */}
            <div className="pt-2 text-center space-y-2">
              <div className="text-xs text-zinc-400">
                Faculty or Mentor?{' '}
                <Link
                  href="/teacher/dashboard"
                  onClick={onClose}
                  className="text-zinc-200 hover:text-white font-medium transition-colors"
                >
                  Verify campus access →
                </Link>
              </div>
              <div className="text-[11px] text-zinc-500">
                <Link href="/terms" onClick={onClose} className="hover:text-zinc-300 transition-colors">
                  Terms
                </Link>{' '}
                &amp;{' '}
                <Link href="/privacy" onClick={onClose} className="hover:text-zinc-300 transition-colors">
                  Privacy Policy
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
