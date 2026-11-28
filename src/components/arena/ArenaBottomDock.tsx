'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  ChevronUp,
  Code2,
  Play,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import { AVATAR_CLASS_META } from './ArenaIdentitySetupModal';
import { StackLanguage } from './arenaTypes';
import type { InvitedFriendStage } from './ArenaRightFriendsWing';
import { playBattleSlamSound } from '@/lib/arena/soundEffects';

type LoadoutSlotId = 'compiler' | 'suit' | 'perks' | 'dossier';

interface ArenaBottomDockProps {
  engine: ReturnType<typeof useArenaEngine>;
  matchConfigured: boolean;
  invitedFriend: InvitedFriendStage | null;
  stageNotice: string | null;
  onOpenMatchPortal: () => void;
  onOpenJoinModal: () => void;
}

const MODE_LABELS: Record<string, string> = {
  blitz: '1V1 BLITZ',
  bug_hunt: 'BUG HUNT',
  web_clash: 'WEB CLASH',
  custom: 'CUSTOM ROOM',
};

const LANG_OPTIONS: Array<{ id: StackLanguage; label: string; short: string }> = [
  { id: 'python', label: 'Python 3.12', short: 'PY' },
  { id: 'cpp', label: 'C++ 20', short: 'CPP' },
  { id: 'java', label: 'Java 17', short: 'JAVA' },
  { id: 'web', label: 'HTML / CSS / JS', short: 'WEB' },
];

const TICKER_MESSAGES = [
  'LIVE: Priyanshu Kashyap reached 1,580 ELO · +24 K-BITS',
  'JUDGE0 SANDBOX: ARMED · 12ms Compile Pipeline Ready',
  'SEASON 01: Solve 1v1 Blitz under 4m for +120 K-BITS Bounty',
  'ANTI-PASTE SHIELD: Active on Ranked & Campus Duels',
];

/**
 * Bottom Dual-Anchor AAA Dock:
 * - Bottom-Left (#4): 1-Line Live Arena Console Feed + 4-Slot Horizontal Dev Loadout Bar (COMPILER / SUIT / PERKS / DOSSIER)
 * - Bottom-Right (#5): Stacked Mode Switcher Card + Join Room + Giant Angled DEPLOY / PLAY CTA
 * Keeps the entire center wet neon floor reflection completely unobstructed beneath the warrior(s).
 */
export function ArenaBottomDock({
  engine,
  matchConfigured,
  invitedFriend,
  stageNotice,
  onOpenMatchPortal,
  onOpenJoinModal,
}: ArenaBottomDockProps) {
  const [activeSlot, setActiveSlot] = useState<LoadoutSlotId | null>(null);
  const [tickerIdx, setTickerIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setTickerIdx((i) => (i + 1) % TICKER_MESSAGES.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const totalMatches = engine.stats.wins + engine.stats.losses;
  const winRate = totalMatches > 0 ? Math.round((engine.stats.wins / totalMatches) * 100) : 0;
  const currentLangShort =
    LANG_OPTIONS.find((l) => l.id === engine.algoLanguage)?.short || engine.algoLanguage.toUpperCase();
  const modeTitle = invitedFriend
    ? `1V1 VS ${invitedFriend.name.toUpperCase()}`
    : MODE_LABELS[engine.combatMode] || '1V1 BLITZ';

  const slots: Array<{
    id: LoadoutSlotId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'compiler', label: 'COMPILER', icon: Code2 },
    { id: 'suit', label: 'SUIT', icon: Shield },
    { id: 'perks', label: 'PERKS', icon: Sparkles },
    { id: 'dossier', label: 'DOSSIER', icon: BarChart3 },
  ];

  const isCustomMode = engine.combatMode === 'custom';

  return (
    <footer className="relative z-30 w-full max-w-[1520px] mx-auto flex flex-col md:flex-row md:items-end justify-between gap-3 pointer-events-none">
      {/* BOTTOM-LEFT (#4): Live Arena Feed + 4-Slot Dev Loadout Dock */}
      <div className="relative flex flex-col items-start gap-2 pointer-events-auto max-w-full">
        {/* Loadout Popover Tray */}
        {activeSlot && (
          <div
            style={{
              clipPath:
                'polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
            }}
            className="w-[310px] sm:w-[340px] bg-[#090714]/95 border border-white/15 backdrop-blur-2xl p-3.5 space-y-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.92)] relative overflow-hidden"
          >
            <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-cyan-400 via-violet-400 to-fuchsia-500" />
            <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
              <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">
                {activeSlot === 'compiler'
                  ? 'COMPILER STACK'
                  : activeSlot === 'suit'
                    ? 'WARRIOR COATING'
                    : activeSlot === 'perks'
                      ? 'TACTICAL PERKS'
                      : 'COMBAT DOSSIER'}
              </span>
              <button
                type="button"
                onClick={() => setActiveSlot(null)}
                aria-label="Close Loadout Drawer"
                className="w-5 h-5 rounded bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            {activeSlot === 'compiler' && (
              <div className="grid grid-cols-2 gap-1.5">
                {LANG_OPTIONS.map((lang) => {
                  const active = engine.algoLanguage === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => engine.selectStackLanguage(lang.id)}
                      className={`px-2.5 py-2 rounded-lg border font-mono text-[10px] font-bold text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400/60 text-white'
                          : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <span className="block text-[11px] font-black">{lang.short}</span>
                      <span className="text-[9px] text-zinc-400">{lang.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeSlot === 'suit' && (
              <div className="grid grid-cols-5 gap-1.5">
                {Object.entries(AVATAR_CLASS_META).map(([id, meta]) => {
                  const active = engine.selectedAvatarId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      title={meta.title}
                      onClick={() => engine.setSelectedAvatarId(id)}
                      className={`h-9 rounded-lg border flex flex-col items-center justify-center transition-all cursor-pointer ${
                        active
                          ? 'border-white scale-105 shadow-[0_0_12px_rgba(34,211,238,0.5)]'
                          : 'border-white/15 opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: meta.armorHex }}
                    >
                      <span className="w-3.5 h-1 rounded-full" style={{ backgroundColor: meta.jointHex }} />
                    </button>
                  );
                })}
              </div>
            )}

            {activeSlot === 'perks' && (
              <div className="space-y-1.5">
                {[
                  { name: 'Syntax Pre-Check Shield', tag: 'SEASON 02' },
                  { name: 'Zero-Latency Test Cache', tag: 'SEASON 02' },
                ].map((perk) => (
                  <div
                    key={perk.name}
                    className="px-2.5 py-2 rounded-lg bg-white/[0.03] border border-white/10 flex items-center justify-between font-mono text-[10px]"
                  >
                    <span className="text-zinc-300">{perk.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-300 text-[8px] font-bold">
                      {perk.tag}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {activeSlot === 'dossier' && (
              <div className="grid grid-cols-4 gap-1.5 text-center font-mono">
                <div className="p-2 rounded-lg bg-white/[0.04] border border-white/10">
                  <span className="text-[8px] text-zinc-400 block">WINS</span>
                  <span className="text-xs font-black text-emerald-300">{engine.stats.wins}</span>
                </div>
                <div className="p-2 rounded-lg bg-white/[0.04] border border-white/10">
                  <span className="text-[8px] text-zinc-400 block">LOSSES</span>
                  <span className="text-xs font-black text-rose-300">{engine.stats.losses}</span>
                </div>
                <div className="p-2 rounded-lg bg-white/[0.04] border border-white/10">
                  <span className="text-[8px] text-zinc-400 block">WIN %</span>
                  <span className="text-xs font-black text-white">{winRate}%</span>
                </div>
                <div className="p-2 rounded-lg bg-white/[0.04] border border-white/10">
                  <span className="text-[8px] text-zinc-400 block">STREAK</span>
                  <span className="text-xs font-black text-amber-300">{engine.stats.winStreak}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 1-Line Live Arena Console Feed */}
        <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#090714]/82 border border-white/10 backdrop-blur-xl max-w-[410px]">
          <Terminal className="w-3 h-3 text-cyan-400 shrink-0" />
          <span className="font-mono text-[10px] text-zinc-300 truncate">
            {stageNotice || TICKER_MESSAGES[tickerIdx]}
          </span>
        </div>

        {/* 4-Slot Horizontal Dev Loadout Bar */}
        <div
          style={{
            clipPath: 'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%)',
          }}
          className="hidden sm:flex items-center bg-[#090714]/90 border border-white/15 backdrop-blur-2xl shadow-[0_12px_36px_rgba(0,0,0,0.85)] divide-x divide-white/10 overflow-hidden"
        >
          {slots.map((slot) => {
            const Icon = slot.icon;
            const active = activeSlot === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                onClick={() => setActiveSlot((prev) => (prev === slot.id ? null : slot.id))}
                className={`px-3.5 py-2.5 flex items-center gap-1.5 font-mono text-[10px] font-black tracking-wider transition-all cursor-pointer ${
                  active
                    ? 'bg-fuchsia-500/20 text-cyan-300'
                    : 'text-zinc-300 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{slot.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* BOTTOM-RIGHT (#5): Anchored Match Pod + DEPLOY / PLAY CTA */}
      <div className="flex flex-col items-end gap-2 pointer-events-auto self-end">
        {engine.lobbyNotice && (
          <div className="px-3.5 py-1.5 rounded-xl bg-amber-950/85 border border-amber-500/40 text-[11px] font-mono text-amber-200 backdrop-blur-xl max-w-xs text-right">
            {engine.lobbyNotice}
          </div>
        )}

        {/* Compact Mode Switcher Card + Join Room */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenJoinModal}
            className="px-3.5 py-2.5 rounded-xl bg-[#090714]/90 hover:bg-[#141029] border border-white/15 hover:border-cyan-400/45 text-[11px] font-mono font-bold text-zinc-200 hover:text-white flex items-center gap-1.5 backdrop-blur-xl cursor-pointer transition-all"
          >
            <Users className="w-3.5 h-3.5 text-cyan-300" />
            <span>Join Room</span>
          </button>

          <button
            type="button"
            onClick={onOpenMatchPortal}
            style={{
              clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 10px)',
            }}
            className="px-3.5 py-2 bg-[#0B0917]/92 hover:bg-[#16122B] border border-fuchsia-400/35 hover:border-cyan-400/55 backdrop-blur-2xl flex items-center gap-2.5 cursor-pointer transition-all text-left shadow-[0_12px_32px_rgba(0,0,0,0.8)]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
            <div className="leading-tight">
              <div className="font-mono text-[10px] font-black text-white tracking-wider truncate max-w-[150px]">
                {modeTitle}
              </div>
              <div className="font-mono text-[9px] text-cyan-300 font-bold">
                {currentLangShort} · CHANGE
              </div>
            </div>
            <ChevronUp className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </button>
        </div>

        {/* Giant Glowing Angled DEPLOY / PLAY CTA Anchored Bottom-Right */}
        {!matchConfigured ? (
          <button
            id="create-match-btn"
            type="button"
            disabled={engine.usernameStatus === 'taken'}
            onClick={() => {
              if (engine.audioEnabled) playBattleSlamSound();
              onOpenMatchPortal();
            }}
            style={{
              clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
            }}
            className="group relative px-10 sm:px-12 py-3.5 bg-gradient-to-r from-[#FF4655] via-[#F97316] to-[#F59E0B] text-slate-950 font-mono text-sm sm:text-base font-black uppercase tracking-[0.18em] flex items-center justify-center gap-2.5 shadow-[0_0_36px_rgba(255,70,85,0.45)] hover:shadow-[0_0_52px_rgba(255,70,85,0.75)] active:translate-y-[2px] hover:scale-[1.03] transition-all cursor-pointer disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2">
              <Play className="w-4 h-4 fill-slate-950" />
              <span>DEPLOY / PLAY</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </button>
        ) : (
          <button
            id="start-match-btn"
            type="button"
            disabled={engine.usernameStatus === 'taken'}
            onClick={() => {
              if (engine.audioEnabled) playBattleSlamSound();
              if (isCustomMode) engine.createCustomRoom();
              else engine.launchInstantMatch(false);
            }}
            style={{
              clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
            }}
            className="group relative px-10 sm:px-12 py-3.5 bg-gradient-to-r from-[#FF4655] via-[#F97316] to-[#F59E0B] text-slate-950 font-mono text-sm sm:text-base font-black uppercase tracking-[0.18em] flex items-center justify-center gap-2.5 shadow-[0_0_36px_rgba(255,70,85,0.45)] hover:shadow-[0_0_52px_rgba(255,70,85,0.75)] active:translate-y-[2px] hover:scale-[1.03] transition-all cursor-pointer disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2">
              <Play className="w-4 h-4 fill-slate-950" />
              <span>START THE MATCH</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </button>
        )}

        {engine.isGuest && (
          <p className="text-[9px] font-mono text-zinc-400">
            Guest Preview &bull;{' '}
            <button
              type="button"
              onClick={engine.openAuthForArena}
              className="text-zinc-200 underline underline-offset-2 hover:text-cyan-300 cursor-pointer"
            >
              Sign in to save progress
            </button>
          </p>
        )}
      </div>
    </footer>
  );
}
