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
 * Flush Edge-to-Edge Dark-Glass Top HUD Strip:
 * - Anchored cleanly at top-0 inset-x-0 with frosted glass & hairline vertical dividers
 * - Left Wing: Combatant Nameplate (Level, Tier, XP Hairline) | K-BITS | STREAK SHARDS
 * - Center: Dead-center KΛ ARENA • THE PROVING GROUNDS crest
 * - Right Wing: Guest Sign-In | Sound Mute | Inbox/Challenges | Icon-Only Exit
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
    <header className="relative z-30 w-full h-14 bg-[#07050E]/78 backdrop-blur-2xl border-b border-white/12 flex items-stretch justify-between pointer-events-auto shadow-[0_12px_40px_rgba(0,0,0,0.75)]">
      {/* TOP-LEFT UNIFIED GLASS COMPARTMENT: Caller Banner | K-BITS | SHARDS */}
      <div className="flex items-stretch min-w-0 divide-x divide-white/12 border-r border-white/12">
        <button
          type="button"
          onClick={onOpenIdentity}
          title={`Rank XP: ${engine.stats.elo} / ${targetElo} ELO → ${nextTier}`}
          className="group relative flex items-center gap-2.5 pl-3 pr-4 bg-white/[0.02] hover:bg-white/[0.06] transition-colors cursor-pointer text-left"
        >
          {/* Avatar + Level */}
          <div className="relative w-9 h-9 rounded-lg border border-fuchsia-400/40 bg-[#100C1E] flex items-center justify-center shrink-0">
            <ColoredMechBadge
              armorHex={activeMeta.armorHex}
              armorDarkHex={activeMeta.armorDarkHex}
              jointHex={activeMeta.jointHex}
              uid={`hud-${engine.selectedAvatarId}`}
              size="sm"
            />
            <span className="absolute -bottom-1 -right-1 px-1 py-[1px] rounded bg-[#07050E] border border-cyan-400/60 font-mono text-[8px] font-black text-cyan-300 leading-none">
              L{combatLevel}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-black text-white truncate max-w-[120px] group-hover:text-cyan-200">
                {engine.playerName}
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-400/40 text-[9px] font-mono font-bold text-fuchsia-200">
                <Shield className="w-2.5 h-2.5 text-fuchsia-300" />
                {engine.stats.tier}
              </span>
            </div>
            <p className="text-[10px] font-mono text-zinc-400 flex items-center gap-1.5 truncate">
              <span className="truncate max-w-[130px]">{engine.playerCollege}</span>
              <span>&bull;</span>
              <span className="text-cyan-300 font-bold">{engine.stats.elo.toLocaleString()} ELO</span>
            </p>
          </div>

          <Pencil className="w-3 h-3 text-zinc-500 group-hover:text-cyan-300 ml-0.5 shrink-0" />

          {/* Bottom XP Progress Hairline */}
          <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-fuchsia-500 via-violet-400 to-cyan-400 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </button>

        {/* K-BITS Cell */}
        <div
          title="K-BITS — Earned from winning duels & bounties"
          className="hidden md:flex items-center gap-2 px-4 bg-white/[0.015]"
        >
          <Zap className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400/25 shrink-0" />
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-xs font-black text-white tabular-nums">
              {kBits.toLocaleString()}
            </span>
            <span className="font-mono text-[8px] font-bold tracking-wider text-cyan-300/80 uppercase">
              K-BITS
            </span>
          </div>
        </div>

        {/* STREAK SHARDS Cell */}
        <div
          title="STREAK SHARDS — Earned from consecutive wins"
          className="hidden md:flex items-center gap-2 px-4 bg-white/[0.015]"
        >
          <Flame className="w-3.5 h-3.5 text-fuchsia-400 fill-fuchsia-400/25 shrink-0" />
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-xs font-black text-white tabular-nums">
              {streakShards}
            </span>
            <span className="font-mono text-[8px] font-bold tracking-wider text-fuchsia-300/80 uppercase">
              SHARDS
            </span>
          </div>
        </div>
      </div>

      {/* TOP-CENTER: Dead-Center Title Crest */}
      <div className="hidden xl:flex items-center justify-center pointer-events-none select-none">
        <div className="inline-flex items-center gap-2.5 px-6 py-1.5 rounded-full bg-[#0C0918]/90 border border-white/14 shadow-[0_0_24px_rgba(168,85,247,0.18)]">
          <span className="w-1.5 h-1.5 rotate-45 bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)] shrink-0" />
          <span className="font-mono text-xs font-black tracking-[0.2em] text-cyan-300">
            KΛ ARENA
          </span>
          <span className="text-zinc-600 text-xs">&bull;</span>
          <h1 className="font-heading font-black text-xs tracking-[0.16em] uppercase text-zinc-100">
            THE PROVING GROUNDS
          </h1>
          <span className="w-1.5 h-1.5 rotate-45 bg-fuchsia-400 shadow-[0_0_8px_rgba(232,121,249,0.9)] shrink-0" />
        </div>
      </div>

      {/* TOP-RIGHT UNIFIED UTILITY COMPARTMENT */}
      <div className="relative flex items-stretch divide-x divide-white/12 border-l border-white/12 shrink-0">
        {engine.isGuest && (
          <div className="hidden sm:flex items-center px-3">
            <button
              type="button"
              onClick={engine.openAuthForArena}
              className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-slate-950 text-[10px] font-mono font-black uppercase tracking-wider transition-all cursor-pointer"
            >
              Sign In to Save
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => engine.setAudioEnabled(!engine.audioEnabled)}
          aria-label={engine.audioEnabled ? 'Mute Arena Sound' : 'Unmute Arena Sound'}
          title={engine.audioEnabled ? 'Mute Arena Sound' : 'Unmute Arena Sound'}
          className={`w-12 flex items-center justify-center transition-colors cursor-pointer ${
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
          className={`relative w-12 flex items-center justify-center transition-colors cursor-pointer ${
            inboxOpen
              ? 'bg-fuchsia-500/20 text-fuchsia-300'
              : 'text-zinc-200 hover:text-fuchsia-300 hover:bg-white/[0.06]'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-3.5 right-3.5 w-1.5 h-1.5 rounded-full bg-fuchsia-400 shadow-[0_0_8px_rgba(232,121,249,0.95)]" />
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

        {/* Inbox Dropdown */}
        {inboxOpen && (
          <div className="absolute right-3 top-16 w-72 rounded-xl bg-[#090714]/95 border border-fuchsia-400/35 shadow-[0_24px_60px_rgba(0,0,0,0.95)] backdrop-blur-2xl p-3.5 space-y-2.5 z-50">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-fuchsia-300">
                ARENA INBOX // OPS
              </span>
              <span className="font-mono text-[9px] text-emerald-400">ONLINE</span>
            </div>
            <div className="p-2.5 rounded-lg bg-white/[0.04] border border-white/10 space-y-1">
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
              className="w-full py-2 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/40 font-mono text-[10px] font-bold uppercase tracking-wider text-fuchsia-200 transition-colors cursor-pointer"
            >
              Enter Private Challenge Code →
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
