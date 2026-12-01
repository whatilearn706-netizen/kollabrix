'use client';

import React from 'react';
import { Bug, Clock, Play, Shield, Swords, Zap } from 'lucide-react';
import type { CombatModeId } from './arenaTypes';

interface ModeVisualMiniBoardProps {
  modeId: CombatModeId;
  langLabel: string;
  selectedMins: number;
}

/**
 * Full-bleed, high-contrast visual coding mini-boards for the 3 primary Arena modes.
 * Expresses "Live Coding Battle" in 0.5 seconds, matching the visual punch of Chess.com's boards.
 */
export function ModeVisualMiniBoard({
  modeId,
  langLabel,
  selectedMins,
}: ModeVisualMiniBoardProps) {
  const ext =
    langLabel === 'CPP'
      ? 'cpp'
      : langLabel === 'JAVA'
        ? 'java'
        : langLabel === 'WEB'
          ? 'js'
          : 'py';

  if (modeId === 'bug_hunt') {
    return (
      <div className="relative flex-1 min-h-[215px] w-full rounded-xl bg-gradient-to-br from-[#2B1228] via-[#1A1229] to-[#0E0B1A] border border-rose-400/35 border-t-rose-300/50 p-3 flex flex-col justify-between overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
        {/* Subtle cyber grid + radial glow */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(244,63,94,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(168,85,247,0.16) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <div className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-rose-500/25 blur-2xl" />

        {/* Top Tactical Spell Pills */}
        <div className="relative flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/25 border border-rose-400/50 font-mono text-[9.5px] font-extrabold text-rose-200 whitespace-nowrap shadow-[0_0_14px_rgba(244,63,94,0.3)]">
            <Zap className="w-3 h-3 text-rose-300 fill-rose-300 shrink-0" />
            EMP PULSE
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/25 border border-violet-400/50 font-mono text-[9.5px] font-extrabold text-violet-200 whitespace-nowrap">
            <Shield className="w-3 h-3 text-violet-300 shrink-0" />
            FIREWALL
          </span>
        </div>

        {/* Bright Syntax-Highlighted Sabotage Snippet */}
        <div className="relative rounded-lg bg-[#0B0814]/85 border border-white/10 p-2.5 font-mono text-[11px] leading-[1.6] shadow-inner">
          <div className="text-slate-400 text-[10px] mb-1 flex items-center justify-between">
            <span>sabotage.{ext}</span>
            <span className="text-rose-300 font-bold">{langLabel} · {selectedMins}m</span>
          </div>
          <div className="whitespace-nowrap">
            <span className="text-violet-400 font-bold">if</span>{' '}
            <span className="text-slate-200">(passed &gt;= </span>
            <span className="text-amber-300 font-bold">2</span>
            <span className="text-slate-200">) {'{'}</span>
          </div>
          <div className="my-0.5 -mx-2.5 px-2.5 py-0.5 bg-rose-500/20 border-l-2 border-rose-400 flex items-center justify-between whitespace-nowrap">
            <span>
              <span className="text-pink-400 font-bold">castEMP</span>
              <span className="text-cyan-300">(rivalIDE)</span>
              <span className="text-slate-300">;</span>
            </span>
            <span className="w-1.5 h-3.5 bg-rose-400 animate-pulse inline-block rounded-[1px]" />
          </div>
          <div className="whitespace-nowrap">
            <span className="text-emerald-300">armShield</span>
            <span className="text-amber-200">(8000)</span>
            <span className="text-slate-300">; {'}'}</span>
          </div>
        </div>

        {/* Bottom Tactical Charge Strip */}
        <div className="relative rounded-lg bg-[#110A1C]/95 border border-rose-400/30 px-2.5 py-2 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono font-extrabold whitespace-nowrap">
            <span className="text-rose-200 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
              SPELL CHARGE
            </span>
            <span className="text-violet-200">85% READY</span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-[85%] rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-400 shadow-[0_0_12px_rgba(244,63,94,0.65)]" />
          </div>
        </div>
      </div>
    );
  }

  if (modeId === 'web_clash') {
    return (
      <div className="relative flex-1 min-h-[215px] w-full rounded-xl bg-gradient-to-br from-[#2D1E0B] via-[#1D160E] to-[#100D09] border border-amber-400/35 border-t-amber-300/50 p-3 flex flex-col justify-between overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
        {/* Subtle solar grid + radial glow */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(251,191,36,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(245,158,11,0.14) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-32 h-24 rounded-full bg-amber-400/25 blur-2xl" />

        {/* Top Overdrive & ELO Tokens */}
        <div className="relative flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/25 border border-amber-400/55 font-mono text-[9.5px] font-extrabold text-amber-200 whitespace-nowrap shadow-[0_0_14px_rgba(251,191,36,0.28)]">
            <Swords className="w-3 h-3 text-amber-300 shrink-0" />
            OVERDRIVE
          </span>
          <span className="px-2 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/50 font-mono text-[9.5px] font-extrabold text-emerald-200 whitespace-nowrap">
            +24 ELO
          </span>
        </div>

        {/* Bright Syntax-Highlighted Clash Snippet */}
        <div className="relative rounded-lg bg-[#120D07]/85 border border-white/10 p-2.5 font-mono text-[11px] leading-[1.6] shadow-inner">
          <div className="text-slate-400 text-[10px] mb-1 flex items-center justify-between">
            <span>clash.{ext}</span>
            <span className="text-amber-300 font-bold">{langLabel} · {selectedMins}m</span>
          </div>
          <div className="whitespace-nowrap">
            <span className="text-sky-400">core</span>
            <span className="text-slate-300">.</span>
            <span className="text-amber-300 font-bold">charge</span>{' '}
            <span className="text-pink-400">+=</span>{' '}
            <span className="text-emerald-300 font-bold">25</span>
            <span className="text-slate-300">;</span>
          </div>
          <div className="my-0.5 -mx-2.5 px-2.5 py-0.5 bg-amber-500/15 border-l-2 border-amber-400 flex items-center justify-between whitespace-nowrap">
            <span>
              <span className="text-violet-300 font-bold">pushBeam</span>
              <span className="text-amber-200">(core.max)</span>
              <span className="text-slate-300">;</span>
            </span>
            <span className="w-1.5 h-3.5 bg-amber-300 animate-pulse inline-block rounded-[1px]" />
          </div>
          <div className="whitespace-nowrap">
            <span className="text-emerald-300 font-bold">shatterCore</span>
            <span className="text-slate-300">();</span>
          </div>
        </div>

        {/* Bottom Tug-of-War Energy Beam */}
        <div className="relative rounded-lg bg-[#140F08]/95 border border-amber-400/35 px-2.5 py-2 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono font-extrabold whitespace-nowrap">
            <span className="text-amber-300">YOU 68%</span>
            <span className="text-yellow-200 animate-pulse">⚡ CLASH</span>
            <span className="text-cyan-300">32% RIVAL</span>
          </div>
          <div className="relative h-2.5 w-full rounded-full bg-cyan-500/30 overflow-hidden flex items-center">
            <div className="h-full w-[68%] bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.8)]" />
            <div className="w-2 h-3.5 -ml-1 rounded-full bg-white shadow-[0_0_10px_#fff]" />
          </div>
        </div>
      </div>
    );
  }

  // Default: Card 1 — 1V1 CODE DUEL (Electric Cyan + Emerald VS Mini-Board)
  return (
    <div className="relative flex-1 min-h-[215px] w-full rounded-xl bg-gradient-to-br from-[#0F263A] via-[#101D30] to-[#0A1220] border border-cyan-400/35 border-t-cyan-300/55 p-3 flex flex-col justify-between overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
      {/* Subtle coding grid + cyan/emerald glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56,189,248,0.15) 1px, transparent 1px), linear-gradient(to bottom, rgba(52,211,153,0.15) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      />
      <div className="pointer-events-none absolute -top-10 -left-8 w-28 h-28 rounded-full bg-cyan-400/25 blur-2xl" />

      {/* Top Mini-IDE Window Bar */}
      <div className="relative flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#08101D]/80 border border-white/10 whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-rose-400" />
          <span className="w-2 h-2 rounded-full bg-amber-300" />
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="ml-0.5 font-mono text-[9.5px] font-bold text-cyan-200">duel.{ext}</span>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 font-mono text-[9.5px] font-extrabold text-emerald-200 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          1v1 LIVE
        </span>
      </div>

      {/* Bright Syntax-Highlighted Code */}
      <div className="relative rounded-lg bg-[#08101C]/85 border border-cyan-300/15 p-2.5 font-mono text-[11px] leading-[1.6] shadow-inner">
        <div className="text-slate-400 text-[10px] mb-1 flex items-center justify-between">
          <span>O(n) Lookup</span>
          <span className="text-cyan-300 font-bold">{langLabel} · {selectedMins}m</span>
        </div>
        <div className="whitespace-nowrap">
          <span className="text-[#38BDF8] font-bold">def</span>{' '}
          <span className="text-[#F472B6] font-bold">two_sum</span>
          <span className="text-amber-200">(nums, k)</span>
          <span className="text-slate-300">:</span>
        </div>
        <div className="whitespace-nowrap">
          <span className="text-[#38BDF8]">  for</span>{' '}
          <span className="text-slate-100">i, x</span>{' '}
          <span className="text-[#38BDF8]">in</span>{' '}
          <span className="text-cyan-200">pairs:</span>
        </div>
        <div className="mt-0.5 -mx-2.5 px-2.5 py-0.5 bg-emerald-500/15 border-l-2 border-emerald-400 flex items-center justify-between whitespace-nowrap">
          <span>
            <span className="text-[#38BDF8] font-bold">return</span>{' '}
            <span className="text-[#34D399] font-bold">[seen[k-x], i]</span>
          </span>
          <span className="w-1.5 h-3.5 bg-emerald-400 animate-pulse inline-block rounded-[1px]" />
        </div>
      </div>

      {/* Split VS Progress Bars (YOU 3/3 ✓ vs RIVAL 2/3) */}
      <div className="relative rounded-lg bg-[#08111E]/95 border border-cyan-400/30 px-2.5 py-2 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono font-extrabold whitespace-nowrap">
          <span className="text-emerald-300">YOU 3/3 ✓</span>
          <span className="px-1.5 py-0.2 rounded bg-white/10 text-[9px] text-white">VS</span>
          <span className="text-cyan-300">RIVAL 2/3</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 shadow-[0_0_10px_rgba(52,211,153,0.75)]" />
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-cyan-400 to-sky-500" />
          </div>
        </div>
      </div>
    </div>
  );
}

interface ArenaDailyPuzzleCardProps {
  title: string;
  difficulty: string;
  selectedMins: number;
  onSolveDaily: () => void;
}

/**
 * Playable-looking Daily Code Puzzle card (bottom-right of ArenaLobby),
 * showing bright syntax-highlighted code with 1 glowing red bug line.
 */
export function ArenaDailyPuzzleCard({
  difficulty,
  selectedMins,
  onSolveDaily,
}: ArenaDailyPuzzleCardProps) {
  return (
    <div className="lg:col-span-4 rounded-2xl bg-[#111827] border border-white/15 border-t-white/25 p-4 flex flex-col justify-between gap-3 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
      <div className="flex items-center justify-between">
        <h2
          className="text-base font-extrabold text-white flex items-center gap-2"
          style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
        >
          <Bug className="w-4 h-4 text-rose-400" />
          <span>Daily Code Puzzle</span>
        </h2>
        <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-[11px] font-extrabold text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.25)]">
          +25 XP
        </span>
      </div>

      {/* Mini Syntax-Highlighted Code Board with 1 Glowing Red Bug Line */}
      <div
        onClick={onSolveDaily}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onSolveDaily();
        }}
        className="group rounded-xl bg-[#0B111E] hover:bg-[#0E1627] border border-white/15 hover:border-rose-400/50 overflow-hidden transition-all cursor-pointer shadow-inner"
      >
        <div className="px-3 py-1.5 bg-[#141D2E] border-b border-white/10 flex items-center justify-between text-[10px] font-mono">
          <span className="text-cyan-200 font-bold">daily_bugfix.py</span>
          <span className="text-rose-300 font-extrabold inline-flex items-center gap-1 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping" />
            1 BUG LINE
          </span>
        </div>

        <div className="p-2.5 font-mono text-[11px] leading-[1.55] space-y-0.5">
          <div className="flex gap-2.5 whitespace-nowrap">
            <span className="text-slate-600 select-none">1</span>
            <span>
              <span className="text-[#38BDF8] font-bold">def</span>{' '}
              <span className="text-[#F472B6] font-bold">daily_patch</span>
              <span className="text-amber-200">(arr, n)</span>
              <span className="text-slate-300">:</span>
            </span>
          </div>
          <div className="flex gap-2.5 whitespace-nowrap">
            <span className="text-slate-600 select-none">2</span>
            <span>
              <span className="text-slate-300">  total = </span>
              <span className="text-emerald-300 font-bold">0</span>
            </span>
          </div>
          {/* Glowing Red Bug Line */}
          <div className="flex items-center justify-between gap-2 -mx-2.5 px-2.5 py-0.5 bg-rose-500/20 border-l-2 border-rose-400 whitespace-nowrap">
            <div className="flex gap-2.5">
              <span className="text-rose-300 font-bold select-none">3</span>
              <span>
                <span className="text-[#38BDF8]">  for</span>{' '}
                <span className="text-rose-200 underline decoration-wavy decoration-rose-400">
                  i in range(n + 1)
                </span>
                <span className="text-slate-300">:</span>
              </span>
            </div>
            <span className="px-1.5 py-0.2 rounded bg-rose-500/35 text-[9px] font-extrabold text-rose-200 shrink-0">
              FIX
            </span>
          </div>
          <div className="flex gap-2.5 whitespace-nowrap">
            <span className="text-slate-600 select-none">4</span>
            <span>
              <span className="text-[#38BDF8] font-bold">  return</span>{' '}
              <span className="text-[#34D399]">total</span>
            </span>
          </div>
        </div>

        <div className="px-3 py-1.5 bg-[#0E1524] border-t border-white/10 flex items-center justify-between text-[11px] font-medium text-slate-400">
          <span className="capitalize text-amber-300 font-semibold">{difficulty} · Off-by-One</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-cyan-300" /> {selectedMins}m
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onSolveDaily}
        style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
        className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#23304A] to-[#1A2438] hover:from-emerald-500 hover:to-emerald-600 text-white hover:text-slate-950 border border-white/15 border-t-white/25 text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_4px_0_#0B101B] active:translate-y-[2px]"
      >
        <Play className="w-3.5 h-3.5 fill-current" />
        <span>Solve Daily (+25 XP)</span>
      </button>
    </div>
  );
}
