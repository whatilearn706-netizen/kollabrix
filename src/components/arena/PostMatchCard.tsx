'use client';

import React from 'react';
import { ArrowLeft, Play, Swords, Trophy } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { formatClock, KA_SIGNATURE_AVATAR } from './arenaTypes';
import { useArenaEngine } from './useArenaEngine';

interface PostMatchCardProps {
  engine: ReturnType<typeof useArenaEngine>;
}

function getAvatarImageUrl(_avatarId?: string, customUrl?: string): string {
  if (customUrl && customUrl.trim()) return customUrl.trim();
  return KA_SIGNATURE_AVATAR;
}

/**
 * Minimal, clean KΛ ARENA Post-Match Result Screen matching Kollabrix's dark Battle Arena theme.
 */
export function PostMatchCard({ engine }: PostMatchCardProps) {
  const didWin = engine.winnerSide === 'you';
  const isDraw = engine.winnerSide === 'draw' || engine.winnerSide === null;
  const solveSecs = Math.max(1, engine.timeLimit - engine.timeLeft);
  const solveFormatted = formatClock(solveSecs);
  const eloDelta = engine.stats.elo - engine.eloBefore;
  const myAvatarUrl = getAvatarImageUrl(engine.selectedAvatarId, engine.customAvatarUrl);

  return (
    <div className="relative z-10 min-h-screen w-full bg-[#060A13] text-slate-100 flex flex-col justify-between px-5 sm:px-10 py-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => engine.setStage('lobby')}
          className="cursor-pointer"
        >
          <BrandLogo size="sm" wordmarkColor="light" />
        </button>

        <button
          type="button"
          onClick={() => engine.setStage('lobby')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0D1424] hover:bg-[#141E34] border border-white/15 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span>Back to Arena</span>
        </button>
      </div>

      {/* Minimal Centered Result Card */}
      <main className="w-full max-w-xl mx-auto my-auto">
        <div className="rounded-3xl bg-[#0A0F1C] border border-white/12 p-7 sm:p-8 shadow-[0_28px_80px_rgba(0,0,0,0.75)] space-y-6">
          {/* Result Header */}
          <div className="text-center space-y-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border text-[11px] font-extrabold uppercase tracking-wider ${
                didWin
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : isDraw
                    ? 'bg-slate-500/15 border-slate-400/35 text-slate-300'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>{didWin ? 'Match Won' : isDraw ? 'Match Draw' : 'Match Complete'}</span>
            </span>

            <h1
              className={`text-3xl sm:text-4xl font-black tracking-tight ${
                didWin ? 'text-white' : isDraw ? 'text-slate-100' : 'text-white'
              }`}
              style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
            >
              {didWin ? 'VICTORY' : isDraw ? 'DRAW' : 'DEFEAT'}
            </h1>

            <p className="text-xs font-medium text-slate-400">
              {engine.activeQuestion.title} · {solveFormatted}
            </p>
          </div>

          {/* Minimal 2-Column YOU vs RIVAL Summary */}
          <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="hidden sm:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#060A13] border border-white/20 items-center justify-center text-[10px] font-black text-slate-300 z-10">
              VS
            </div>

            {/* You */}
            <div
              className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 ${
                didWin
                  ? 'bg-[#0E182D] border-[#38BDF8]/55 shadow-[0_0_24px_rgba(56,189,248,0.16)]'
                  : 'bg-[#0D1322] border-white/10'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={myAvatarUrl}
                  alt={engine.playerName}
                  className="w-10 h-10 rounded-full object-cover border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">
                    {engine.playerName}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">You</div>
                </div>
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <div className="text-2xl font-black font-mono text-white">
                    {engine.userTestsPassed}/{engine.totalTests}
                  </div>
                  <div className="text-[11px] text-slate-400">Tests Passed</div>
                </div>

                {engine.isRankedMatch ? (
                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold border ${
                      eloDelta >= 0
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                    }`}
                  >
                    {eloDelta >= 0 ? `+${eloDelta}` : eloDelta} ELO
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 font-mono text-[11px] font-bold text-slate-300">
                    Practice
                  </span>
                )}
              </div>
            </div>

            {/* Rival */}
            <div
              className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 ${
                !didWin && !isDraw
                  ? 'bg-[#0E182D] border-white/25'
                  : 'bg-[#0D1322] border-white/10'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#161F33] border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                  <img
                    src={KA_SIGNATURE_AVATAR}
                    alt={engine.rivalProfile.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">
                    {engine.rivalProfile.name}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400 truncate">
                    {engine.rivalProfile.elo} ELO
                  </div>
                </div>
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <div className="text-2xl font-black font-mono text-white">
                    {engine.rivalTestsPassed}/{engine.totalTests}
                  </div>
                  <div className="text-[11px] text-slate-400">Tests Passed</div>
                </div>

                <span className="text-xs font-mono font-semibold text-slate-400">
                  {engine.rivalWpm || engine.rivalProfile.baseWpm} WPM
                </span>
              </div>
            </div>
          </div>

          {/* Clean 2-Button Action Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => engine.launchInstantMatch(engine.isGhostDuel)}
              style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_26px_rgba(59,130,246,0.45)] transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play Next Duel</span>
            </button>

            <button
              type="button"
              onClick={() => engine.setStage('lobby')}
              style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              className="w-full py-3.5 rounded-xl bg-[#131B2E] hover:bg-[#1A2540] border border-white/15 text-slate-200 hover:text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Swords className="w-4 h-4 text-[#38BDF8]" />
              <span>Back to Arena</span>
            </button>
          </div>
        </div>
      </main>

      <div className="h-4" />
    </div>
  );
}
