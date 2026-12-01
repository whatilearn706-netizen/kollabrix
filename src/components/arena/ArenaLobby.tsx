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
import { CodeStrikeInteractiveBoard } from './CodeStrikeInteractiveBoard';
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
    title: '1V1 CODE DUEL',
    subtitle: 'Head-to-Head 1v1 Coding · Fastest AC wins',
    tag: '1v1 RANKED',
    cta: 'Play 1v1 Duel',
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
  const [activeBoardMode, setActiveBoardMode] = useState<CombatModeId | null>(null);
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
    if (engine.teamSize === '1v1' || modeId === 'blitz' || modeId === 'bug_hunt' || modeId === 'web_clash') {
      setActiveBoardMode(modeId);
      return;
    }
    engine.createCustomRoom();
  };

  if (activeBoardMode) {
    return (
      <CodeStrikeInteractiveBoard
        combatMode={activeBoardMode}
        playerName={ownName}
        avatarUrl={avatarUrl}
        elo={engine.stats.elo}
        timeLimit={engine.timeLimit}
        difficulty={engine.difficulty}
        algoLanguage={engine.algoLanguage}
        inlineSearching={engine.inlineSearching}
        faceOffStatus={engine.faceOffStatus}
        countdownNum={engine.countdownNum}
        rivalProfile={engine.rivalProfile}
        onChangeTime={(secs) => engine.setTimeLimit(secs)}
        onChangeDifficulty={(diff) => engine.selectDifficulty(diff)}
        onChangeLanguage={(lang) => engine.selectStackLanguage(lang)}
        onBack={() => setActiveBoardMode(null)}
        onLaunchLiveDuel={() => engine.launchInstantMatch(false, true)}
        onCancelSearch={() => engine.cancelInlineMatchmaking()}
      />
    );
  }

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
            <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
              <svg viewBox="0 0 28 28" className="w-5 h-5 text-white" fill="none">
                <path d="M14 2L25 25H19.4L14 13.2L8.6 25H3L14 2Z" fill="currentColor" />
              </svg>
            </div>
            <span
              className="text-xl font-black tracking-tight text-white group-hover:text-emerald-300 transition-colors"
              style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
            >
              KΛ ARENA
            </span>
          </button>

          {/* Primary Nav */}
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[15px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeModal === null
                  ? 'bg-white/10 text-white border border-white/15'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Swords className="w-4.5 h-4.5 text-emerald-400 shrink-0" />
              <span>Play</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('challenges')}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[15px] font-bold text-zinc-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Terminal className="w-4.5 h-4.5 text-amber-400 shrink-0" />
              <span>Challenges</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('leaderboard')}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[15px] font-bold text-zinc-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4.5 h-4.5 text-cyan-400 shrink-0" />
              <span>Leaderboard</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('history')}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[15px] font-bold text-zinc-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <History className="w-4.5 h-4.5 text-violet-400 shrink-0" />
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
            <div className="text-xs font-bold text-white truncate">{ownName}</div>
            <div className="text-[11px] font-medium text-zinc-400 truncate">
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
                <span
                  className="text-base sm:text-lg font-extrabold text-white group-hover:text-emerald-300 transition-colors"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  {ownName}
                </span>
                {engine.binaryUid && (
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-zinc-200">
                    ID:{engine.binaryUid}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-zinc-400">
                {engine.stats.tier} · {engine.stats.elo} ELO
              </p>
            </div>
          </button>

          <div
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#0d1016] border border-white/10 text-sm font-extrabold text-zinc-100"
            style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
          >
            <Flame className="w-4 h-4 text-amber-400" />
            <span>{engine.stats.winStreak || 0} Day Streak</span>
          </div>
        </div>

        {/* MAIN CHESS.COM-STYLE PLAY CARD WITH OBSIDIAN GLOW */}
        <section className="relative rounded-2xl bg-[#10141d] border border-white/15 p-4 sm:p-5 shadow-[0_24px_70px_rgba(0,0,0,0.65),0_0_60px_rgba(16,185,129,0.06)] overflow-hidden">
          <div className="pointer-events-none absolute -top-24 left-1/3 w-96 h-48 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT CONTROL COLUMN (Time Controls + Start Duel + Mode Buttons, no language dropdown) */}
            <div className="lg:col-span-3 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className="text-base font-extrabold text-white"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    Play Online
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-300">
                    LIVE
                  </span>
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
                        className={`py-2.5 rounded-lg text-sm font-bold border transition-all cursor-pointer ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-400/75 text-white shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                            : 'bg-[#171c28] border-white/10 text-zinc-300 hover:text-white hover:border-white/25'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                {/* Primary CTA: Tactile Glowing Start Duel */}
                <button
                  type="button"
                  onClick={() => launchMode(engine.combatMode || 'blitz')}
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 text-slate-950 text-lg font-extrabold tracking-tight transition-all cursor-pointer shadow-[0_4px_0_#047857,0_10px_28px_rgba(16,185,129,0.42)] active:translate-y-[2px] active:shadow-[0_2px_0_#047857]"
                >
                  Start Duel
                </button>
              </div>

              {/* Secondary Chess.com-style action stack */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => launchMode(engine.combatMode || 'blitz')}
                  className="w-full py-3 px-3 rounded-xl bg-[#151922] hover:bg-[#1b202b] border border-white/10 text-sm font-bold text-zinc-100 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-cyan-400" />
                  <span>Play Online</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('leaderboard')}
                  className="w-full py-3 px-3 rounded-xl bg-[#151922] hover:bg-[#1b202b] border border-white/10 text-sm font-bold text-zinc-100 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>Tournaments</span>
                </button>

                <button
                  type="button"
                  onClick={() => engine.launchInstantMatch(true)}
                  className="w-full py-3 px-3 rounded-xl bg-[#151922] hover:bg-[#1b202b] border border-white/10 text-sm font-bold text-zinc-100 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Bot className="w-4 h-4 text-violet-400" />
                  <span>Play Bots</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('invite')}
                  className="w-full py-3 px-3 rounded-xl bg-[#151922] hover:bg-[#1b202b] border border-white/10 text-sm font-bold text-zinc-100 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-emerald-400" />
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
                    className={`group rounded-xl bg-[#141923] hover:bg-[#181f2c] border p-3 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 ${
                      isSelected
                        ? 'border-white/35 ring-1 ring-white/15 shadow-[0_0_32px_rgba(34,211,238,0.14)]'
                        : 'border-white/10 hover:border-white/25 hover:shadow-[0_12px_32px_rgba(0,0,0,0.45)]'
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
                        <h3
                          className="text-sm font-extrabold tracking-tight text-white flex items-center gap-1.5"
                          style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                        >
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
                        style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                        className="w-full py-2.5 rounded-lg bg-[#1f2633] hover:bg-[#2a3344] border border-white/15 group-hover:border-white/30 text-xs font-extrabold text-white transition-all cursor-pointer shadow-[0_3px_0_rgba(0,0,0,0.45)]"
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
              <h2
                className="text-base font-extrabold text-white"
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              >
                Game History
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal('history')}
                className="text-xs font-semibold text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-1.5">
              <Swords className="w-6 h-6 text-zinc-500" />
              <p className="text-xs font-bold text-zinc-300">No Game History</p>
              <p className="text-[11px] text-zinc-500">
                Completed coding duels will appear here
              </p>
            </div>
          </div>

          {/* Daily Challenge */}
          <div className="lg:col-span-4 rounded-2xl bg-[#0d1016] border border-white/10 p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <h2
                className="text-base font-extrabold text-white"
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              >
                Daily Challenge
              </h2>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-300">
                +25 XP
              </span>
            </div>

            <div className="rounded-xl bg-[#11151d] border border-white/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                <span className="capitalize">{engine.activeQuestion.difficulty || 'Medium'}</span>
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
              style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-extrabold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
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
