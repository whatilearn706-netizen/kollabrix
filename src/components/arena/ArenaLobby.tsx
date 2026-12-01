'use client';

import React, { useEffect, useState } from 'react';
import {
  Bot,
  ChevronRight,
  Code2,
  Flame,
  History,
  ShieldAlert,
  Swords,
  Terminal,
  Trophy,
  UserPlus,
  Zap,
} from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import { ArenaIdentitySetupModal } from './ArenaIdentitySetupModal';
import { ArenaWarRoomModals, type WarRoomModalType } from './ArenaWarRoomModals';
import { CodeStrikeInteractiveBoard } from './CodeStrikeInteractiveBoard';
import { ArenaDailyPuzzleCard, ModeVisualMiniBoard } from './ArenaModeMiniBoards';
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
  cta: string;
  hoverBorder: string;
  ctaHover: string;
  iconColor: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'blitz',
    title: '1V1 CODE DUEL',
    subtitle: 'Head-to-Head · Fastest AC wins',
    cta: 'Play 1v1 Duel',
    hoverBorder:
      'hover:border-cyan-400/70 hover:shadow-[0_16px_42px_rgba(0,0,0,0.55),0_0_36px_rgba(34,211,238,0.24)]',
    ctaHover:
      'group-hover:from-cyan-400 group-hover:to-emerald-400 group-hover:text-slate-950 group-hover:border-cyan-300',
    iconColor: 'text-cyan-400',
    icon: Zap,
  },
  {
    id: 'bug_hunt',
    title: 'CYBER SABOTAGE',
    subtitle: 'Tactical Duel · EMP & Shield spells',
    cta: 'Play Sabotage',
    hoverBorder:
      'hover:border-rose-400/70 hover:shadow-[0_16px_42px_rgba(0,0,0,0.55),0_0_36px_rgba(244,63,94,0.24)]',
    ctaHover:
      'group-hover:from-rose-500 group-hover:to-violet-500 group-hover:text-white group-hover:border-rose-300',
    iconColor: 'text-rose-400',
    icon: ShieldAlert,
  },
  {
    id: 'web_clash',
    title: 'ENERGY CLASH',
    subtitle: 'Tug-of-War Beam · +24 ELO Clash',
    cta: 'Play Energy Clash',
    hoverBorder:
      'hover:border-amber-400/70 hover:shadow-[0_16px_42px_rgba(0,0,0,0.55),0_0_36px_rgba(251,191,36,0.24)]',
    ctaHover:
      'group-hover:from-amber-400 group-hover:to-yellow-400 group-hover:text-slate-950 group-hover:border-amber-200',
    iconColor: 'text-amber-400',
    icon: Swords,
  },
];

const TIME_OPTIONS = [
  { label: '10 min', secs: 600 },
  { label: '5 min', secs: 300 },
  { label: '3 min', secs: 180 },
];

/**
 * KΛ ARENA Command Hub:
 * - Layered Midnight-Slate (#090D16 -> #111827 -> #182235) + top-edge sheen + ambient glow
 * - High-contrast Visual Coding Mini-Boards + Playable Daily Code Puzzle Card
 * - Chunky 3D tactile buttons with solid colorful icon badges
 */
export function ArenaLobby({ engine }: ArenaLobbyProps) {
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
    if (
      engine.teamSize === '1v1' ||
      modeId === 'blitz' ||
      modeId === 'bug_hunt' ||
      modeId === 'web_clash'
    ) {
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
    <div className="relative min-h-screen w-full bg-[#090D16] text-zinc-100 flex flex-col lg:flex-row overflow-x-hidden">
      {/* Subtle Ambient Midnight Aurora */}
      <div className="pointer-events-none fixed -top-32 left-1/3 w-[620px] h-[320px] rounded-full bg-emerald-500/[0.08] blur-[120px]" />
      <div className="pointer-events-none fixed top-24 right-12 w-[460px] h-[280px] rounded-full bg-cyan-500/[0.08] blur-[120px]" />

      {/* LEFT SIDEBAR: Elevated Midnight-Slate */}
      <aside className="relative z-10 w-full lg:w-60 shrink-0 bg-[#0D1320] border-b lg:border-b-0 lg:border-r border-white/12 flex lg:flex-col justify-between px-4 py-3 lg:p-4 gap-3">
        <div className="flex lg:flex-col items-center lg:items-stretch gap-3 lg:gap-6 w-full">
          {/* Brand: KΛ ARENA */}
          <button
            type="button"
            onClick={engine.onClose}
            title="Return to Kollabrix Home"
            className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400/25 via-cyan-500/20 to-[#182235] border border-emerald-400/40 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.2)]">
              <svg viewBox="0 0 28 28" className="w-5 h-5 text-emerald-300" fill="none">
                <path d="M14 2L25 25H19.4L14 13.2L8.6 25H3L14 2Z" fill="currentColor" />
              </svg>
            </div>
            <div>
              <span
                className="block text-xl font-black tracking-tight text-white group-hover:text-emerald-300 transition-colors leading-none"
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              >
                KΛ ARENA
              </span>
              <span className="hidden lg:block text-[10px] font-bold uppercase tracking-widest text-cyan-300/80 mt-0.5">
                Coding Battles
              </span>
            </div>
          </button>

          {/* Primary Nav with Colorful Solid Icon Badges */}
          <nav className="flex lg:flex-col gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[15px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeModal === null
                  ? 'bg-[#1A2438] text-white border border-white/15 border-t-white/25 shadow-[0_3px_0_#090D16]'
                  : 'text-slate-300 hover:text-white hover:bg-[#141C2E]'
              }`}
            >
              <span className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center shrink-0">
                <Swords className="w-4 h-4 text-emerald-300" />
              </span>
              <span>Play</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('challenges')}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-300 hover:text-white hover:bg-[#141C2E] transition-all cursor-pointer whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-400/35 flex items-center justify-center shrink-0">
                <Terminal className="w-4 h-4 text-amber-300" />
              </span>
              <span>Challenges</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('leaderboard')}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-300 hover:text-white hover:bg-[#141C2E] transition-all cursor-pointer whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/35 flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4 text-cyan-300" />
              </span>
              <span>Leaderboard</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('history')}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[15px] font-bold text-slate-300 hover:text-white hover:bg-[#141C2E] transition-all cursor-pointer whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-lg bg-violet-500/20 border border-violet-400/35 flex items-center justify-center shrink-0">
                <History className="w-4 h-4 text-violet-300" />
              </span>
              <span>History</span>
            </button>
          </nav>
        </div>

        {/* Bottom User Profile Button */}
        <button
          type="button"
          onClick={() => setShowIdentityModal(true)}
          className="hidden lg:flex items-center gap-2.5 p-2.5 rounded-xl bg-[#151E30] hover:bg-[#1B273D] border border-white/12 border-t-white/20 shadow-[0_3px_0_#080B12] transition-all cursor-pointer text-left"
        >
          <img
            src={avatarUrl}
            alt={ownName}
            className="w-9 h-9 rounded-lg object-cover border border-cyan-400/30 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold text-white truncate">{ownName}</div>
            <div className="text-[11px] font-semibold text-emerald-300 truncate">
              {engine.stats.elo} ELO
            </div>
          </div>
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="relative z-10 flex-1 min-w-0 px-4 sm:px-7 py-4 max-w-6xl mx-auto w-full space-y-4">
        {/* TOP PLAYER HEADER STRIP + CODING BATTLE IDENTITY PILL */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowIdentityModal(true)}
            className="flex items-center gap-3.5 group cursor-pointer text-left"
          >
            <img
              src={avatarUrl}
              alt={ownName}
              className="w-11 h-11 rounded-xl object-cover border-2 border-cyan-400/40 group-hover:border-emerald-400 transition-colors shadow-[0_0_20px_rgba(34,211,238,0.2)]"
            />
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="text-lg font-extrabold text-white group-hover:text-emerald-300 transition-colors"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  {ownName}
                </span>
                {engine.binaryUid && (
                  <span className="px-2 py-0.5 rounded-md bg-[#182235] border border-white/15 text-[10px] font-bold text-cyan-200">
                    ID:{engine.binaryUid}
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-slate-300">
                <span className="text-amber-300 font-bold">{engine.stats.tier}</span> ·{' '}
                {engine.stats.elo} ELO
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#131C2E] border border-cyan-400/30 text-xs font-bold text-cyan-200">
              <Code2 className="w-4 h-4 text-cyan-400" />
              <span>1v1 Live Coding Arena</span>
            </div>

            <div
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#141D2F] border border-amber-400/30 border-t-amber-300/45 text-sm font-extrabold text-white shadow-[0_3px_0_#090D16]"
              style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
            >
              <Flame className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span>{engine.stats.winStreak || 0} Day Streak</span>
            </div>
          </div>
        </div>

        {/* MAIN HUB CARD: LAYERED MIDNIGHT-SLATE (#111827) + TOP SHEEN + AMBIENT GLOW */}
        <section className="relative rounded-2xl bg-[#111827] border border-white/15 border-t-white/25 p-4 sm:p-5 shadow-[0_28px_80px_rgba(0,0,0,0.68),0_0_70px_rgba(16,185,129,0.11)] overflow-hidden">
          <div className="pointer-events-none absolute -top-24 left-1/4 w-[440px] h-52 rounded-full bg-emerald-500/12 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 right-1/4 w-[420px] h-52 rounded-full bg-cyan-500/10 blur-3xl" />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT CONTROL COLUMN: LIVE INDICATOR + TIME + 3D TACTILE BUTTONS */}
            <div className="lg:col-span-3 flex flex-col justify-between gap-3.5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className="text-base font-extrabold text-white"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    Play Online
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-[11px] font-extrabold text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.28)]">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    LIVE ARENA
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
                        className={`py-2.5 rounded-xl text-sm font-extrabold border transition-all cursor-pointer ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-[0_3px_0_#065F46,0_0_18px_rgba(16,185,129,0.3)]'
                            : 'bg-[#1A2234] border-white/12 border-t-white/20 text-slate-300 hover:text-white hover:bg-[#212B42] shadow-[0_3px_0_#0A0F1A]'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                {/* #1 Eye Magnet: Vibrant Emerald 3D Start Duel Button */}
                <button
                  type="button"
                  onClick={() => launchMode(engine.combatMode || 'blitz')}
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-b from-emerald-300 via-emerald-400 to-emerald-500 hover:from-emerald-200 hover:via-emerald-300 hover:to-emerald-400 text-slate-950 text-lg font-black tracking-tight inline-flex items-center justify-center gap-2 transition-all cursor-pointer border-t border-white/60 shadow-[0_5px_0_#047857,0_14px_34px_rgba(16,185,129,0.48)] active:translate-y-[3px] active:shadow-[0_2px_0_#047857]"
                >
                  <Zap className="w-5 h-5 fill-slate-950" />
                  <span>Start Duel</span>
                </button>
              </div>

              {/* Chunky Tactile 3D Secondary Buttons + Solid Colorful Icon Badges */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => launchMode(engine.combatMode || 'blitz')}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#1A2234] hover:bg-[#222D45] border border-white/12 border-t-white/25 text-sm font-extrabold text-white flex items-center gap-3 transition-all cursor-pointer shadow-[0_4px_0_#0A0F1A] active:translate-y-[2px] active:shadow-[0_2px_0_#0A0F1A]"
                >
                  <span className="w-7 h-7 rounded-lg bg-emerald-500/25 border border-emerald-400/45 flex items-center justify-center shrink-0">
                    <Zap className="w-4 h-4 text-emerald-300 fill-emerald-300" />
                  </span>
                  <span>Play Online</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('leaderboard')}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#1A2234] hover:bg-[#222D45] border border-white/12 border-t-white/25 text-sm font-extrabold text-white flex items-center gap-3 transition-all cursor-pointer shadow-[0_4px_0_#0A0F1A] active:translate-y-[2px] active:shadow-[0_2px_0_#0A0F1A]"
                >
                  <span className="w-7 h-7 rounded-lg bg-amber-500/25 border border-amber-400/45 flex items-center justify-center shrink-0">
                    <Trophy className="w-4 h-4 text-amber-300" />
                  </span>
                  <span>Tournaments</span>
                </button>

                <button
                  type="button"
                  onClick={() => engine.launchInstantMatch(true)}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#1A2234] hover:bg-[#222D45] border border-white/12 border-t-white/25 text-sm font-extrabold text-white flex items-center gap-3 transition-all cursor-pointer shadow-[0_4px_0_#0A0F1A] active:translate-y-[2px] active:shadow-[0_2px_0_#0A0F1A]"
                >
                  <span className="w-7 h-7 rounded-lg bg-violet-500/25 border border-violet-400/45 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-violet-300" />
                  </span>
                  <span>Play Bots</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('invite')}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#1A2234] hover:bg-[#222D45] border border-white/12 border-t-white/25 text-sm font-extrabold text-white flex items-center gap-3 transition-all cursor-pointer shadow-[0_4px_0_#0A0F1A] active:translate-y-[2px] active:shadow-[0_2px_0_#0A0F1A]"
                >
                  <span className="w-7 h-7 rounded-lg bg-cyan-500/25 border border-cyan-400/45 flex items-center justify-center shrink-0">
                    <UserPlus className="w-4 h-4 text-cyan-300" />
                  </span>
                  <span className="truncate">
                    {invitedFriend ? `VS ${invitedFriend.name}` : 'Play a Friend'}
                  </span>
                </button>
              </div>
            </div>

            {/* RIGHT 3 HIGH-CONTRAST VISUAL CODING MINI-BOARDS */}
            <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {MODE_CARDS.map((mode) => {
                const Icon = mode.icon;
                const isSelected = engine.combatMode === mode.id;
                return (
                  <div
                    key={mode.id}
                    onClick={() => launchMode(mode.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') launchMode(mode.id);
                    }}
                    className={`group rounded-2xl bg-[#182235] hover:bg-[#1E2A40] border border-t-white/25 p-3 flex flex-col justify-between gap-3.5 transition-all duration-200 hover:-translate-y-1 cursor-pointer ${
                      mode.hoverBorder
                    } ${
                      isSelected
                        ? 'border-cyan-400/55 ring-1 ring-cyan-400/25 shadow-[0_14px_38px_rgba(0,0,0,0.5),0_0_28px_rgba(34,211,238,0.16)]'
                        : 'border-white/15 shadow-[0_12px_30px_rgba(0,0,0,0.42)]'
                    }`}
                  >
                    {/* High-Contrast Playable-Looking Coding Mini-Board */}
                    <ModeVisualMiniBoard
                      modeId={mode.id}
                      langLabel={engine.algoLanguage.toUpperCase()}
                      selectedMins={selectedMins}
                    />

                    {/* Title & Chunky 3D CTA */}
                    <div className="space-y-2.5">
                      <div>
                        <h3
                          className="text-[15px] font-black tracking-tight text-white flex items-center gap-1.5"
                          style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                        >
                          <Icon className={`w-4 h-4 ${mode.iconColor} shrink-0`} />
                          <span>{mode.title}</span>
                        </h3>
                        <p className="text-xs font-medium text-slate-300 truncate mt-0.5">
                          {mode.subtitle}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          launchMode(mode.id);
                        }}
                        style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                        className={`w-full py-2.5 rounded-xl bg-gradient-to-b from-[#25324D] to-[#1C263B] border border-white/15 border-t-white/25 text-xs font-extrabold text-white transition-all cursor-pointer shadow-[0_4px_0_#0B101B] active:translate-y-[2px] ${mode.ctaHover}`}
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

        {/* BOTTOM GRID: MATCH HISTORY + PLAYABLE DAILY CODE PUZZLE */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Match History Card */}
          <div className="lg:col-span-8 rounded-2xl bg-[#111827] border border-white/15 border-t-white/25 p-5 flex flex-col justify-between min-h-[220px] shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between">
              <h2
                className="text-base font-extrabold text-white flex items-center gap-2"
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              >
                <History className="w-4 h-4 text-violet-400" />
                <span>Recent Coding Duels</span>
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal('history')}
                className="text-xs font-bold text-cyan-300 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#182235] border border-cyan-400/30 flex items-center justify-center shadow-[0_0_24px_rgba(34,211,238,0.15)]">
                <Swords className="w-6 h-6 text-cyan-300" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-white">No Ranked Duels Yet</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Your 1v1 solutions, runtime speed, and ELO gains appear here after every match.
                </p>
              </div>
              <button
                type="button"
                onClick={() => launchMode('blitz')}
                className="mt-1 px-4 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs font-extrabold text-emerald-300 transition-colors cursor-pointer"
              >
                Play First 1v1 Duel →
              </button>
            </div>
          </div>

          {/* Playable Daily Code Puzzle Card */}
          <ArenaDailyPuzzleCard
            title={engine.activeQuestion.title || 'Two Sum — Fast Hash Lookup'}
            difficulty={engine.activeQuestion.difficulty || 'Medium'}
            selectedMins={selectedMins}
            onSolveDaily={() => setActiveModal('challenges')}
          />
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
        onStartDuelNow={() => launchMode(engine.combatMode || 'blitz')}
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
