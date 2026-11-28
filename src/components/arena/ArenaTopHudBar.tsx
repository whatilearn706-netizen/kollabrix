'use client';

import React, { useState } from 'react';
import {
  Bell,
  Flame,
  LogOut,
  Pencil,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import { AVATAR_CLASS_META, ColoredMechBadge } from './ArenaIdentitySetupModal';

type Engine = ReturnType<typeof useArenaEngine>;

interface ArenaTopHudBarProps {
  engine: Engine;
  onOpenIdentity: () => void;
  onOpenJoinModal: () => void;
}

function getRankProgress(elo: number): { targetElo: number; nextTier: string; pct: number } {
  let prev = 800;
  let targetElo = 1050;
  let nextTier = 'SILVER I';
  if (elo >= 2000) {
    prev = 2000;
    targetElo = 2500;
    nextTier = 'APEX LEGEND';
  } else if (elo >= 1800) {
    prev = 1800;
    targetElo = 2000;
    nextTier = 'APEX';
  } else if (elo >= 1500) {
    prev = 1500;
    targetElo = 1800;
    nextTier = 'OBSIDIAN';
  } else if (elo >= 1300) {
    prev = 1300;
    targetElo = 1500;
    nextTier = 'DIAMOND';
  } else if (elo >= 1050) {
    prev = 1050;
    targetElo = 1300;
    nextTier = 'GOLD II';
  }
  const span = Math.max(1, targetElo - prev);
  const pct = Math.min(100, Math.max(8, Math.round(((elo - prev) / span) * 100)));
  return { targetElo, nextTier, pct };
}

/**
 * Exact Flush Edge-Anchored Diagonal Trapezoid Top HUD:
 * - Top-Left (flush top-0 left-0): Slanted "/" trapezoid holding Caller Banner + K-BITS + SHARDS + Rank Tier
 * - Center sky remains completely open above the Neon Portal Ring
 * - Top-Right (flush top-0 right-0): Mirrored "\" trapezoid holding KΛ ARENA emblem + Guest Sign-In + Mute + Inbox + Exit
 */
export function ArenaTopHudBar({
  engine,
  onOpenIdentity,
  onOpenJoinModal,
}: ArenaTopHudBarProps) {
  const [inboxOpen, setInboxOpen] = useState(false);
  const activeMeta = AVATAR_CLASS_META[engine.selectedAvatarId] || AVATAR_CLASS_META.walker;
  const { targetElo, nextTier, pct } = getRankProgress(engine.stats.elo);

  const combatLevel = Math.max(
    1,
    Math.floor(Math.max(0, engine.stats.elo - 800) / 50) + engine.stats.wins * 2 + 1
  );
  const kBits = engine.stats.wins * 120 + Math.max(0, engine.stats.elo - 900);
  const streakShards = engine.stats.winStreak;

  return (
    <header className="relative z-30 w-full flex items-start justify-between pointer-events-none">
      {/* TOP-LEFT FLUSH DIAGONAL TRAPEZOID (0,0) */}
      <div
        style={{
          clipPath: 'polygon(0 0, 100% 0, calc(100% - 26px) 100%, 0 100%)',
        }}
        className="pointer-events-auto relative h-[54px] pr-9 bg-[#07050E]/82 backdrop-blur-2xl border-b border-white/15 flex items-stretch shadow-[0_12px_36px_rgba(0,0,0,0.85)]"
      >
        {/* Crisp top neon hairline accent */}
        <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-fuchsia-500 via-violet-400 to-cyan-400/70" />

        {/* Left Caller Banner Plate inside the Trapezoid */}
        <button
          type="button"
          onClick={onOpenIdentity}
          title={`Rank XP: ${engine.stats.elo} / ${targetElo} ELO → ${nextTier}`}
          className="group relative flex items-center gap-2.5 pl-2.5 pr-4 bg-gradient-to-r from-[#2A103D]/90 via-[#150B24]/88 to-[#0B0714]/85 hover:from-[#381652] border-r border-white/12 transition-all cursor-pointer text-left"
        >
          {/* Square Avatar Portrait */}
          <div className="relative w-10 h-10 bg-[#0A0714] border border-fuchsia-400/50 flex items-center justify-center shrink-0">
            <ColoredMechBadge
              armorHex={activeMeta.armorHex}
              armorDarkHex={activeMeta.armorDarkHex}
              jointHex={activeMeta.jointHex}
              uid={`hud-${engine.selectedAvatarId}`}
              size="sm"
            />
            <span className="absolute -bottom-0.5 -right-0.5 px-1 py-[1px] bg-[#07050E] border border-cyan-400/60 font-mono text-[8px] font-black text-cyan-300 leading-none">
              {combatLevel}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-black text-white truncate max-w-[115px] group-hover:text-cyan-200">
                {engine.playerName}
              </span>
              <Pencil className="w-2.5 h-2.5 text-zinc-400 group-hover:text-cyan-300 shrink-0" />
            </div>
            <p className="text-[9px] font-mono text-zinc-300/85 truncate max-w-[140px]">
              {engine.playerCollege} &bull; <span className="text-cyan-300 font-bold">{engine.stats.elo}</span>
            </p>
          </div>

          {/* Division Crest Emblem */}
          <div className="hidden sm:flex items-center gap-1 ml-1 px-1.5 py-0.5 bg-fuchsia-500/18 border border-fuchsia-400/45 text-[9px] font-mono font-black text-fuchsia-200">
            <Shield className="w-2.5 h-2.5 text-fuchsia-300" />
            <span>{engine.stats.tier}</span>
          </div>

          {/* Bottom XP Progress Bar */}
          <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-fuchsia-500 via-violet-400 to-cyan-400 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </button>

        {/* Inline Currencies inside the SAME Top-Left Trapezoid */}
        <div
          title="K-BITS — Earned from winning duels & bounties"
          className="hidden sm:flex items-center gap-1.5 px-3.5 border-r border-white/10"
        >
          <Zap className="w-4 h-4 text-amber-400 fill-amber-400/35 shrink-0" />
          <span className="font-mono text-xs font-black text-white tabular-nums">
            {kBits.toLocaleString()}
          </span>
        </div>

        <div
          title="STREAK SHARDS — Earned from consecutive wins"
          className="hidden sm:flex items-center gap-1.5 px-3.5"
        >
          <Flame className="w-4 h-4 text-cyan-400 fill-cyan-400/35 shrink-0" />
          <span className="font-mono text-xs font-black text-white tabular-nums">
            {streakShards}
          </span>
        </div>
      </div>

      {/* TOP-RIGHT FLUSH MIRRORED DIAGONAL TRAPEZOID (top-0 right-0) */}
      <div className="relative pointer-events-auto shrink-0">
        <div
          style={{
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 26px 100%)',
          }}
          className="relative h-[54px] pl-9 bg-[#07050E]/82 backdrop-blur-2xl border-b border-white/15 flex items-stretch shadow-[0_12px_36px_rgba(0,0,0,0.85)]"
        >
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-cyan-400/70 via-violet-400 to-fuchsia-500" />

          {/* Arena Brand Mark inline inside Top-Right */}
          <div className="hidden md:flex items-center gap-2 pr-4 border-r border-white/12 select-none">
            <span className="w-1.5 h-1.5 rotate-45 bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)] shrink-0" />
            <div className="leading-none">
              <div className="font-mono text-xs font-black tracking-[0.18em] text-white">
                KΛ <span className="text-cyan-300">ARENA</span>
              </div>
              <div className="font-mono text-[8px] font-bold tracking-[0.2em] text-fuchsia-300/90 mt-0.5">
                PROVING GROUNDS
              </div>
            </div>
          </div>

          {/* Guest Sign-In Button */}
          {engine.isGuest && (
            <div className="hidden sm:flex items-center px-3 border-r border-white/12">
              <button
                type="button"
                onClick={engine.openAuthForArena}
                className="px-3 py-1.5 bg-zinc-100 hover:bg-white text-slate-950 text-[10px] font-mono font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                Sign In
              </button>
            </div>
          )}

          {/* Utility Icon Strip: Sound | Inbox | Icon-Only Exit */}
          <button
            type="button"
            onClick={() => engine.setAudioEnabled(!engine.audioEnabled)}
            aria-label={engine.audioEnabled ? 'Mute Arena Sound' : 'Unmute Arena Sound'}
            title={engine.audioEnabled ? 'Mute Arena Sound' : 'Unmute Arena Sound'}
            className={`w-11 flex items-center justify-center border-r border-white/10 transition-colors cursor-pointer ${
              engine.audioEnabled
                ? 'text-cyan-300 hover:bg-white/[0.06]'
                : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.05]'
            }`}
          >
            {engine.audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setInboxOpen((v) => !v)}
            aria-label="Arena Challenges & Inbox"
            title="Arena Challenges & Inbox"
            className={`relative w-11 flex items-center justify-center border-r border-white/10 transition-colors cursor-pointer ${
              inboxOpen
                ? 'bg-fuchsia-500/20 text-fuchsia-300'
                : 'text-zinc-200 hover:text-fuchsia-300 hover:bg-white/[0.06]'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-3.5 right-3 w-1.5 h-1.5 rounded-full bg-fuchsia-400 shadow-[0_0_8px_rgba(232,121,249,0.95)]" />
          </button>

          <button
            type="button"
            onClick={engine.onClose}
            aria-label="Exit Arena"
            title="Exit Arena"
            className="w-12 flex items-center justify-center text-zinc-200 hover:text-rose-300 hover:bg-rose-950/50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Inbox Dropdown */}
        {inboxOpen && (
          <div className="absolute right-3 top-14 w-72 bg-[#090714]/95 border border-fuchsia-400/35 shadow-[0_24px_60px_rgba(0,0,0,0.95)] backdrop-blur-2xl p-3.5 space-y-2.5 z-50">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-fuchsia-300">
                ARENA INBOX // OPS
              </span>
              <span className="font-mono text-[9px] text-emerald-400">ONLINE</span>
            </div>
            <div className="p-2.5 bg-white/[0.04] border border-white/10 space-y-1">
              <p className="font-mono text-[11px] font-bold text-white">
                Season 01 Calibration Active
              </p>
              <p className="font-mono text-[10px] text-zinc-400 leading-relaxed">
                Next target: <span className="text-cyan-300">{nextTier}</span> ({targetElo} ELO). Win duels to earn{' '}
                <span className="text-cyan-300">+120 K-BITS</span> &amp; <span className="text-fuchsia-300">Shards</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setInboxOpen(false);
                onOpenJoinModal();
              }}
              className="w-full py-2 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/40 font-mono text-[10px] font-bold uppercase tracking-wider text-fuchsia-200 transition-colors cursor-pointer"
            >
              Enter Private Challenge Code →
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
