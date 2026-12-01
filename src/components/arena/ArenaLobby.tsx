'use client';

import React, { useEffect, useState } from 'react';
import {
  Bot,
  ChevronRight,
  Clock,
  Flame,
  History,
  Play,
  ShieldAlert,
  Sparkles,
  Swords,
  Terminal,
  Trophy,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import { ArenaIdentitySetupModal } from './ArenaIdentitySetupModal';
import { ArenaWarRoomModals, type WarRoomModalType } from './ArenaWarRoomModals';
import { type InvitedFriendStage } from './ArenaRightFriendsWing';
import { PROVING_GROUNDS_AVATARS, type CombatModeId } from './arenaTypes';

interface ArenaLobbyProps {
  engine: ReturnType<typeof useArenaEngine>;
  onOpenJoinModal?: () => void;
}

function getAvatarImageUrl(avatarId?: string, customUrl?: string): string {
  if (customUrl) return customUrl;
  const match = PROVING_GROUNDS_AVATARS.find((a) => a.id === avatarId);
  return match?.image || PROVING_GROUNDS_AVATARS[0].image;
}

const MODE_CARDS: Array<{
  id: CombatModeId;
  title: string;
  subtitle: string;
  tag: string;
  cta: string;
  accent: string;
  codeSnippet: string[];
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'blitz',
    title: 'CODE STRIKE',
    subtitle: '100 HP Laser Duel · Pass tests to fire bolts',
    tag: '1v1 RANKED',
    cta: 'Play Code Strike',
    accent: 'from-cyan-500/20 via-slate-900 to-[#0b0e14] border-cyan-400/25',
    codeSnippet: [
      'def strike(nums, target):',
      '  seen = {}',
      '  for i, x in enumerate(nums):',
      '    if target - x in seen:',
      '      return [seen[target-x], i]',
    ],
    icon: Zap,
  },
  {
    id: 'bug_hunt',
    title: 'CYBER SABOTAGE',
    subtitle: 'Hack Rival Screen · EMP & Firewall spells',
    tag: 'TACTICAL',
    cta: 'Play Sabotage',
    accent: 'from-rose-500/20 via-slate-900 to-[#0b0e14] border-rose-400/25',
    codeSnippet: [
      '// EMP pulse: 8s blackout',
      'if (testsPassed >= 2) {',
      '  triggerEMP(rivalSocket);',
      '  lockAutocomplete(8000);',
      '}',
    ],
    icon: ShieldAlert,
  },
  {
    id: 'web_clash',
    title: 'ENERGY CLASH',
    subtitle: 'Tug-of-War Beam · Shatter rival core',
    tag: 'OVERDRIVE',
    cta: 'Play Energy Clash',
    accent: 'from-amber-500/20 via-slate-900 to-[#0b0e14] border-amber-400/25',
    codeSnippet: [
      'core.charge += passRate * 25;',
      'if (core.charge >= 100) {',
      '  emitOverdriveVictory();',
      '  awardElo(+24);',
      '}',
    ],
    icon: Swords,
  },
];

const TIME_OPTIONS = [
  { label: '10 min', secs: 600 },
  { label: '5 min', secs: 300 },
  { label: '3 min', secs: 180 },
];

const LANG_OPTIONS = [
  { id: 'python', label: 'Python' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'fullstack', label: 'Web' },
] as const;

/**
 * Chess.com-inspired KΛ ARENA Command Hub in Kollabrix's dark-obsidian theme:
 * - Left Sidebar: KΛ ARENA brand, Play, Challenges, Leaderboard, History, User Profile
 * - Top User Strip: Avatar + Callsign + ELO + Day Streak
 * - Main 4-Col Card: Play Online controls + CODE STRIKE / CYBER SABOTAGE / ENERGY CLASH cards
 * - Bottom Grid: Match History + Daily Coding Puzzle
 */
export function ArenaLobby({ engine, onOpenJoinModal }: ArenaLobbyProps) {
  const [activeModal, setActiveModal] = useState<WarRoomModalType>(null);
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [invitedFriend, setInvitedFriend] = useState<InvitedFriendStage | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const ownName = mounted
    ? engine.playerName || (engine.userId ? 'CONTENDER' : 'GUEST_01')
    : 'CONTENDER';
  const avatarUrl = getAvatarImageUrl(engine.selectedAvatarId, engine.customAvatarUrl);
  const selectedMins = Math.round((engine.timeLimit || 300) / 60);

  const launchMode = (modeId: CombatModeId) => {
    engine.setCombatMode(modeId);
    if (engine.teamSize === '1v1') {
      engine.launchInstantMatch(false);
    } else {
      engine.createCustomRoom();
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#07090d] text-zinc-100 flex flex-col lg:flex-row">
      {/* LEFT SIDEBAR (Chess.com style, Kollabrix obsidian theme — no promo banners) */}
      <aside className="w-full lg:w-56 shrink-0 bg-[#0b0e14] border-b lg:border-b-0 lg:border-r border-white/10 flex lg:flex-col justify-between px-4 py-3 lg:p-4 gap-3">
        <div className="flex lg:flex-col items-center lg:items-stretch gap-3 lg:gap-5 w-full">
          {/* Brand: KΛ ARENA */}
          <button
            type="button"
            onClick={engine.onClose}
            title="Return to Kollabrix Home"
            className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
              <svg viewBox="0 0 28 28" className="w-4 h-4 text-white" fill="none">
                <path d="M14 2L25 25H19.4L14 13.2L8.6 25H3L14 2Z" fill="currentColor" />
              </svg>
            </div>
            <span className="font-heading text-sm font-black tracking-[0.16em] text-white group-hover:text-cyan-200 transition-colors">
              KΛ ARENA
            </span>
          </button>

          {/* Primary Nav */}
          <nav className="flex lg:flex-col gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeModal === null
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Swords className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Play</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('challenges')}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Terminal className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Challenges</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('leaderboard')}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>Leaderboard</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('history')}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <History className="w-4 h-4 text-violet-400 shrink-0" />
              <span>History</span>
            </button>
          </nav>
        </div>

        {/* Bottom User Profile Button */}
        <button
          type="button"
          onClick={() => setShowIdentityModal(true)}
          className="hidden lg:flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-colors cursor-pointer text-left"
        >
          <img
            src={avatarUrl}
            alt={ownName}
            className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-mono font-bold text-white truncate">{ownName}</div>
            <div className="text-[10px] font-mono text-zinc-400 truncate">
              {engine.stats.elo} ELO
            </div>
          </div>
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0 px-4 sm:px-8 py-6 max-w-6xl mx-auto w-full space-y-6">
        {/* TOP PLAYER HEADER STRIP (Matches Chess.com user + streak bar) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowIdentityModal(true)}
            className="flex items-center gap-3 group cursor-pointer text-left"
          >
            <img
              src={avatarUrl}
              alt={ownName}
              className="w-10 h-10 rounded-lg object-cover border border-white/20 group-hover:border-cyan-400/60 transition-colors"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-bold text-white group-hover:text-cyan-200 transition-colors">
                  {ownName}
                </span>
                {engine.binaryUid && (
                  <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-cyan-200">
                    ID:{engine.binaryUid}
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-zinc-400">
                {engine.stats.tier} · {engine.stats.elo} ELO
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0d1016] border border-white/10 text-xs font-semibold text-zinc-200">
            <Flame className="w-4 h-4 text-amber-400" />
            <span>{engine.stats.winStreak || 0} Day Streak</span>
          </div>
        </div>

        {/* MAIN CHESS.COM-STYLE PLAY CARD */}
        <section className="rounded-2xl bg-[#0d1016] border border-white/10 p-4 sm:p-5 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT CONTROL COLUMN (Time Controls + Start Game + Mode Buttons) */}
            <div className="lg:col-span-3 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-200">Play Online</span>
                  <select
                    value={engine.algoLanguage}
                    onChange={(e) => engine.setAlgoLanguage(e.target.value as any)}
                    aria-label="Select coding language"
                    className="bg-[#151922] border border-white/15 rounded-md px-2 py-1 text-[11px] font-mono text-zinc-200 focus:outline-none cursor-pointer"
                  >
                    {LANG_OPTIONS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Time Controls (10 min | 5 min | 3 min) */}
                <div className="grid grid-cols-3 gap-1.5">
                  {TIME_OPTIONS.map((t) => {
                    const active = selectedMins === Math.round(t.secs / 60);
                    return (
                      <button
                        key={t.secs}
                        type="button"
                        onClick={() => engine.setTimeLimit(t.secs)}
                        className={`py-2 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-white/15 border-emerald-400/70 text-white'
                            : 'bg-[#151922] border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                {/* Primary CTA: Start Duel */}
                <button
                  type="button"
                  onClick={() => engine.launchInstantMatch(false)}
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-heading text-sm font-black tracking-wide transition-colors cursor-pointer shadow-[0_6px_20px_rgba(16,185,129,0.28)]"
                >
                  Start Duel
                </button>
              </div>

              {/* Secondary Chess.com-style action stack */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => engine.launchInstantMatch(false)}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#151922] hover:bg-[#1b202b] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Play Online</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('leaderboard')}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#151922] hover:bg-[#1b202b] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span>Tournaments</span>
                </button>

                <button
                  type="button"
                  onClick={() => engine.launchInstantMatch(true)}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#151922] hover:bg-[#1b202b] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-violet-400" />
                  <span>Play Bots</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('invite')}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#151922] hover:bg-[#1b202b] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{invitedFriend ? `VS ${invitedFriend.name}` : 'Play a Friend'}</span>
                </button>
              </div>
            </div>

            {/* RIGHT 3 MODE CARDS: CODE STRIKE, CYBER SABOTAGE, ENERGY CLASH */}
            <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {MODE_CARDS.map((mode) => {
                const Icon = mode.icon;
                const isSelected = engine.combatMode === mode.id;
                return (
                  <div
                    key={mode.id}
                    className={`rounded-xl bg-[#11151d] border p-3 flex flex-col justify-between gap-3 transition-all ${
                      isSelected ? 'border-white/35 ring-1 ring-white/15' : 'border-white/10'
                    }`}
                  >
                    {/* Visual Code-Board Preview */}
                    <div
                      className={`aspect-square w-full rounded-lg bg-gradient-to-br ${mode.accent} border p-3.5 flex flex-col justify-between overflow-hidden`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded bg-black/50 border border-white/10 font-mono text-[9.5px] font-bold text-zinc-200 tracking-wider">
                          {mode.tag}
                        </span>
                        <Icon className="w-4 h-4 text-zinc-200" />
                      </div>

                      <pre className="font-mono text-[10.5px] leading-relaxed text-zinc-200/90 overflow-hidden select-text">
                        {mode.codeSnippet.join('\n')}
                      </pre>

                      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                        <span>{engine.algoLanguage.toUpperCase()}</span>
                        <span>{selectedMins}m</span>
                      </div>
                    </div>

                    {/* Title & CTA */}
                    <div className="space-y-2.5">
                      <div>
                        <h3 className="text-xs font-heading font-extrabold tracking-wide text-white flex items-center gap-1.5">
                          <Icon className="w-3.5 h-3.5 text-zinc-300" />
                          <span>{mode.title}</span>
                        </h3>
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {mode.subtitle}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => launchMode(mode.id)}
                        className="w-full py-2.5 rounded-lg bg-[#1d222d] hover:bg-[#262c3a] border border-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
                      >
                        {mode.cta}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* BOTTOM GRID: MATCH HISTORY + DAILY CHALLENGE (Matches Chess.com bottom row) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Match History */}
          <div className="lg:col-span-8 rounded-2xl bg-[#0d1016] border border-white/10 p-5 flex flex-col justify-between min-h-[200px]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Game History</h2>
              <button
                type="button"
                onClick={() => setActiveModal('history')}
                className="text-xs font-mono text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-1.5">
              <Swords className="w-6 h-6 text-zinc-500" />
              <p className="text-xs font-semibold text-zinc-300">No Game History</p>
              <p className="text-[11px] text-zinc-500">
                Completed coding duels will appear here
              </p>
            </div>
          </div>

          {/* Daily Challenge */}
          <div className="lg:col-span-4 rounded-2xl bg-[#0d1016] border border-white/10 p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Daily Challenge</h2>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 font-mono text-[10px] font-bold text-emerald-300">
                +25 XP
              </span>
            </div>

            <div className="rounded-xl bg-[#11151d] border border-white/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>{engine.activeQuestion.difficulty || 'Medium'}</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {selectedMins}m
                </span>
              </div>
              <p className="text-sm font-bold text-white line-clamp-2">
                {engine.activeQuestion.title || 'Two Sum — Fast Hash Lookup'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal('challenges')}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Solve Daily</span>
            </button>
          </div>
        </section>
      </main>

      {/* Modals */}
      <ArenaWarRoomModals
        engine={engine}
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        youName={ownName}
        youUidLabel={engine.binaryUid ? `ID:${engine.binaryUid}` : `${engine.stats.elo} ELO`}
        invitedFriend={invitedFriend}
        onInviteFriend={setInvitedFriend}
        onStartDuelNow={() => engine.launchInstantMatch(false)}
      />
      {showIdentityModal && (
        <ArenaIdentitySetupModal
          initialCallsign={engine.playerName}
          initialAvatarId={engine.selectedAvatarId}
          initialCustomUrl={engine.customAvatarUrl}
          binaryUid={engine.binaryUid}
          isFirstEntry={false}
          isGuest={engine.isGuest}
          userId={engine.userId}
          onOpenAuth={engine.openAuthForArena}
          onConfirm={async (name, avId, custom) => {
            const res = await engine.saveGamerIdentity(name, avId, custom);
            if (!res || res.ok) setShowIdentityModal(false);
            return res;
          }}
          onCancel={() => setShowIdentityModal(false)}
        />
      )}
    </div>
  );
}
