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
import { ModelAvatar } from './ArenaIdentitySetupModal';
import {
  getArenaDateKey,
  getBountiesForDate,
  type ArenaBountyDef,
} from '@/lib/arena/bountyCatalog';

type Engine = ReturnType<typeof useArenaEngine>;
type OpsTabId = 'bounties' | 'armory' | 'track' | 'brackets';

const FIGHTER_MODELS: Array<{
  id: string;
  name: string;
  role: string;
  status: 'READY' | 'SYNCED';
}> = [
  { id: 'walker', name: 'Y-BOT CYBER', role: 'Cyber Fighter · Fighting Idle', status: 'READY' },
  { id: 'ronin', name: 'CYBER DANCER', role: 'Groove Striker · Hip Hop', status: 'SYNCED' },
  { id: 'sentinel', name: 'VANGUARD ENTRY', role: 'Tactical Entry · Combat', status: 'SYNCED' },
  { id: 'coder', name: 'DRUNK STALKER', role: 'Chaos Coder · Drunk Walk', status: 'SYNCED' },
  { id: 'architect', name: 'SHADOW CRAWLER', role: 'Stealth Stalker · Crawling', status: 'SYNCED' },
];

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
 * Flush Left-Edge Dark Translucent Menu Strips (matching Free Fire MAX's left menu aesthetic):
 * - Flush at left-0 with sharp angled right edge & separate frosted dark-glass rows
 */
export function ArenaLeftOpsRail({ engine }: ArenaLeftOpsRailProps) {
  const [activeTab, setActiveTab] = useState<OpsTabId | null>(null);
  const [countdownSecs, setCountdownSecs] = useState(8040);
  const [dailyBounties, setDailyBounties] = useState<ArenaBountyDef[]>(
    () => getBountiesForDate(getArenaDateKey(0)).bounties
  );
  const [bountyProgress, setBountyProgress] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    const loadBounties = () => {
      fetch(`/api/arena/bounties?userId=${encodeURIComponent(engine.userId || '')}&_t=${Date.now()}`, {
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!active || !d?.success) return;
          if (Array.isArray(d.bounties) && d.bounties.length > 0) {
            setDailyBounties(d.bounties);
          }
          if (d.progress && typeof d.progress === 'object') {
            setBountyProgress(d.progress);
          }
        })
        .catch(() => {});
    };
    loadBounties();
    window.addEventListener('kollabrix:arena-elo-updated', loadBounties);
    return () => {
      active = false;
      window.removeEventListener('kollabrix:arena-elo-updated', loadBounties);
    };
  }, [engine.userId]);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdownSecs((s) => (s > 0 ? s - 1 : 8040));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const hrs = String(Math.floor(countdownSecs / 3600)).padStart(2, '0');
  const mins = String(Math.floor((countdownSecs % 3600) / 60)).padStart(2, '0');
  const secs = String(countdownSecs % 60).padStart(2, '0');

  const bounties = dailyBounties.map((b) => {
    const rawVal = Number(bountyProgress[b.metric] || 0);
    const current = Math.min(b.target, rawVal);
    const done = current >= b.target;
    const pct = Math.min(100, Math.round((current / Math.max(1, b.target)) * 100));
    return {
      id: b.id,
      title: b.title,
      reward: b.reward,
      done,
      progress: `${current}/${b.target}`,
      pct: Math.max(pct, current > 0 ? 12 : 0),
    };
  });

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
      label: 'MESH',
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

  return (
    <aside className="hidden lg:flex items-start gap-2.5 relative z-20 pointer-events-auto">
      {/* Flush Left-Edge Dark Translucent Slanted Tabs */}
      <div
        style={{
          transform: 'perspective(1000px) rotateY(7deg)',
          transformOrigin: 'left center',
        }}
        className="flex flex-col gap-2 w-[205px] xl:w-[230px]"
      >
        {railItems.map((item) => {
          const Icon = item.icon;
          const isOpen = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab((prev) => (prev === item.id ? null : item.id))}
              style={{
                clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
              }}
              className={`group relative w-full flex items-center justify-between pl-4 pr-6 py-4 xl:py-[18px] backdrop-blur-2xl border-y border-r transition-all cursor-pointer text-left ${
                isOpen
                  ? 'bg-gradient-to-r from-fuchsia-600/35 via-[#18102C]/90 to-[#090714]/85 border-fuchsia-400/50 text-white'
                  : 'bg-[#07050E]/75 hover:bg-[#120D22]/88 border-white/12 hover:border-white/28 text-zinc-200 hover:text-white'
              }`}
            >
              <span
                className={`absolute left-0 inset-y-0 w-[3px] transition-opacity ${
                  isOpen
                    ? 'bg-gradient-to-b from-fuchsia-400 to-cyan-400 opacity-100'
                    : 'bg-white/20 opacity-0 group-hover:opacity-100'
                }`}
              />
              <div className="flex items-center gap-3.5 min-w-0">
                <Icon
                  className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${
                    isOpen ? item.accent : 'text-zinc-300 group-hover:text-cyan-300'
                  }`}
                />
                <span className="font-mono text-xs xl:text-[13px] font-black tracking-wider truncate">
                  {item.label}
                </span>
              </div>
              {item.badge && (
                <span className="px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-400/45 font-mono text-[8px] font-black text-cyan-200 leading-none shrink-0">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Expandable Frosted Glass Drawer */}
      {activeTab && (
        <div className="w-[280px] bg-[#07050E]/92 border border-white/15 backdrop-blur-2xl p-4 space-y-3 shadow-[0_24px_64px_rgba(0,0,0,0.92)] relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-fuchsia-500 via-violet-400 to-cyan-400" />
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-mono text-[11px] font-black uppercase tracking-[0.2em] text-cyan-300">
              {activeTab === 'bounties'
                ? 'DAILY BOUNTIES'
                : activeTab === 'armory'
                  ? 'WARRIOR MESH'
                  : activeTab === 'track'
                    ? 'PROVEN TRACK'
                    : 'CAMPUS BRACKETS'}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab(null)}
              aria-label="Close drawer"
              className="w-6 h-6 bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeTab === 'bounties' && (
            <div className="space-y-2.5">
              {bounties.map((b) => (
                <div
                  key={b.title}
                  className="p-2.5 bg-white/[0.03] border border-white/10 space-y-1.5"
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
                    <div className="flex-1 h-1.5 bg-white/10 overflow-hidden">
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
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-1">
                <span className="font-mono text-[10px] text-zinc-300 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-fuchsia-300" />
                  FIGHTER MODELS
                </span>
              </div>
              <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
                {FIGHTER_MODELS.map((model) => {
                  const active = engine.selectedAvatarId === model.id;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => engine.selectAvatarModel(model.id)}
                      className={`w-full flex items-center justify-between gap-2.5 p-2 border transition-all cursor-pointer text-left ${
                        active
                          ? 'bg-gradient-to-r from-fuchsia-500/20 to-cyan-500/10 border-cyan-400/60 text-white'
                          : 'bg-white/[0.03] border-white/10 hover:border-white/25 text-zinc-300 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 border border-white/15 bg-[#0C0918] overflow-hidden shrink-0">
                          <ModelAvatar avatarId={model.id} alt={model.name} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] font-black truncate">{model.name}</div>
                          <div className="font-mono text-[8px] text-zinc-400 truncate">{model.role}</div>
                        </div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 font-mono text-[8px] font-black shrink-0 ${
                          active
                            ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-200'
                            : 'bg-white/[0.05] text-zinc-400'
                        }`}
                      >
                        {active ? 'EQUIPPED' : 'SELECT'}
                      </span>
                    </button>
                  );
                })}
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
                    className={`flex items-center justify-between px-2.5 py-2 border text-[10px] font-mono ${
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
              <div className="p-3 bg-gradient-to-br from-fuchsia-950/50 to-slate-950 border border-fuchsia-400/30 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-black text-fuchsia-300">
                    KΛ COLLEGIATE OPEN
                  </span>
                  <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 font-mono text-[8px] font-bold">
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
              <button
                type="button"
                onClick={() => setActiveTab(null)}
                className="w-full py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 font-mono text-[10px] font-black uppercase tracking-wider text-zinc-200 hover:text-white cursor-pointer transition-colors"
              >
                CLOSE
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
