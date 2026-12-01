'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  Bell,
  History,
  Home,
  Link2,
  Loader2,
  Play,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useArenaEngine } from './useArenaEngine';
import { ArenaFirstTimeOnboarding } from './ArenaFirstTimeOnboarding';
import { ArenaProfileView } from './ArenaProfileView';
import { ArenaWarRoomModals, type WarRoomModalType } from './ArenaWarRoomModals';
import { CodeStrikeInteractiveBoard } from './CodeStrikeInteractiveBoard';
import {
  DailyCodePuzzleStage,
  getDivisionInfo,
  RankShieldEmblem,
  StreakVectorIcon,
} from './ArenaRankEmblems';
import { type InvitedFriendStage } from './ArenaRightFriendsWing';
import { KA_SIGNATURE_AVATAR, type CombatModeId } from './arenaTypes';

interface ArenaLobbyProps {
  engine: ReturnType<typeof useArenaEngine>;
  onOpenJoinModal?: () => void;
}

function getAvatarImageUrl(_avatarId?: string, customUrl?: string): string {
  if (customUrl && customUrl.trim()) return customUrl.trim();
  return KA_SIGNATURE_AVATAR;
}

function formatRelativeDuelTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString();
}

function formatArenaLabel(arena?: string): string {
  if (arena === 'bug_hunt') return 'Bug Hunt';
  if (arena === 'web_dev' || arena === 'web_clash') return 'Web Clash';
  return '1v1 Code Duel';
}

interface ModeCardConfig {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  image: string;
  onSelect: () => void;
}

/**
 * Kollabrix Arena Game Client Shell:
 * - Disciplined matte obsidian + cold electric cyan/blue visual system
 * - Clean 4-item navigation (Home, Challenges, Leaderboard, Play a Friend)
 * - Rank Progression & Quick-Queue Header replacing marketing copy
 * - Cohesive 3D mode cards with custom artwork and zero repetitive CTA clutter
 */
export function ArenaLobby({ engine }: ArenaLobbyProps) {
  const [activeModal, setActiveModal] = useState<WarRoomModalType>(null);
  const [showProfileView, setShowProfileView] = useState(false);
  const [activeBoardMode, setActiveBoardMode] = useState<CombatModeId | null>(null);
  const [invitedFriend, setInvitedFriend] = useState<InvitedFriendStage | null>(null);
  const [mounted, setMounted] = useState(false);
  const [showFirstTimeOnboarding, setShowFirstTimeOnboarding] = useState(false);
  const [heroFriendOpen, setHeroFriendOpen] = useState(false);
  const [sidebarFriendOpen, setSidebarFriendOpen] = useState(false);
  const [friendCodeInput, setFriendCodeInput] = useState('');

  const onboardingKey = `kollabrix_arena_onboarded_v1_${engine.userId || 'guest'}`;

  useEffect(() => {
    setMounted(true);
    try {
      const done = window.localStorage.getItem(onboardingKey) === '1';
      setShowFirstTimeOnboarding(!done);
    } catch {
      setShowFirstTimeOnboarding(false);
    }
  }, [onboardingKey]);

  const ownName = mounted
    ? engine.playerName || (engine.userId ? 'goyalmayank142' : 'GUEST_01')
    : 'goyalmayank142';
  const avatarUrl = getAvatarImageUrl(engine.selectedAvatarId, engine.customAvatarUrl);
  const selectedMins = Math.round((engine.timeLimit || 300) / 60);
  const division = getDivisionInfo(engine.stats.elo);

  const toggleWebTag = (tag: string) => {
    const current = engine.webTags || ['html', 'css', 'javascript'];
    if (current.includes(tag)) {
      if (current.length <= 1) return;
      engine.setWebTags(current.filter((t) => t !== tag));
    } else {
      engine.setWebTags([...current, tag]);
    }
  };

  const launchMode = (modeId: CombatModeId) => {
    engine.setCombatMode(modeId);
    if (modeId === 'web_clash') {
      engine.selectStackLanguage('web');
    } else if (modeId === 'blitz' && engine.algoLanguage === 'web') {
      engine.selectStackLanguage('python');
    }
    setHeroFriendOpen(false);
    setSidebarFriendOpen(false);
    setActiveBoardMode(modeId);
  };

  const handleJoinFriendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await engine.joinRoomByCode(friendCodeInput);
    if (ok) {
      setHeroFriendOpen(false);
      setSidebarFriendOpen(false);
      setFriendCodeInput('');
    }
  };

  const launchQuickFiveMinDuel = () => {
    engine.setTimeLimit(300);
    launchMode('blitz');
  };

  if (mounted && showFirstTimeOnboarding) {
    return (
      <ArenaFirstTimeOnboarding
        initialUsername={engine.playerName}
        userId={engine.userId}
        selectedAvatarId={engine.selectedAvatarId}
        customAvatarUrl={engine.customAvatarUrl}
        onSaveIdentity={(name, avId, custom) => engine.saveGamerIdentity(name, avId, custom)}
        onSelectDifficulty={(diff) => engine.selectDifficulty(diff)}
        onComplete={() => {
          try {
            window.localStorage.setItem(onboardingKey, '1');
          } catch {}
          setShowFirstTimeOnboarding(false);
        }}
        onExitHome={engine.onClose}
      />
    );
  }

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
        webTags={engine.webTags}
        inlineSearching={engine.inlineSearching}
        faceOffStatus={engine.faceOffStatus}
        countdownNum={engine.countdownNum}
        rivalProfile={engine.rivalProfile}
        onChangeTime={(secs) => engine.setTimeLimit(secs)}
        onChangeDifficulty={(diff) => engine.selectDifficulty(diff)}
        onChangeLanguage={(lang) => engine.selectStackLanguage(lang)}
        onToggleWebTag={toggleWebTag}
        onBack={() => setActiveBoardMode(null)}
        onLaunchLiveDuel={() => engine.launchInstantMatch(false, true)}
        onCreateCustomRoom={async (modeOverride) => {
          const code = await engine.createCustomRoom({
            modeOverride,
            autoStartOnJoin: false,
          });
          if (code) setActiveBoardMode(null);
          return code;
        }}
        lobbyNotice={engine.lobbyNotice}
        onCancelSearch={() => engine.cancelInlineMatchmaking()}
        onOpenHome={engine.onClose}
        onOpenHistory={() => {
          setActiveBoardMode(null);
          setActiveModal('history');
        }}
        onOpenIdentity={() => {
          setActiveBoardMode(null);
          setShowProfileView(true);
        }}
      />
    );
  }

  const modeCards: ModeCardConfig[] = [
    {
      id: 'duel',
      tag: 'RANKED 1V1',
      title: '1v1 Code Duel',
      subtitle: 'Algorithm sprint against matched rivals',
      image: '/arena-ui/mode-code-duel.jpg',
      onSelect: () => launchMode('blitz'),
    },
    {
      id: 'bug_hunt',
      tag: 'DEBUG TRIAL',
      title: 'Bug Hunt',
      subtitle: 'Isolate & patch failing test logic',
      image: '/arena-ui/mode-bug-hunt.jpg',
      onSelect: () => launchMode('bug_hunt'),
    },
    {
      id: 'web_clash',
      tag: 'HTML · CSS · JS',
      title: 'Web Clash',
      subtitle: 'Build pixel-accurate UI components',
      image: '/arena-ui/mode-web-clash.jpg',
      onSelect: () => launchMode('web_clash'),
    },
    {
      id: 'custom',
      tag: 'CUSTOM ROOM · FRIENDS',
      title: 'Custom Rival',
      subtitle: 'Custom language, time, level & Bug Hunt',
      image: '/arena-ui/mode-code-puzzle.jpg',
      onSelect: () => launchMode('custom'),
    },
  ];

  const navItems: Array<{
    key: 'home' | 'challenges' | 'leaderboard' | 'invite';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isActive: boolean;
    onClick: () => void;
  }> = [
    {
      key: 'home',
      label: 'Home',
      icon: Home,
      isActive: activeModal === null && !showProfileView && !sidebarFriendOpen,
      onClick: () => {
        setShowProfileView(false);
        setActiveModal(null);
        setSidebarFriendOpen(false);
      },
    },
    {
      key: 'challenges',
      label: 'Challenges',
      icon: Trophy,
      isActive: activeModal === 'challenges',
      onClick: () => {
        setSidebarFriendOpen(false);
        setActiveModal('challenges');
      },
    },
    {
      key: 'leaderboard',
      label: 'Leaderboard',
      icon: BarChart2,
      isActive: activeModal === 'leaderboard',
      onClick: () => {
        setSidebarFriendOpen(false);
        setActiveModal('leaderboard');
      },
    },
    {
      key: 'invite',
      label: 'Play a Friend',
      icon: Users,
      isActive: sidebarFriendOpen || activeModal === 'invite',
      onClick: () => {
        setShowProfileView(false);
        setActiveModal(null);
        setHeroFriendOpen(false);
        setSidebarFriendOpen((prev) => !prev);
      },
    },
  ];

  return (
    <div className="min-h-screen w-full bg-[#070A10] text-slate-100 flex flex-col lg:flex-row overflow-x-hidden">
      {/* A. LEFT SIDEBAR (220px matte obsidian pinned cleanly to viewport height) */}
      <aside className="relative w-full lg:w-[220px] lg:sticky lg:top-0 lg:h-screen shrink-0 bg-[#090D16] border-b lg:border-b-0 lg:border-r border-white/[0.07] flex flex-col justify-between">
        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-stretch w-full">
          <button
            type="button"
            onClick={engine.onClose}
            title="Return to Kollabrix Home"
            className="flex items-center px-4 py-3 lg:px-5 lg:py-4 text-left cursor-pointer shrink-0"
          >
            <BrandLogo size="sm" wordmarkColor="light" />
          </button>

          <nav className="flex lg:flex-col gap-1 px-3 lg:px-2.5 pb-2 lg:py-1 overflow-x-auto w-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onClick}
                  className={`relative shrink-0 flex items-center gap-2.5 lg:gap-3 px-3 lg:px-3.5 py-2 lg:py-2.5 rounded-lg text-[12.5px] lg:text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    item.isActive
                      ? 'bg-[#121A2B] text-white border border-white/[0.08]'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.03] border border-transparent'
                  }`}
                >
                  {item.isActive && (
                    <span className="hidden lg:block absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#38BDF8]" />
                  )}
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      item.isActive ? 'text-[#38BDF8]' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Inline Play a Friend Join Box directly below Sidebar item */}
          {sidebarFriendOpen && (
            <form
              onSubmit={handleJoinFriendSubmit}
              className="mx-3 lg:mx-2.5 mt-1.5 mb-2 p-3 rounded-xl bg-[#0B111E] border border-[#38BDF8]/30 space-y-2 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#38BDF8]">
                <span>Join Friend Room</span>
                <button
                  type="button"
                  onClick={() => setSidebarFriendOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <input
                type="text"
                value={friendCodeInput}
                onChange={(e) => setFriendCodeInput(e.target.value)}
                placeholder="Code or paste link..."
                className="w-full px-2.5 py-2 rounded-lg bg-[#060A13] border border-white/12 focus:border-[#38BDF8] font-mono text-[11px] text-white outline-none placeholder:text-slate-500"
              />
              {engine.joinError && (
                <p className="text-[10px] font-mono text-rose-400 leading-snug">{engine.joinError}</p>
              )}
              <button
                type="submit"
                disabled={engine.isJoiningRoom}
                className="w-full py-2 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] text-[11px] font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {engine.isJoiningRoom ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Link2 className="w-3 h-3" />
                )}
                <span>Join Match</span>
              </button>
              <button
                type="button"
                onClick={() => launchMode('custom')}
                className="w-full py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[10.5px] font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                Or Create Custom Room →
              </button>
            </form>
          )}
        </div>

        {/* Bottom Player Card — clean breathing space */}
        <div className="hidden lg:block p-3 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => setShowProfileView(true)}
            className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer text-left ${
              showProfileView
                ? 'bg-[#131D33] border-[#38BDF8]/50'
                : 'bg-[#0D1320] hover:bg-[#121A2C] border-white/[0.08]'
            }`}
          >
            <img
              src={avatarUrl}
              alt={ownName}
              className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-bold text-white truncate">{ownName}</div>
              <div className="text-[10.5px] font-mono text-slate-400 truncate">
                {division.divisionLabel} · <span className="text-[#38BDF8] font-semibold">{engine.stats.elo}</span>
              </div>
            </div>
            <span className="text-slate-500 text-xs">›</span>
          </button>
        </div>
      </aside>

      {/* RIGHT WORKSPACE: PURPOSEFUL TELEMETRY HEADER + GAME LOBBY */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* B. TOP HEADER BAR */}
        <header className="h-[54px] px-4 sm:px-7 border-b border-white/[0.07] bg-[#080C15]/95 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-slate-200 font-semibold tracking-wider shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>ARENA ONLINE</span>
            </span>
            <span className="hidden sm:inline text-slate-700">|</span>
            <span className="hidden sm:inline text-slate-400 tracking-wider">
              SEASON 01 · RANKED 1V1
            </span>
            <span className="hidden md:inline text-slate-700">|</span>
            <span className="hidden md:inline text-slate-400">
              RECORD <strong className="text-white">{engine.stats.wins}W</strong>–
              <strong className="text-slate-300">{engine.stats.losses}L</strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModal('leaderboard')}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0E1422] hover:bg-[#141C2E] border border-white/[0.08] text-xs font-mono text-slate-200 transition-colors cursor-pointer"
            >
              <RankShieldEmblem tierKey={division.tierKey} className="w-4 h-4 shrink-0" />
              <span>{division.divisionLabel}</span>
              <span className="text-slate-600">·</span>
              <span className="text-[#38BDF8] font-bold">{engine.stats.elo}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('history')}
              title="Match History & Combat Record"
              className="relative w-8 h-8 rounded-lg bg-[#0E1422] hover:bg-[#141C2E] border border-white/[0.08] flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {engine.matchHistory && engine.matchHistory.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowProfileView(true)}
              title="Open Arena Profile"
              className="relative w-8 h-8 rounded-lg bg-[#141D2F] border border-white/15 flex items-center justify-center cursor-pointer hover:border-[#38BDF8]/60 transition-colors"
            >
              <img
                src={avatarUrl}
                alt={ownName}
                className="w-full h-full rounded-lg object-cover"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#080C15]" />
            </button>
          </div>
        </header>

        {showProfileView ? (
          <ArenaProfileView
            playerName={ownName}
            binaryUid={engine.binaryUid}
            userId={engine.userId}
            selectedAvatarId={engine.selectedAvatarId}
            customAvatarUrl={engine.customAvatarUrl}
            elo={engine.stats.elo}
            tier={engine.stats.tier}
            wins={engine.stats.wins}
            losses={engine.stats.losses}
            winStreak={engine.stats.winStreak}
            matchHistory={engine.matchHistory}
            onSaveIdentity={(name, avId, custom) => engine.saveGamerIdentity(name, avId, custom)}
            onPlayDuel={() => {
              setShowProfileView(false);
              launchMode(engine.combatMode || 'blitz');
            }}
            onOpenInvite={() => setActiveModal('invite')}
            onBackToHome={() => setShowProfileView(false)}
          />
        ) : (
          /* MAIN GAME CLIENT CANVAS */
          <main className="flex-1 min-h-[calc(100vh-54px)] px-5 sm:px-8 py-4 min-[1400px]:py-6 flex flex-col justify-between gap-4 min-[1400px]:gap-6 max-w-[1640px] w-full mx-auto">
            {/* C. PLAYER RANK & QUICK-QUEUE HEADER (Zero SaaS marketing taglines) */}
            <section className="relative rounded-xl overflow-hidden border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] bg-[#0B0F18] px-5 sm:px-7 py-4 min-[1400px]:py-6">
              <img
                src="/arena-ui/hero-coding-monolith.jpg"
                alt="Kollabrix Arena Stage"
                className="pointer-events-none absolute right-0 top-0 h-full w-full lg:w-[62%] object-cover object-center opacity-70"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F18] via-[#0B0F18]/85 to-transparent" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F18] via-transparent to-[#0B0F18]/40" />

              <div className="relative z-10 flex flex-col gap-5">
                {/* Identity & Status Telemetry Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowProfileView(true)}
                    className="flex items-center gap-3 text-left group cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#121928] border border-white/15 group-hover:border-[#38BDF8] transition-colors shrink-0">
                      <img
                        src={avatarUrl}
                        alt={ownName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white group-hover:text-[#38BDF8] transition-colors">
                          {ownName}
                        </span>
                        {engine.binaryUid && (
                          <span className="px-2 py-0.5 rounded bg-[#131A29] border border-white/[0.08] font-mono text-[10px] text-slate-300">
                            ID: {engine.binaryUid}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        ACTIVE SEASON 01 · READY FOR DEPLOYMENT
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#0E1422]/90 border border-white/[0.08] text-slate-200">
                      <Zap className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>1V1 QUEUE OPEN</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#0E1422]/90 border border-white/[0.08] text-slate-200">
                      <StreakVectorIcon className="w-3.5 h-3.5" />
                      <span>{engine.stats.winStreak || 0} Streak</span>
                    </span>
                  </div>
                </div>

                {/* Rank Crest + Division Progress Bar + Quick-Launch Triggers */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                  <div className="space-y-3 max-w-xl w-full">
                    <div className="flex items-center gap-3.5">
                      <RankShieldEmblem
                        tierKey={division.tierKey}
                        className="w-12 h-12 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#38BDF8]">
                          COMPETITIVE DIVISION
                        </div>
                        <div
                          className="text-2xl sm:text-[28px] font-black tracking-tight text-white leading-tight flex flex-wrap items-baseline gap-2.5"
                          style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                        >
                          <span>{division.divisionLabel}</span>
                          <span className="text-slate-600 font-normal text-xl">—</span>
                          <span className="font-mono text-xl sm:text-2xl text-slate-200">
                            {engine.stats.elo} ELO
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Division Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="h-2 w-full rounded-full bg-[#131A29] border border-white/[0.07] overflow-hidden">
                        <div
                          style={{ width: `${division.progressPct}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8] transition-all duration-500"
                        />
                      </div>
                      <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
                        <span>
                          {division.nextDivisionLabel
                            ? `${division.eloToNext} ELO to ${division.nextDivisionLabel}`
                            : 'Apex Division Unlocked'}
                        </span>
                        <span>
                          {engine.stats.wins}W · {engine.stats.losses}L
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tactile Beveled Controls (Zero Glow Halos) */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={launchQuickFiveMinDuel}
                      style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                      className="px-6 py-3 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] border-b-[3px] border-[#1D4ED8] active:translate-y-[2px] active:border-b-0 text-white text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Quick 5m Duel</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSidebarFriendOpen(false);
                        setHeroFriendOpen((prev) => !prev);
                      }}
                      className={`px-4 py-3 rounded-lg border border-b-[2px] border-b-black/70 active:translate-y-[1px] text-slate-100 text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                        heroFriendOpen
                          ? 'bg-[#192338] border-[#38BDF8]/60'
                          : 'bg-[#141A26] hover:bg-[#1A2233] border-white/[0.12]'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Play Friend</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveModal('leaderboard')}
                      className="px-4 py-3 rounded-lg bg-[#0E131D] hover:bg-[#141B29] border border-white/[0.08] text-slate-300 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <BarChart2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>Standings</span>
                    </button>
                  </div>
                </div>

                {/* Inline Join Bar appearing directly beneath Play Friend button when clicked */}
                {heroFriendOpen && (
                  <form
                    onSubmit={handleJoinFriendSubmit}
                    className="rounded-xl bg-[#070B13]/95 border border-[#38BDF8]/35 p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
                  >
                    <div className="relative flex-1">
                      <Link2 className="w-3.5 h-3.5 text-[#38BDF8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={friendCodeInput}
                        onChange={(e) => setFriendCodeInput(e.target.value)}
                        placeholder="Paste invite link or enter room code (e.g. KBX-4821)..."
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#0C1220] border border-white/12 focus:border-[#38BDF8] font-mono text-xs text-white outline-none placeholder:text-slate-500"
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="submit"
                        disabled={engine.isJoiningRoom}
                        className="px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] border-b-[2px] border-[#1D4ED8] text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {engine.isJoiningRoom && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Join Match</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => launchMode('custom')}
                        className="px-3.5 py-2.5 rounded-lg bg-[#141A26] hover:bg-[#1A2233] border border-white/12 text-xs font-semibold text-slate-200 cursor-pointer"
                      >
                        Create Custom
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroFriendOpen(false)}
                        aria-label="Close Play Friend Bar"
                        className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {engine.joinError && (
                      <span className="text-[11px] font-mono text-rose-400 sm:ml-1">
                        {engine.joinError}
                      </span>
                    )}
                  </form>
                )}
              </div>
            </section>

            {/* D. COHESIVE MATTE OBSIDIAN GAME MODE CARDS (No rainbow borders, no wireframes, no Play Now buttons) */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 min-[1400px]:gap-5">
              {modeCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={card.onSelect}
                  className="group relative rounded-xl bg-[#0B0F18] border border-white/[0.09] hover:border-[#38BDF8]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:-translate-y-0.5 p-5 min-[1400px]:p-6 min-h-[164px] min-[1400px]:min-h-[214px] flex flex-col justify-between overflow-hidden text-left transition-all cursor-pointer"
                >
                  <img
                    src={card.image}
                    alt={card.title}
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover object-right opacity-85 group-hover:scale-[1.03] group-hover:opacity-100 transition-all duration-300"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F18] via-[#0B0F18]/85 to-transparent" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F18]/90 via-transparent to-transparent" />

                  <div className="relative z-10 max-w-[75%]">
                    <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#38BDF8]">
                      {card.tag}
                    </span>
                    <h3
                      className="text-[18px] font-extrabold text-white tracking-tight mt-1"
                      style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                    >
                      {card.title}
                    </h3>
                    <p className="text-xs text-slate-300/90 mt-1 leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>

                  <div className="relative z-10 flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-400 group-hover:text-white transition-colors pt-3">
                    <span>Enter Mode</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#38BDF8] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              ))}
            </section>

            {/* E. BOTTOM CONTENT (RECENT CODING DUELS + INTERACTIVE DAILY CODE TRIAL) */}
            <section className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-[1400px]:gap-5">
              {/* Recent Coding Duels (7 cols) */}
              <div className="lg:col-span-7 rounded-xl bg-[#0B0F18] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] p-5 min-[1400px]:p-6 flex flex-col justify-between gap-3.5 min-[1400px]:gap-4">
                <div className="flex items-center justify-between">
                  <h2
                    className="text-sm font-bold text-white flex items-center gap-2"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    <History className="w-4 h-4 text-[#38BDF8]" />
                    <span>Recent Coding Duels</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveModal('history')}
                    className="text-xs font-semibold text-slate-300 hover:text-[#38BDF8] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>Match Log</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {engine.matchHistory && engine.matchHistory.length > 0 ? (
                  <div className="flex-1 flex flex-col justify-between gap-2.5">
                    <div className="flex-1 flex flex-col justify-between gap-2.5">
                      {engine.matchHistory.slice(0, 4).map((m) => {
                        const isWin = m.outcome === 'win';
                        const isLeft = m.outcome === 'left';
                        const isDraw = m.outcome === 'draw';
                        return (
                          <div
                            key={m.id}
                            className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#080C14] border border-white/[0.06] hover:border-white/[0.12] transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-12 text-center py-0.5 rounded font-mono text-[10px] font-bold uppercase shrink-0 border ${
                                  isWin
                                    ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30'
                                    : isLeft || isDraw
                                      ? 'bg-white/[0.04] text-slate-300 border-white/10'
                                      : 'bg-rose-500/12 text-rose-300 border-rose-500/30'
                                }`}
                              >
                                {isWin ? 'WON' : isLeft ? 'LEFT' : isDraw ? 'DRAW' : 'LOST'}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  vs {m.opponent}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {m.questionTitle || formatArenaLabel(m.arena)}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0 ml-3">
                              <div
                                className={`text-xs font-mono font-bold ${
                                  m.delta > 0
                                    ? 'text-emerald-300'
                                    : m.delta < 0
                                      ? 'text-rose-300'
                                      : 'text-slate-400'
                                }`}
                              >
                                {m.delta > 0 ? `+${m.delta}` : m.delta} ELO
                              </div>
                              <div className="text-[10px] font-mono text-slate-500">
                                {formatRelativeDuelTime(m.date)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 py-2">
                    <div className="relative w-48 h-24 rounded-lg overflow-hidden">
                      <img
                        src="/arena-ui/duels-vs-cores.jpg"
                        alt="1v1 Coding Duelists"
                        className="w-full h-full object-cover object-center"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F18] via-transparent to-[#0B0F18]/60" />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0F18] via-transparent to-[#0B0F18]" />
                    </div>

                    <div>
                      <p className="text-sm font-bold text-white">No Ranked Duels Yet</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Your 1v1 outcomes, solve speeds, and ELO deltas log here after each match.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => launchMode('blitz')}
                      className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] border-b-[3px] border-[#1D4ED8] active:translate-y-[2px] active:border-b-0 text-xs font-bold text-white inline-flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <span>Play First 1v1 Duel</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Interactive Daily Code Trial Micro-Stage (5 cols) */}
              <DailyCodePuzzleStage
                selectedMins={selectedMins}
                onOpenChallenges={() => setActiveModal('challenges')}
                onLaunchBugHunt={() => launchMode('bug_hunt')}
              />
            </section>
          </main>
        )}
      </div>

      {/* Existing Modals Preserved */}
      <ArenaWarRoomModals
        engine={engine}
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        youName={ownName}
        youUidLabel={engine.binaryUid ? `ID: ${engine.binaryUid}` : `${engine.stats.elo} ELO`}
        invitedFriend={invitedFriend}
        onInviteFriend={setInvitedFriend}
        onStartDuelNow={() => launchMode(engine.combatMode || 'blitz')}
      />
    </div>
  );
}
