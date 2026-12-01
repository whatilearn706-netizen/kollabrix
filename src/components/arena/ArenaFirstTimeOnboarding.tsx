'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Crown,
  Loader2,
  Terminal,
  User,
  XCircle,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { sanitizeCallsign } from './arenaTypes';

type ArenaDifficulty = 'easy' | 'medium' | 'hard';

interface ArenaFirstTimeOnboardingProps {
  initialUsername: string;
  userId?: string;
  selectedAvatarId: string;
  customAvatarUrl?: string;
  onSaveIdentity: (
    callsign: string,
    avatarId: string,
    customUrl?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onSelectDifficulty: (diff: ArenaDifficulty) => void;
  onComplete: () => void;
  onExitHome: () => void;
}

const EXPERIENCE_LEVELS: Array<{
  id: string;
  label: string;
  difficulty: ArenaDifficulty;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'beginner',
    label: "I'm new to coding",
    difficulty: 'easy',
    icon: Terminal,
  },
  {
    id: 'basics',
    label: 'I know syntax and basics',
    difficulty: 'easy',
    icon: Code2,
  },
  {
    id: 'intermediate',
    label: 'I solve DSA & LeetCode problems',
    difficulty: 'medium',
    icon: Zap,
  },
  {
    id: 'advanced',
    label: "I'm a competitive programmer",
    difficulty: 'hard',
    icon: Crown,
  },
];

/**
 * 3-Step First-Time KΛ ARENA Onboarding Flow:
 * Step 1: Full-screen Coding Duel Welcome Hero + Get Started (no left sidebar)
 * Step 2: Choose a Username (no email badge)
 * Step 3: What Is Your Coding Experience? -> Opens Arena Lobby
 */
export function ArenaFirstTimeOnboarding({
  initialUsername,
  userId,
  selectedAvatarId,
  customAvatarUrl,
  onSaveIdentity,
  onSelectDifficulty,
  onComplete,
  onExitHome,
}: ArenaFirstTimeOnboardingProps) {
  const [step, setStep] = useState<'welcome' | 'username' | 'experience'>('welcome');
  const [username, setUsername] = useState(() =>
    initialUsername && !initialUsername.startsWith('G-') ? initialUsername : ''
  );
  const [availability, setAvailability] = useState<'idle' | 'checking' | 'available' | 'taken'>(
    'idle'
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedExpId, setSelectedExpId] = useState<string>('intermediate');
  const [saving, setSaving] = useState(false);

  // Sync prefilled username for logged-in users if initially empty
  useEffect(() => {
    if (!username && initialUsername && !initialUsername.startsWith('G-')) {
      setUsername(initialUsername);
    }
  }, [initialUsername]);

  // Live username availability check on Step 2 (for both logged-in users and guests)
  useEffect(() => {
    if (step !== 'username') return;
    const trimmed = username.trim();
    if (trimmed.length < 3) {
      setAvailability('idle');
      setErrorMsg(trimmed.length > 0 ? 'Username must be at least 3 characters' : '');
      return;
    }

    const clean = sanitizeCallsign(trimmed);
    setErrorMsg('');
    setAvailability('checking');
    const qs = new URLSearchParams({ callsign: clean });
    if (userId) qs.set('userId', userId);

    const timer = setTimeout(() => {
      fetch(`/api/arena/identity?${qs.toString()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.available === false) {
            setAvailability('taken');
            setErrorMsg(d?.error || 'That username is already claimed');
          } else {
            setAvailability('available');
            setErrorMsg('');
          }
        })
        .catch(() => {
          setAvailability('idle');
        });
    }, 260);

    return () => clearTimeout(timer);
  }, [username, step, userId]);

  const handleUsernameContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (trimmed.length < 3) {
      setErrorMsg('Please enter at least 3 characters');
      return;
    }
    if (availability === 'taken' || availability === 'checking') {
      setErrorMsg(availability === 'taken' ? 'Please choose an available username' : 'Checking username...');
      return;
    }

    setSaving(true);
    const clean = sanitizeCallsign(trimmed);
    try {
      const qs = new URLSearchParams({ callsign: clean });
      if (userId) qs.set('userId', userId);
      const checkRes = await fetch(`/api/arena/identity?${qs.toString()}`, { cache: 'no-store' });
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        if (checkData?.available === false) {
          setSaving(false);
          setAvailability('taken');
          setErrorMsg(checkData?.error || 'That username is already claimed');
          return;
        }
      }
    } catch {}

    const res = await onSaveIdentity(clean, selectedAvatarId, customAvatarUrl);
    setSaving(false);

    if (!res.ok) {
      setAvailability('taken');
      setErrorMsg(res.error || 'Could not save username');
      return;
    }
    setStep('experience');
  };

  const handleFinishOnboarding = () => {
    const chosen =
      EXPERIENCE_LEVELS.find((item) => item.id === selectedExpId) || EXPERIENCE_LEVELS[2];
    onSelectDifficulty(chosen.difficulty);
    onComplete();
  };

  if (step === 'welcome') {
    return (
      <div className="min-h-screen w-full bg-[#060A13] text-slate-100 flex flex-col justify-between px-5 sm:px-10 py-6 overflow-x-hidden">
        {/* Top Brand Only (No Sidebar, No Sign Up / Log In Rail) */}
        <div>
          <button
            type="button"
            onClick={onExitHome}
            title="Return to Kollabrix Home"
            className="cursor-pointer"
          >
            <BrandLogo size="sm" wordmarkColor="light" />
          </button>
        </div>

        {/* Center Hero: Coding Battle Board on Left + Get Started CTA on Right */}
        <main className="max-w-5xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: High-Contrast Visual Coding Battle Board */}
          <div className="lg:col-span-7">
            <div className="relative rounded-2xl bg-gradient-to-br from-[#0D1B35] via-[#0A1326] to-[#070C18] border border-blue-400/35 p-5 sm:p-6 shadow-[0_28px_80px_rgba(0,0,0,0.75),0_0_60px_rgba(59,130,246,0.18)] overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(56,189,248,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.16) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />

              {/* Top IDE Window Header */}
              <div className="relative flex items-center justify-between pb-3.5 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-rose-400" />
                  <span className="w-3 h-3 rounded-full bg-amber-300" />
                  <span className="w-3 h-3 rounded-full bg-emerald-400" />
                  <span className="ml-2 font-mono text-xs font-bold text-cyan-200">
                    live_duel.py
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 font-mono text-[11px] font-bold text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  1v1 LIVE DUEL
                </span>
              </div>

              {/* Code Preview */}
              <div className="relative my-4 rounded-xl bg-[#070B14]/90 border border-white/10 p-4 font-mono text-xs sm:text-[13px] leading-[1.75] space-y-0.5">
                <div className="flex gap-3">
                  <span className="text-slate-600 select-none">1</span>
                  <span>
                    <span className="text-[#38BDF8] font-bold">def</span>{' '}
                    <span className="text-[#F472B6] font-bold">two_sum_duel</span>
                    <span className="text-amber-200">(nums, target)</span>
                    <span className="text-slate-300">:</span>
                  </span>
                </div>
                <div className="flex gap-3">
                  <span className="text-slate-600 select-none">2</span>
                  <span className="text-slate-200">  seen = {'{}'}</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-slate-600 select-none">3</span>
                  <span>
                    <span className="text-[#38BDF8]">  for</span>{' '}
                    <span className="text-slate-100">i, num</span>{' '}
                    <span className="text-[#38BDF8]">in</span>{' '}
                    <span className="text-cyan-200">enumerate(nums):</span>
                  </span>
                </div>
                <div className="flex gap-3">
                  <span className="text-slate-600 select-none">4</span>
                  <span>
                    <span className="text-[#38BDF8]">    if</span>{' '}
                    <span className="text-slate-100">target - num</span>{' '}
                    <span className="text-[#38BDF8]">in</span>{' '}
                    <span className="text-slate-100">seen:</span>
                  </span>
                </div>
                <div className="flex items-center justify-between -mx-4 px-4 py-1 bg-emerald-500/15 border-l-2 border-emerald-400">
                  <div className="flex gap-3">
                    <span className="text-emerald-300 font-bold select-none">5</span>
                    <span>
                      <span className="text-[#38BDF8] font-bold">      return</span>{' '}
                      <span className="text-emerald-300 font-bold">[seen[target - num], i]</span>
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/25 text-[10px] font-bold text-emerald-200">
                    3/3 PASS
                  </span>
                </div>
                <div className="flex gap-3">
                  <span className="text-slate-600 select-none">6</span>
                  <span className="text-slate-200">    seen[num] = i</span>
                </div>
              </div>

              {/* Live VS Progress Footer */}
              <div className="relative rounded-xl bg-[#080F1E] border border-cyan-400/25 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono font-extrabold">
                  <span className="text-emerald-300">YOU · 3/3 TESTS ✓</span>
                  <span className="px-2 py-0.5 rounded bg-blue-500/20 border border-blue-400/35 text-[10px] text-[#38BDF8]">
                    +24 ELO
                  </span>
                  <span className="text-slate-400">RIVAL · 2/3 TESTS</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full w-full rounded-full bg-gradient-to-r from-emerald-400 to-[#38BDF8]" />
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full w-2/3 rounded-full bg-slate-500" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Headline + Subtitle + Get Started Button */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left space-y-6">
            <div className="space-y-3">
              <h1
                className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight text-white leading-[1.12]"
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              >
                Play Coding Duels Online in{' '}
                <span className="text-[#38BDF8]">KΛ ARENA!</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-400 max-w-md leading-relaxed">
                Battle head-to-head in real-time 1v1 Code Duels, Bug Hunts, and Web Clashes.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStep('username')}
              style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              className="w-full max-w-[340px] py-4 rounded-xl bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] text-white text-lg font-extrabold tracking-tight border-t border-white/30 shadow-[0_5px_0_#1D4ED8,0_14px_36px_rgba(59,130,246,0.45)] active:translate-y-[2px] transition-all cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </main>

        <div className="h-4" />
      </div>
    );
  }

  if (step === 'username') {
    const canContinue =
      username.trim().length >= 3 && availability === 'available' && !saving;
    return (
      <div className="min-h-screen w-full bg-[#060A13] text-slate-100 flex flex-col px-5 sm:px-10 py-6">
        {/* Top Row: Back Arrow + Centered Kollabrix Logo (No Email Badge) */}
        <div className="max-w-3xl w-full mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStep('welcome')}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <BrandLogo size="sm" wordmarkColor="light" />
          <div className="w-9" />
        </div>

        {/* Center Form */}
        <form
          onSubmit={handleUsernameContinue}
          className="max-w-[400px] w-full mx-auto my-auto flex flex-col items-center text-center space-y-6"
        >
          <div className="space-y-2">
            <h1
              className="text-3xl font-black text-white tracking-tight"
              style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
            >
              Choose a Username
            </h1>
            <p className="text-sm font-semibold text-slate-400">You can change this later</p>
          </div>

          <div className="w-full space-y-2">
            <div className="relative w-full">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                maxLength={25}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your arena username"
                className="w-full pl-10 pr-10 py-3.5 rounded-xl bg-[#0D1424] border border-white/15 focus:border-[#38BDF8] focus:outline-none text-sm font-semibold text-white placeholder:text-slate-500 transition-colors"
              />
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                {availability === 'checking' && (
                  <Loader2 className="w-4 h-4 text-[#38BDF8] animate-spin" />
                )}
                {availability === 'available' && username.trim().length >= 3 && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                )}
                {availability === 'taken' && <XCircle className="w-4 h-4 text-rose-400" />}
              </div>
            </div>

            {errorMsg && <p className="text-xs font-medium text-rose-400">{errorMsg}</p>}
          </div>

          <p className="text-xs text-slate-500 leading-relaxed max-w-xs">
            By continuing, you agree to Kollabrix Arena&apos;s Fair-Play Rules and Terms of Service.
          </p>

          <button
            type="submit"
            disabled={!canContinue}
            style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
            className="w-full py-3.5 rounded-xl bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] disabled:opacity-45 disabled:cursor-not-allowed text-white text-base font-extrabold border-t border-white/25 shadow-[0_4px_0_#1D4ED8,0_12px_28px_rgba(59,130,246,0.38)] transition-all cursor-pointer"
          >
            {saving ? 'Saving...' : 'Continue'}
          </button>
        </form>

        <div className="h-4" />
      </div>
    );
  }

  // Step 3: Coding Experience Selector (Image 8)
  return (
    <div className="min-h-screen w-full bg-[#060A13] text-slate-100 flex flex-col px-5 sm:px-10 py-6">
      {/* Top Row: Back Arrow + Centered Kollabrix Logo */}
      <div className="max-w-3xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={() => setStep('username')}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <BrandLogo size="sm" wordmarkColor="light" />
        <div className="w-9" />
      </div>

      {/* Center Experience Options */}
      <div className="max-w-[420px] w-full mx-auto my-auto flex flex-col items-center space-y-6">
        <h1
          className="text-2xl sm:text-3xl font-black text-white text-center tracking-tight leading-snug"
          style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
        >
          What Is Your Coding Experience?
        </h1>

        <div className="w-full space-y-2.5">
          {EXPERIENCE_LEVELS.map((exp) => {
            const Icon = exp.icon;
            const active = selectedExpId === exp.id;
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => setSelectedExpId(exp.id)}
                className={`w-full px-4 py-3.5 rounded-xl border flex items-center gap-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-[#111D35] border-[#38BDF8] text-white shadow-[0_0_20px_rgba(56,189,248,0.2)]'
                    : 'bg-[#0D1424] hover:bg-[#121B30] border-white/12 text-slate-200'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${active ? 'text-[#38BDF8]' : 'text-slate-400'}`}
                />
                <span className="text-sm font-bold">{exp.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleFinishOnboarding}
          style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
          className="w-full py-3.5 rounded-xl bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] text-white text-base font-extrabold border-t border-white/25 shadow-[0_4px_0_#1D4ED8,0_12px_28px_rgba(59,130,246,0.38)] transition-all cursor-pointer"
        >
          Continue
        </button>
      </div>

      <div className="h-4" />
    </div>
  );
}
