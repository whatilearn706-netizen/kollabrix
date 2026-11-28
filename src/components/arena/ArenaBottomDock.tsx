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
 * Flush Edge-Docked Dark-Glass Bottom Perimeter:
 * - Bottom-Left (flush bottom-0 left-0): 1-line console ticker + 4-tab divided frosted glass bar
 * - Bottom-Right (flush bottom-0 right-0): Match Mode switcher + Join Room + full-height Deploy Pod
 * Center floor stays completely open and unobstructed beneath the 3D Warrior(s).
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
    <footer className="relative z-30 w-full flex items-end justify-between pointer-events-none">
      {/* BOTTOM-LEFT FLUSH GLASS BAR */}
      <div className="relative flex flex-col items-start pointer-events-auto max-w-full">
        {/* Loadout Popover Tray */}
        {activeSlot && (
          <div className="ml-2 mb-2 w-[310px] sm:w-[340px] rounded-xl bg-[#07050E]/94 border border-white/15 backdrop-blur-2xl p-3.5 space-y-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.95)] relative overflow-hidden">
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

        {/* Flush Bottom-Left Glass Stack: 1-Line Console Ticker + Divided 4-Slot Loadout Bar */}
        <div className="hidden sm:flex flex-col bg-[#07050E]/78 border-t border-r border-white/14 rounded-tr-xl backdrop-blur-2xl shadow-[0_-12px_40px_rgba(0,0,0,0.75)] overflow-hidden">
          <div className="flex items-center gap-2 px-3.5 py-1.5 border-b border-white/10 bg-white/[0.02]">
            <Terminal className="w-3 h-3 text-cyan-400 shrink-0" />
            <span className="font-mono text-[10px] text-zinc-300 truncate max-w-[390px]">
              {stageNotice || TICKER_MESSAGES[tickerIdx]}
            </span>
          </div>

          <div className="flex items-center divide-x divide-white/12">
            {slots.map((slot) => {
              const Icon = slot.icon;
              const active = activeSlot === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setActiveSlot((prev) => (prev === slot.id ? null : slot.id))}
                  className={`px-4 py-3 flex items-center gap-2 font-mono text-[10px] font-black tracking-wider transition-colors cursor-pointer ${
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
      </div>

      {/* BOTTOM-RIGHT FLUSH LAUNCH POD */}
      <div className="flex flex-col items-end pointer-events-auto self-end">
        {engine.lobbyNotice && (
          <div className="mr-3 mb-2 px-3.5 py-1.5 rounded-lg bg-amber-950/90 border border-amber-500/40 text-[11px] font-mono text-amber-200 backdrop-blur-xl max-w-xs text-right">
            {engine.lobbyNotice}
          </div>
        )}

        <div className="flex flex-col bg-[#07050E]/82 border-t border-l border-white/14 rounded-tl-xl backdrop-blur-2xl shadow-[0_-12px_40px_rgba(0,0,0,0.85)] overflow-hidden">
          {/* Top Row inside Pod: Join Room | Mode Selector */}
          <div className="flex items-stretch divide-x divide-white/12 border-b border-white/12">
            <button
              type="button"
              onClick={onOpenJoinModal}
              className="px-4 py-2.5 bg-white/[0.02] hover:bg-white/[0.07] text-[10px] font-mono font-bold text-zinc-200 hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-cyan-300" />
              <span>Join Room</span>
            </button>

            <button
              type="button"
              onClick={onOpenMatchPortal}
              className="px-4 py-2 bg-white/[0.03] hover:bg-white/[0.08] flex items-center gap-3 cursor-pointer transition-colors text-left"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <div className="leading-tight min-w-0">
                <div className="font-mono text-[10px] font-black text-white tracking-wider truncate max-w-[165px]">
                  {modeTitle}
                </div>
                <div className="font-mono text-[9px] text-cyan-300 font-bold">
                  {currentLangShort} · CHANGE
                </div>
              </div>
              <ChevronUp className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            </button>
          </div>

          {/* Flush Bottom-Right Launch Trigger */}
          {!matchConfigured ? (
            <button
              id="create-match-btn"
              type="button"
              disabled={engine.usernameStatus === 'taken'}
              onClick={() => {
                if (engine.audioEnabled) playBattleSlamSound();
                onOpenMatchPortal();
              }}
              className="group relative w-full px-10 py-4 bg-gradient-to-r from-[#FF4655] via-[#F97316] to-[#F59E0B] text-slate-950 font-mono text-sm sm:text-base font-black uppercase tracking-[0.2em] flex items-center justify-center gap-2.5 hover:brightness-110 active:brightness-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>DEPLOY / PLAY</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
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
              className="group relative w-full px-10 py-4 bg-gradient-to-r from-[#FF4655] via-[#F97316] to-[#F59E0B] text-slate-950 font-mono text-sm sm:text-base font-black uppercase tracking-[0.2em] flex items-center justify-center gap-2.5 hover:brightness-110 active:brightness-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>START THE MATCH</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
