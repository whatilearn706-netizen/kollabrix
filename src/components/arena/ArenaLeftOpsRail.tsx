'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Palette,
  Shield,
  Target,
  X,
} from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import { AVATAR_CLASS_META } from './ArenaIdentitySetupModal';

type Engine = ReturnType<typeof useArenaEngine>;
type OpsTabId = 'bounties' | 'armory' | 'track' | 'brackets';

interface ArenaLeftOpsRailProps {
  engine: Engine;
}

const RANK_LADDER = [
  { tier: 'BRONZE', minElo: 800, reward: 'Starter Kernel Badge' },
  { tier: 'SILVER I', minElo: 1050, reward: '+150 K-BITS' },
  { tier: 'GOLD II', minElo: 1300, reward: 'Cyan Neon Aura' },
  { tier: 'DIAMOND', minElo: 1500, reward: '+400 K-BITS' },
  { tier: 'OBSIDIAN', minElo: 1800, reward: 'Obsidian Visor Crest' },
  { tier: 'APEX', minElo: 2000, reward: 'Season 01 Sovereign Title' },
];

/**
 * Far-Left Translucent "Ops & Armory" Vertical Rail:
 * - Tucked cleanly under the Top-Left Combatant Banner
 * - Opens crisp chamfered dark-obsidian drawers for Bounties, Armory, Proven Track & Brackets
 */
export function ArenaLeftOpsRail({ engine }: ArenaLeftOpsRailProps) {
  const [activeTab, setActiveTab] = useState<OpsTabId | null>(null);
  const [countdownSecs, setCountdownSecs] = useState(8040);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdownSecs((s) => (s > 0 ? s - 1 : 8040));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const hrs = String(Math.floor(countdownSecs / 3600)).padStart(2, '0');
  const mins = String(Math.floor((countdownSecs % 3600) / 60)).padStart(2, '0');
  const secs = String(countdownSecs % 60).padStart(2, '0');

  const wins = engine.stats.wins;
  const totalMatches = engine.stats.wins + engine.stats.losses;
  const bounties = [
    {
      title: 'Solve 1 Blitz Under 4m',
      reward: '+120 K-BITS',
      done: wins >= 1,
      progress: `${Math.min(1, wins)}/1`,
      pct: wins >= 1 ? 100 : 15,
    },
    {
      title: 'Hold 2-Win Streak',
      reward: '+1 SHARD',
      done: (engine.stats.winStreak || 0) >= 2,
      progress: `${Math.min(2, engine.stats.winStreak || 0)}/2`,
      pct: Math.min(100, Math.round(((engine.stats.winStreak || 0) / 2) * 100)),
    },
    {
      title: 'Complete 3 Arena Matches',
      reward: '+200 K-BITS',
      done: totalMatches >= 3,
      progress: `${Math.min(3, totalMatches)}/3`,
      pct: Math.min(100, Math.round((totalMatches / 3) * 100)),
    },
  ];

  const railItems: Array<{
    id: OpsTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    badge?: string;
  }> = [
    {
      id: 'bounties',
      label: 'BOUNTIES',
      icon: Target,
      accent: 'text-cyan-300',
      badge: `${bounties.filter((b) => !b.done).length}`,
    },
    {
      id: 'armory',
      label: 'ARMORY',
      icon: Palette,
      accent: 'text-fuchsia-300',
    },
    {
      id: 'track',
      label: 'PROVEN TRACK',
      icon: Award,
      accent: 'text-amber-300',
    },
    {
      id: 'brackets',
      label: 'BRACKETS',
      icon: CalendarClock,
      accent: 'text-emerald-300',
      badge: 'LIVE',
    },
  ];

  const toggleTab = (id: OpsTabId) => {
    setActiveTab((prev) => (prev === id ? null : id));
  };

  return (
    <aside className="hidden lg:flex items-start gap-2.5 relative z-20 pointer-events-auto">
      {/* Slim Vertical Glass Icon Rail */}
      <div className="flex flex-col gap-2 w-[78px]">
        {railItems.map((item) => {
          const Icon = item.icon;
          const isOpen = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleTab(item.id)}
              style={{
                clipPath:
                  'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 8px 100%, 0 calc(100% - 8px))',
              }}
              className={`group relative flex flex-col items-center justify-center gap-1 py-3 px-1.5 border backdrop-blur-2xl transition-all cursor-pointer ${
                isOpen
                  ? 'bg-[#141029]/95 border-fuchsia-400/60 shadow-[0_0_24px_rgba(217,70,239,0.28)]'
                  : 'bg-[#090714]/82 border-white/12 hover:bg-[#110D22]/90 hover:border-white/30'
              }`}
            >
              {isOpen && (
                <span className="absolute left-0 inset-y-2 w-[2px] bg-gradient-to-b from-fuchsia-400 to-cyan-400" />
              )}
              {item.badge && (
                <span className="absolute top-1.5 right-2 px-1 py-[1px] rounded bg-cyan-500/20 border border-cyan-400/40 font-mono text-[7px] font-black text-cyan-200 leading-none">
                  {item.badge}
                </span>
              )}
              <Icon
                className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                  isOpen ? item.accent : 'text-zinc-300 group-hover:text-white'
                }`}
              />
              <span className="font-mono text-[8px] font-black tracking-wider text-zinc-300 group-hover:text-white text-center leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Expandable Dark-Obsidian Drawer */}
      {activeTab && (
        <div
          style={{
            clipPath:
              'polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 12px 100%, 0 calc(100% - 12px))',
          }}
          className="w-[274px] bg-[#090714]/94 border border-white/15 backdrop-blur-2xl p-4 space-y-3 shadow-[0_24px_64px_rgba(0,0,0,0.92)] relative overflow-hidden"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-fuchsia-500 via-violet-400 to-cyan-400" />
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">
              {activeTab === 'bounties'
                ? 'DAILY BOUNTIES'
                : activeTab === 'armory'
                  ? 'WARRIOR ARMORY'
                  : activeTab === 'track'
                    ? 'PROVEN TRACK'
                    : 'CAMPUS BRACKETS'}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab(null)}
              aria-label="Close drawer"
              className="w-6 h-6 rounded-md bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeTab === 'bounties' && (
            <div className="space-y-2.5">
              {bounties.map((b) => (
                <div
                  key={b.title}
                  className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold text-white flex items-center gap-1.5">
                      {b.done && <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />}
                      {b.title}
                    </span>
                    <span className="font-mono text-[9px] font-black text-cyan-300 shrink-0">
                      {b.reward}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
                        style={{ width: `${b.pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[9px] text-zinc-400">{b.progress}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'armory' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-zinc-300 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-fuchsia-300" />
                  MECH COATING (PBR)
                </span>
                <span className="font-mono text-[9px] text-cyan-300 uppercase">
                  {AVATAR_CLASS_META[engine.selectedAvatarId]?.title || 'Architect'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {Object.entries(AVATAR_CLASS_META).map(([id, meta]) => {
                  const active = engine.selectedAvatarId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      title={meta.title}
                      onClick={() => engine.setSelectedAvatarId(id)}
                      className={`h-10 rounded-lg border flex flex-col items-center justify-center transition-all cursor-pointer ${
                        active
                          ? 'border-white scale-105 shadow-[0_0_14px_rgba(34,211,238,0.5)]'
                          : 'border-white/15 opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: meta.armorHex }}
                    >
                      <span className="w-4 h-1 rounded-full" style={{ backgroundColor: meta.jointHex }} />
                    </button>
                  );
                })}
              </div>
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 text-[10px] font-mono text-zinc-400 flex items-center justify-between">
                <span>Visor &amp; Portal Auras</span>
                <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-300 text-[8px] font-bold">
                  SEASON 02
                </span>
              </div>
            </div>
          )}

          {activeTab === 'track' && (
            <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
              {RANK_LADDER.map((step) => {
                const unlocked = engine.stats.elo >= step.minElo;
                return (
                  <div
                    key={step.tier}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg border text-[10px] font-mono ${
                      unlocked
                        ? 'bg-fuchsia-500/10 border-fuchsia-400/35 text-white'
                        : 'bg-white/[0.02] border-white/8 text-zinc-500'
                    }`}
                  >
                    <div>
                      <span className="font-black block">{step.tier}</span>
                      <span className="text-[9px] text-zinc-400">{step.reward}</span>
                    </div>
                    <span className={unlocked ? 'text-cyan-300 font-bold' : 'text-zinc-500'}>
                      {step.minElo}+
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'brackets' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-gradient-to-br from-fuchsia-950/50 to-slate-950 border border-fuchsia-400/30 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-black text-fuchsia-300">
                    KΛ COLLEGIATE OPEN
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[8px] font-bold">
                    OPEN
                  </span>
                </div>
                <p className="font-mono text-[10px] text-zinc-300">
                  1v1 Single-Elimination · DSA Blitz
                </p>
                <div className="pt-1 flex items-center justify-between font-mono text-xs font-black text-cyan-300">
                  <span>STARTS IN</span>
                  <span className="tabular-nums">
                    {hrs}:{mins}:{secs}
                  </span>
                </div>
              </div>
              <p className="font-mono text-[9px] text-zinc-400 leading-relaxed">
                Practice in 1v1 Quick Blitz now — leaderboard rank seeds bracket tiers automatically.
              </p>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
