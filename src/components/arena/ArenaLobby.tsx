'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  Bell,
  Clock,
  Code2,
  Crown,
  Flame,
  History,
  Home,
  Play,
  Puzzle,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useArenaEngine } from './useArenaEngine';
import { ArenaFirstTimeOnboarding } from './ArenaFirstTimeOnboarding';
import { ArenaProfileView } from './ArenaProfileView';
import { ArenaWarRoomModals, type WarRoomModalType } from './ArenaWarRoomModals';
import { CodeStrikeInteractiveBoard } from './CodeStrikeInteractiveBoard';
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

/**
 * Kollabrix Arena Command Hub:
 * - Official Kollabrix BrandLogo in top-left sidebar
 * - Clean sidebar nav (Home, Challenges, Leaderboard)
 * - Clean top right bar (no search bar)
 * - Spacious 4 Play Mode cards
 * - Live Recent Coding Duels feed showing played, won, lost, and exited matches
 */
export function ArenaLobby({ engine }: ArenaLobbyProps) {
  const [activeModal, setActiveModal] = useState<WarRoomModalType>(null);
  const [showProfileView, setShowProfileView] = useState(false);
  const [activeBoardMode, setActiveBoardMode] = useState<CombatModeId | null>(null);
  const [invitedFriend, setInvitedFriend] = useState<InvitedFriendStage | null>(null);
  const [mounted, setMounted] = useState(false);
  const [showFirstTimeOnboarding, setShowFirstTimeOnboarding] = useState(false);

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
  const initialLetter = (ownName?.[0] || 'G').toUpperCase();

  const toggleWebTag = (tag: string) => {
    const current = engine.webTags || ['html', 'css', 'javascript'];
    if (current.includes(tag)) {
      if (current.length <= 1) return; // Keep at least 1 selected
      engine.setWebTags(current.filter((t) => t !== tag));
    } else {
      engine.setWebTags([...current, tag]);
    }
  };

  const launchMode = (modeId: CombatModeId) => {
    engine.setCombatMode(modeId);
    if (modeId === 'web_clash') {
      engine.selectStackLanguage('web');
    } else if (engine.algoLanguage === 'web') {
      engine.selectStackLanguage('python');
    }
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

  return (
    <div className="min-h-screen w-full bg-[#060A13] text-slate-100 flex flex-col lg:flex-row overflow-x-hidden">
      {/* A. LEFT SIDEBAR (220px) */}
      <aside className="relative w-full lg:w-[220px] shrink-0 bg-[#080D18] border-b lg:border-b-0 lg:border-r border-white/[0.07] flex lg:flex-col justify-between overflow-hidden">
        <div className="relative z-10 flex lg:flex-col items-center lg:items-stretch w-full">
          {/* Official Kollabrix BrandLogo */}
          <button
            type="button"
            onClick={engine.onClose}
            title="Return to Kollabrix Home"
            className="flex items-center px-4 py-4 lg:px-5 lg:py-5 text-left cursor-pointer shrink-0"
          >
            <BrandLogo size="sm" wordmarkColor="light" />
          </button>

          {/* Navigation Items: Home, Challenges, Leaderboard */}
          <nav className="flex lg:flex-col gap-1 px-2 lg:px-0 py-1 overflow-x-auto w-full">
            <button
              type="button"
              onClick={() => {
                setShowProfileView(false);
                setActiveModal(null);
              }}
              className={`relative flex items-center gap-3 px-4 lg:px-5 py-3 text-[13.5px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeModal === null && !showProfileView
                  ? 'bg-gradient-to-r from-[#2563EB]/30 via-[#1D4ED8]/15 to-transparent text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.03]'
              }`}
            >
              {activeModal === null && !showProfileView && (
                <span className="hidden lg:block absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#38BDF8] shadow-[0_0_12px_#38BDF8]" />
              )}
              <Home className={`w-4 h-4 shrink-0 ${activeModal === null && !showProfileView ? 'text-[#38BDF8]' : 'text-slate-400'}`} />
              <span>Home</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('challenges')}
              className={`relative flex items-center gap-3 px-4 lg:px-5 py-3 text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeModal === 'challenges'
                  ? 'bg-gradient-to-r from-[#2563EB]/30 via-[#1D4ED8]/15 to-transparent text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.03]'
              }`}
            >
              <Trophy className="w-4 h-4 shrink-0 text-slate-400" />
              <span>Challenges</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('leaderboard')}
              className={`relative flex items-center gap-3 px-4 lg:px-5 py-3 text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeModal === 'leaderboard'
                  ? 'bg-gradient-to-r from-[#2563EB]/30 via-[#1D4ED8]/15 to-transparent text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.03]'
              }`}
            >
              <BarChart2 className="w-4 h-4 shrink-0 text-slate-400" />
              <span>Leaderboard</span>
            </button>
          </nav>
        </div>

        {/* Lower Ambient Coding Visual + Bottom User Profile Card (desktop) */}
        <div className="hidden lg:block relative mt-auto pt-4">
          <div className="pointer-events-none relative h-32 w-full overflow-hidden">
            <img
              src="/arena-ui/sidebar-coding-emblem.jpg"
              alt="Kollabrix Coding Emblem"
              className="w-full h-full object-cover object-center opacity-75"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#080D18] via-transparent to-[#080D18]" />
          </div>

          <div className="relative z-10 px-3 pb-3 pt-1">
            <button
              type="button"
              onClick={() => setShowProfileView(true)}
              className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer text-left shadow-[0_8px_24px_rgba(0,0,0,0.45)] ${
                showProfileView
                  ? 'bg-[#131D33] border-[#38BDF8]/50'
                  : 'bg-[#0D1322]/95 hover:bg-[#131C30] border-white/10'
              }`}
            >
              <img
                src={avatarUrl}
                alt={ownName}
                className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-bold text-white truncate">{ownName}</div>
                <div className="text-[11px] font-semibold text-[#60A5FA] truncate">
                  {engine.stats.elo} ELO
                </div>
              </div>
              <span className="text-slate-500 text-xs">›</span>
            </button>
          </div>
        </div>
      </aside>

      {/* RIGHT COLUMN: TOP HEADER + (PROFILE VIEW OR LOBBY CONTENT) */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* B. TOP HEADER (Clean right-aligned controls, search bar removed) */}
        <header className="h-[52px] px-4 sm:px-7 border-b border-white/[0.07] bg-[#070B14]/90 backdrop-blur-md flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModal('history')}
            title="Recent Coding Duels"
            className="w-8 h-8 rounded-full hover:bg-white/5 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowProfileView(true)}
            title="Open Arena Profile"
            className="relative w-8 h-8 rounded-full bg-[#141D2F] border border-white/15 flex items-center justify-center cursor-pointer hover:border-[#38BDF8]/60 transition-colors"
          >
            <img
              src={avatarUrl}
              alt={ownName}
              className="w-full h-full rounded-full object-cover"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#070B14]" />
          </button>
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
        /* MAIN CONTENT AREA */
        <main className="flex-1 px-4 sm:px-7 py-4 space-y-4 max-w-[1340px] w-full mx-auto">
          {/* C. HERO SECTION */}
          <section className="relative rounded-2xl overflow-hidden border border-white/[0.07] bg-[#070B14] min-h-[205px] px-5 sm:px-7 py-5 flex flex-col justify-between">
            <img
              src="/arena-ui/hero-coding-monolith.jpg"
              alt="Kollabrix Coding Arena"
              className="pointer-events-none absolute right-0 top-0 h-full w-full lg:w-[68%] object-cover object-center opacity-95"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B14] via-[#070B14]/75 to-transparent" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B14] via-transparent to-[#070B14]/35" />

            {/* Top Row: User Rank + Top-Right Status Pills */}
            <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowProfileView(true)}
                className="flex items-center gap-3 text-left group cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#131A2B] border border-blue-400/45 group-hover:border-[#38BDF8] transition-colors shadow-[0_0_18px_rgba(56,189,248,0.2)] shrink-0">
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
                      <span className="px-2 py-0.5 rounded bg-[#141C2E] border border-white/10 text-[10px] font-semibold text-slate-300">
                        ID: {engine.binaryUid}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300 mt-0.5">
                    <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span className="text-amber-300">{engine.stats.tier}</span>
                    <span className="text-slate-500">•</span>
                    <span>{engine.stats.elo} ELO</span>
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0D1526]/90 border border-white/12 text-[11px] font-semibold text-slate-200 backdrop-blur-sm">
                  <Zap className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>1v1 Live Coding Arena</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0D1526]/90 border border-white/12 text-[11px] font-semibold text-slate-200 backdrop-blur-sm">
                  <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span>{engine.stats.winStreak || 0} Day Streak</span>
                </span>
              </div>
            </div>

            {/* Hero Headline + Subtitle + CTA Buttons */}
            <div className="relative z-10 mt-4 space-y-3 max-w-xl">
              <div>
                <h1
                  className="text-3xl sm:text-[38px] font-black tracking-tight text-white leading-[1.1]"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  Code. Battle. <span className="text-[#38BDF8]">Rise.</span>
                </h1>
                <p className="text-[13px] text-slate-300/90 mt-1">
                  Sharpen your coding skills in epic duels
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => launchMode(engine.combatMode || 'blitz')}
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-[0_0_26px_rgba(59,130,246,0.5)] transition-all cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Duel</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModal('leaderboard')}
                  className="px-5 py-2.5 rounded-xl bg-[#0F172A]/85 hover:bg-[#162038] border border-white/15 text-slate-200 text-xs font-semibold inline-flex items-center gap-2 backdrop-blur-sm transition-colors cursor-pointer"
                >
                  <BarChart2 className="w-3.5 h-3.5 text-slate-300" />
                  <span>View Leaderboard</span>
                </button>
              </div>
            </div>
          </section>

          {/* D. PLAY MODES (4 SPACIOUS CARDS — EXPANDED DOWNWARD FOR BREATHING ROOM) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. 1v1 Code Duel (Blue) */}
            <div
              onClick={() => launchMode('blitz')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') launchMode('blitz');
              }}
              className="group relative rounded-2xl bg-gradient-to-br from-[#0D1E3D] via-[#0A1429] to-[#070D1B] border border-blue-400/35 hover:border-blue-400/80 p-5 min-h-[192px] flex flex-col justify-between overflow-hidden shadow-[0_0_30px_rgba(59,130,246,0.16)] hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <svg
                viewBox="0 0 120 120"
                className="pointer-events-none absolute right-2 top-5 w-28 h-28 opacity-45 group-hover:opacity-70 transition-opacity"
                fill="none"
              >
                <rect x="18" y="18" width="86" height="72" rx="10" stroke="#38BDF8" strokeWidth="1.6" strokeOpacity="0.6" />
                <path d="M44 46L34 54L44 62M76 46L86 54L76 62M64 42L56 66" stroke="#60A5FA" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M18 98H102" stroke="#38BDF8" strokeWidth="2" strokeOpacity="0.4" />
              </svg>

              <div className="relative z-10 space-y-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center">
                  <Code2 className="w-5 h-5 text-[#38BDF8]" />
                </div>
                <div className="pt-1">
                  <h3
                    className="text-[17px] font-extrabold text-white tracking-tight"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    1v1 Code Duel
                  </h3>
                  <p className="text-xs text-slate-300/85 mt-1">Head-to-head coding battle</p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  launchMode('blitz');
                }}
                className="relative z-10 w-full py-2.5 rounded-xl bg-black/40 hover:bg-blue-500/25 border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Play Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 2. Bug Hunt (Purple) */}
            <div
              onClick={() => launchMode('bug_hunt')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') launchMode('bug_hunt');
              }}
              className="group relative rounded-2xl bg-gradient-to-br from-[#21103A] via-[#150B28] to-[#0B0716] border border-purple-400/35 hover:border-purple-400/80 p-5 min-h-[192px] flex flex-col justify-between overflow-hidden shadow-[0_0_30px_rgba(168,85,247,0.16)] hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <svg
                viewBox="0 0 120 120"
                className="pointer-events-none absolute right-2 top-5 w-28 h-28 opacity-50 group-hover:opacity-75 transition-opacity"
                fill="none"
              >
                <path d="M22 32V20H34M86 20H98V32M98 84V96H86M34 96H22V84" stroke="#A855F7" strokeWidth="1.8" strokeOpacity="0.65" />
                <ellipse cx="60" cy="60" rx="16" ry="20" stroke="#C084FC" strokeWidth="2" />
                <circle cx="60" cy="37" r="7" stroke="#C084FC" strokeWidth="1.8" />
                <path d="M44 54L32 48M44 62L30 62M44 70L34 78M76 54L88 48M76 62L90 62M76 70L86 78M60 40V80" stroke="#A855F7" strokeWidth="1.6" strokeLinecap="round" />
              </svg>

              <div className="relative z-10 space-y-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-400/30 flex items-center justify-center">
                  <Zap className="w-5 h-5 text-purple-400 fill-purple-400" />
                </div>
                <div className="pt-1">
                  <h3
                    className="text-[17px] font-extrabold text-white tracking-tight"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    Bug Hunt
                  </h3>
                  <p className="text-xs text-slate-300/85 mt-1">Find &amp; fix bugs</p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  launchMode('bug_hunt');
                }}
                className="relative z-10 w-full py-2.5 rounded-xl bg-black/40 hover:bg-purple-500/25 border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Play Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3. Web Clash (Emerald / Teal) */}
            <div
              onClick={() => launchMode('web_clash')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') launchMode('web_clash');
              }}
              className="group relative rounded-2xl bg-gradient-to-br from-[#092924] via-[#071C19] to-[#051110] border border-emerald-400/35 hover:border-emerald-400/80 p-5 min-h-[192px] flex flex-col justify-between overflow-hidden shadow-[0_0_30px_rgba(16,185,129,0.16)] hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <svg
                viewBox="0 0 120 120"
                className="pointer-events-none absolute right-2 top-5 w-28 h-28 opacity-50 group-hover:opacity-75 transition-opacity"
                fill="none"
              >
                <rect x="18" y="22" width="84" height="68" rx="8" stroke="#34D399" strokeWidth="1.6" strokeOpacity="0.65" />
                <path d="M18 36H102" stroke="#34D399" strokeWidth="1.4" strokeOpacity="0.5" />
                <circle cx="28" cy="29" r="2" fill="#34D399" />
                <circle cx="36" cy="29" r="2" fill="#34D399" />
                <circle cx="60" cy="63" r="18" stroke="#10B981" strokeWidth="1.6" />
                <ellipse cx="60" cy="63" rx="9" ry="18" stroke="#34D399" strokeWidth="1.3" />
                <path d="M42 63H78" stroke="#34D399" strokeWidth="1.3" />
              </svg>

              <div className="relative z-10 space-y-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-emerald-400" />
                </div>
                <div className="pt-1">
                  <h3
                    className="text-[17px] font-extrabold text-white tracking-tight"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    Web Clash
                  </h3>
                  <p className="text-xs text-slate-300/85 mt-1">Build. Compete. Win.</p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  launchMode('web_clash');
                }}
                className="relative z-10 w-full py-2.5 rounded-xl bg-black/40 hover:bg-emerald-500/25 border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Play Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 4. Code Puzzle (Gold / Amber) */}
            <div
              onClick={() => setActiveModal('challenges')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setActiveModal('challenges');
              }}
              className="group relative rounded-2xl bg-gradient-to-br from-[#2C1F08] via-[#1D1507] to-[#110C04] border border-amber-400/35 hover:border-amber-400/80 p-5 min-h-[192px] flex flex-col justify-between overflow-hidden shadow-[0_0_30px_rgba(245,158,11,0.16)] hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <svg
                viewBox="0 0 120 120"
                className="pointer-events-none absolute right-2 top-5 w-28 h-28 opacity-50 group-hover:opacity-75 transition-opacity"
                fill="none"
              >
                <path d="M60 20L92 38V74L60 92L28 74V38L60 20Z" stroke="#FBBF24" strokeWidth="2" strokeOpacity="0.7" />
                <path d="M60 20V56M60 56L92 38M60 56L28 38M60 56V92" stroke="#F59E0B" strokeWidth="1.5" strokeOpacity="0.5" />
                <circle cx="60" cy="56" r="7" fill="#FBBF24" fillOpacity="0.35" stroke="#FDE68A" strokeWidth="1.5" />
              </svg>

              <div className="relative z-10 space-y-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
                  <Puzzle className="w-5 h-5 text-amber-400 fill-amber-400/30" />
                </div>
                <div className="pt-1">
                  <h3
                    className="text-[17px] font-extrabold text-white tracking-tight"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    Code Puzzle
                  </h3>
                  <p className="text-xs text-slate-300/85 mt-1">Solve daily challenges</p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveModal('challenges');
                }}
                className="relative z-10 w-full py-2.5 rounded-xl bg-black/40 hover:bg-amber-500/25 border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Play Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          {/* E. BOTTOM CONTENT (LIVE RECENT CODING DUELS + DAILY CODE PUZZLE) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Recent Coding Duels (7 cols) */}
            <div className="lg:col-span-7 rounded-2xl bg-[#0A0F1C] border border-white/10 p-5 flex flex-col justify-between gap-3">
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
                  className="text-xs font-semibold text-[#60A5FA] hover:text-[#38BDF8] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {engine.matchHistory && engine.matchHistory.length > 0 ? (
                <div className="flex-1 flex flex-col justify-between gap-2.5">
                  <div className="space-y-2">
                    {engine.matchHistory.slice(0, 4).map((m) => {
                      const isWin = m.outcome === 'win';
                      const isLeft = m.outcome === 'left';
                      const isDraw = m.outcome === 'draw';
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0E1526] border border-white/[0.08] hover:border-white/15 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-extrabold uppercase shrink-0 ${
                                isWin
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                  : isLeft
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                                    : isDraw
                                      ? 'bg-slate-500/20 text-slate-300 border border-slate-400/30'
                                      : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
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
                            <div className="text-[10px] text-slate-500">
                              {formatRelativeDuelTime(m.date)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center text-center space-y-2.5 py-1">
                  <div className="relative w-48 h-24 rounded-xl overflow-hidden">
                    <img
                      src="/arena-ui/duels-vs-cores.jpg"
                      alt="1v1 Coding Duelists"
                      className="w-full h-full object-cover object-center"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0F1C] via-transparent to-[#0A0F1C]/60" />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0A0F1C] via-transparent to-[#0A0F1C]" />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-white">No Ranked Duels Yet</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Your 1v1 solutions, runtime speed, and ELO gains appear here after every match.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => launchMode('blitz')}
                    className="px-5 py-2 rounded-xl bg-[#0F172A] hover:bg-[#17223B] border border-blue-400/35 hover:border-blue-400/70 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <span>Play First 1v1 Duel</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Daily Code Puzzle (5 cols) */}
            <div className="lg:col-span-5 rounded-2xl bg-[#0A0F1C] border border-white/10 p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <h2
                  className="text-sm font-bold text-white flex items-center gap-2"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  <Puzzle className="w-4 h-4 text-[#38BDF8]" />
                  <span>Daily Code Puzzle</span>
                </h2>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-300">
                  +25 XP
                </span>
              </div>

              <div
                onClick={() => setActiveModal('challenges')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setActiveModal('challenges');
                }}
                className="rounded-xl bg-[#070B14] border border-white/10 hover:border-[#38BDF8]/40 overflow-hidden cursor-pointer transition-colors"
              >
                <div className="px-3.5 py-2 border-b border-white/[0.07] flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#60A5FA] font-semibold">daily_puzzle.js</span>
                  <div className="flex items-center gap-1.5 font-bold">
                    <span className="text-rose-400">1 BUG</span>
                    <span className="text-slate-600">|</span>
                    <span className="text-emerald-400">
                      {(engine.activeQuestion.difficulty || 'EASY').toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="p-3 font-mono text-xs leading-[1.6] space-y-0.5">
                  <div className="flex gap-3">
                    <span className="text-slate-600 select-none">1</span>
                    <span>
                      <span className="text-[#60A5FA]">function</span>{' '}
                      <span className="text-amber-300">isEven</span>
                      <span className="text-slate-300">(n) {'{'}</span>
                    </span>
                  </div>
                  <div className="flex gap-3">
                    <span className="text-slate-600 select-none">2</span>
                    <span>
                      <span className="text-purple-400">  return</span>{' '}
                      <span className="text-slate-200">n % </span>
                      <span className="text-emerald-300">2</span>{' '}
                      <span className="text-rose-300">==</span>{' '}
                      <span className="text-emerald-300">0</span>
                      <span className="text-slate-300">;</span>
                    </span>
                  </div>
                  <div className="flex gap-3">
                    <span className="text-slate-600 select-none">3</span>
                    <span className="text-slate-300">{'}'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Target className="w-3.5 h-3.5 text-amber-400" />
                  <span>Fix the bug in the function.</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[#38BDF8] font-semibold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{selectedMins}m</span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => setActiveModal('challenges')}
                className="w-full py-2.5 rounded-xl bg-[#161F30] hover:bg-[#1E2A40] border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Solve Puzzle ( +25 XP )</span>
              </button>
            </div>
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
