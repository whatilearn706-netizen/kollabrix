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
 * Top HUD Strip for KΛ ARENA:
 * - Top-Left: Angled Glass Combatant Caller Banner (Level, Division Crest, Handle, XP Bar) + Dev Currencies (K-BITS & STREAK SHARDS)
 * - Top-Center: Centered Esports Crest ("KΛ ARENA • THE PROVING GROUNDS")
 * - Top-Right: Sign-In Pill (Guest), Audio Mute Toggle, Inbox/Challenges Popover, and Icon-Only Exit Button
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
    <header className="relative z-30 w-full max-w-[1520px] mx-auto flex items-center justify-between gap-3 pointer-events-auto">
      {/* TOP-LEFT: Angled Combatant Banner + Dev Resource Strip */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenIdentity}
          style={{
            clipPath:
              'polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
          }}
          title={`Rank XP: ${engine.stats.elo} / ${targetElo} ELO → ${nextTier}`}
          className="group relative flex items-center gap-2.5 pr-3.5 pl-1.5 py-1.5 bg-[#0A0814]/90 hover:bg-[#141026]/95 border border-white/15 hover:border-fuchsia-400/50 backdrop-blur-2xl shadow-[0_12px_36px_rgba(0,0,0,0.8)] transition-all cursor-pointer text-left overflow-hidden"
        >
          {/* Neon gradient top edge */}
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-fuchsia-500 via-violet-400 to-cyan-400 opacity-85" />

          {/* Avatar Frame + Level Badge */}
          <div className="relative w-10 h-10 rounded-lg border border-fuchsia-400/35 bg-gradient-to-b from-[#171226] to-[#080610] flex items-center justify-center shrink-0">
            <ColoredMechBadge
              armorHex={activeMeta.armorHex}
              armorDarkHex={activeMeta.armorDarkHex}
              jointHex={activeMeta.jointHex}
              uid={`hud-${engine.selectedAvatarId}`}
              size="sm"
            />
            <span className="absolute -bottom-1 -right-1 px-1 py-[1px] rounded bg-[#090714] border border-cyan-400/50 font-mono text-[8px] font-black text-cyan-300 leading-none">
              L{combatLevel}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-black text-white truncate max-w-[118px] group-hover:text-cyan-200 transition-colors">
                {engine.playerName}
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-400/40 text-[9px] font-mono font-bold text-fuchsia-200">
                <Shield className="w-2.5 h-2.5 text-fuchsia-300" />
                {engine.stats.tier}
              </span>
            </div>
            <p className="text-[10px] font-mono text-zinc-400 flex items-center gap-1.5 truncate">
              <span className="truncate max-w-[115px]">{engine.playerCollege}</span>
              <span>&bull;</span>
              <span className="text-cyan-300 font-bold">{engine.stats.elo.toLocaleString()} ELO</span>
            </p>
          </div>

          <Pencil className="w-3 h-3 text-zinc-400 group-hover:text-cyan-300 ml-0.5 shrink-0 transition-colors" />

          {/* Thin XP Progress Hairline along bottom edge */}
          <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-fuchsia-500 via-violet-400 to-cyan-400 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </button>

        {/* Coding Currencies: K-BITS + STREAK SHARDS */}
        <div className="hidden md:flex items-center gap-1.5">
          <div
            style={{
              clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
            }}
            title="K-BITS — Earned from winning duels & rank climbs (used to unlock Arena gear)"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0A0814]/88 border border-cyan-400/25 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
          >
            <Zap className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400/30 shrink-0" />
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-xs font-black text-white tabular-nums">
                {kBits.toLocaleString()}
              </span>
              <span className="font-mono text-[8px] font-bold tracking-wider text-cyan-300/80 uppercase">
                K-BITS
              </span>
            </div>
          </div>

          <div
            style={{
              clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
            }}
            title="STREAK SHARDS — Earned from consecutive Arena wins"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0A0814]/88 border border-fuchsia-400/25 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
          >
            <Flame className="w-3.5 h-3.5 text-fuchsia-400 fill-fuchsia-400/30 shrink-0" />
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-xs font-black text-white tabular-nums">
                {streakShards}
              </span>
              <span className="font-mono text-[8px] font-bold tracking-wider text-fuchsia-300/80 uppercase">
                SHARDS
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* TOP-CENTER: Dead-Center Esports Crest */}
      <div className="hidden xl:flex absolute left-1/2 -translate-x-1/2 flex-col items-center justify-center text-center select-none pointer-events-none">
        <div className="relative inline-flex items-center gap-3 px-8 py-2.5 rounded-full bg-gradient-to-b from-[#161229]/95 via-[#0B0916]/95 to-[#06050D]/95 border border-fuchsia-400/30 border-t-cyan-200/45 backdrop-blur-2xl shadow-[0_14px_45px_rgba(0,0,0,0.9),0_0_28px_rgba(168,85,247,0.2),inset_0_1px_0_rgba(255,255,255,0.22)] overflow-hidden">
          <span className="w-2 h-2 rotate-45 bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.9)] shrink-0" />
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-mono text-xs md:text-sm font-black tracking-[0.18em] text-cyan-300">
              KΛ ARENA
            </span>
            <span className="text-zinc-500 text-xs">&bull;</span>
            <h1 className="font-heading font-black text-xs md:text-sm tracking-[0.14em] [word-spacing:0.35em] uppercase bg-gradient-to-b from-white via-zinc-100 to-zinc-400 bg-clip-text text-transparent">
              THE PROVING GROUNDS
            </h1>
          </div>
          <span className="w-2 h-2 rotate-45 bg-fuchsia-400 shadow-[0_0_12px_rgba(232,121,249,0.9)] shrink-0" />
        </div>
      </div>

      {/* TOP-RIGHT: Guest Sign-In Pill + Utility Icon Rail (Sound, Inbox, Icon-Only Exit) */}
      <div className="relative flex items-center justify-end gap-2 shrink-0">
        {engine.isGuest && (
          <button
            type="button"
            onClick={engine.openAuthForArena}
            className="hidden sm:inline-flex px-3.5 py-2 rounded-full bg-zinc-100 hover:bg-white text-slate-950 text-[11px] font-mono font-black uppercase tracking-wider transition-all cursor-pointer shadow-[0_0_16px_rgba(255,255,255,0.2)]"
          >
            Sign In to Save
          </button>
        )}

        {/* Sound Mute / Unmute Icon Pill */}
        <button
          type="button"
          onClick={() => engine.setAudioEnabled(!engine.audioEnabled)}
          aria-label={engine.audioEnabled ? 'Mute Arena Sound' : 'Unmute Arena Sound'}
          title={engine.audioEnabled ? 'Mute Arena Sound' : 'Unmute Arena Sound'}
          className={`w-9 h-9 rounded-xl border backdrop-blur-xl flex items-center justify-center transition-all cursor-pointer ${
            engine.audioEnabled
              ? 'bg-[#0A0814]/90 border-white/15 text-cyan-300 hover:border-cyan-400/50 hover:bg-[#141026]'
              : 'bg-[#0A0814]/90 border-white/10 text-zinc-500 hover:text-zinc-300 hover:border-white/25'
          }`}
        >
          {engine.audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {/* Inbox / Challenges Icon Pill */}
        <button
          type="button"
          onClick={() => setInboxOpen((v) => !v)}
          aria-label="Arena Challenges & Inbox"
          title="Arena Challenges & Inbox"
          className={`relative w-9 h-9 rounded-xl border backdrop-blur-xl flex items-center justify-center transition-all cursor-pointer ${
            inboxOpen
              ? 'bg-[#16112B] border-fuchsia-400/60 text-fuchsia-300'
              : 'bg-[#0A0814]/90 border-white/15 text-zinc-200 hover:text-fuchsia-300 hover:border-fuchsia-400/45 hover:bg-[#141026]'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-fuchsia-400 shadow-[0_0_8px_rgba(232,121,249,0.95)]" />
        </button>

        {/* Icon-Only Exit Button (replaces Settings & text Exit Arena) */}
        <button
          type="button"
          onClick={engine.onClose}
          aria-label="Exit Arena"
          title="Exit Arena"
          className="w-9 h-9 rounded-xl bg-[#0A0814]/90 hover:bg-rose-950/70 border border-white/15 hover:border-rose-400/55 text-zinc-200 hover:text-rose-300 backdrop-blur-xl flex items-center justify-center transition-all cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>

        {/* Inbox / Challenges Dropdown */}
        {inboxOpen && (
          <div className="absolute right-0 top-12 w-72 rounded-2xl bg-[#0B0916]/95 border border-fuchsia-400/30 shadow-[0_24px_60px_rgba(0,0,0,0.92)] backdrop-blur-2xl p-3.5 space-y-2.5 z-50">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-fuchsia-300">
                ARENA INBOX // OPS
              </span>
              <span className="font-mono text-[9px] text-emerald-400">ONLINE</span>
            </div>
            <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-1">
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
              className="w-full py-2 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/40 font-mono text-[10px] font-bold uppercase tracking-wider text-fuchsia-200 transition-colors cursor-pointer"
            >
              Enter Private Challenge Code →
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
