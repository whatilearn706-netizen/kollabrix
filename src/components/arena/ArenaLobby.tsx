'use client';

import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import { ArenaIdentitySetupModal } from './ArenaIdentitySetupModal';
import type { InvitedFriendStage } from './ArenaRightFriendsWing';
import { ArenaInvitePopup } from './ArenaInvitePopup';
import type { LobbyInviteEntry } from '@/app/api/arena/friends/route';
import { supabase } from '@/lib/supabase/client';
import { ArenaWarRoomStage } from './ArenaWarRoomStage';
import { ArenaWarRoomModals, type WarRoomModalType } from './ArenaWarRoomModals';
import type { AlgoLanguage } from './arenaTypes';

type Engine = ReturnType<typeof useArenaEngine>;

interface ArenaLobbyProps {
  engine: Engine;
  onOpenJoinModal: () => void;
}

const PRESET_TRACKS = [
  {
    id: 'medium_algo',
    label: 'Medium - Algorithms & DS',
    difficulty: 'medium' as const,
    mode: 'blitz' as const,
    tags: ['Arrays', 'Dynamic Programming', '30 Min'],
  },
  {
    id: 'easy_arrays',
    label: 'Easy - Arrays & Strings',
    difficulty: 'easy' as const,
    mode: 'blitz' as const,
    tags: ['Arrays', 'Two Pointers', '15 Min'],
  },
  {
    id: 'hard_graphs',
    label: 'Hard - Graphs & DP',
    difficulty: 'hard' as const,
    mode: 'blitz' as const,
    tags: ['Graphs', 'Dynamic Programming', '45 Min'],
  },
  {
    id: 'web_clash',
    label: 'Frontend - Live UI Clash',
    difficulty: 'medium' as const,
    mode: 'web_clash' as const,
    tags: ['HTML/CSS', 'DOM Speed', '20 Min'],
  },
];

/**
 * Responsive 1:1 Dark-Obsidian KΛ ARENA War-Room Lobby.
 * Matches the industrial war-room & prism core aesthetic on desktop/laptop while adapting cleanly to mobile/tablet.
 */
export function ArenaLobby({ engine, onOpenJoinModal }: ArenaLobbyProps) {
  const [activeModal, setActiveModal] = useState<WarRoomModalType>(null);
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [duelType, setDuelType] = useState<'1v1' | 'squad'>('1v1');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('medium_algo');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [invitedFriend, setInvitedFriend] = useState<InvitedFriendStage | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<LobbyInviteEntry | null>(null);
  const [goalGraphDone, setGoalGraphDone] = useState(true);
  const [goalEdgeCount, setGoalEdgeCount] = useState(2);

  const selectedPreset =
    PRESET_TRACKS.find((p) => p.id === selectedPresetId) || PRESET_TRACKS[0];

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const inviter = params.get('invite');
    const inviterModel = params.get('model') || 'sentinel';
    if (inviter && inviter.trim()) {
      const cleanName = inviter.trim().slice(0, 28);
      setInvitedFriend({
        id: `invite-${cleanName.toLowerCase()}`,
        name: cleanName,
        college: '1v1 Squad Challenge',
        elo: 1480,
        avatarId: inviterModel,
        ready: true,
      });
    }
  }, []);

  const handleSelectPreset = (preset: (typeof PRESET_TRACKS)[number]) => {
    setSelectedPresetId(preset.id);
    engine.selectDifficulty(preset.difficulty);
    engine.selectCombatMode(preset.mode);
    setDropdownOpen(false);
  };

  const handlePlayMatch = async () => {
    if (invitedFriend) {
      const code = await engine.createCustomRoom({ autoStartOnJoin: true });
      if (code && engine.userId && invitedFriend.id) {
        fetch('/api/arena/friends', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'start_friend_match',
            userId: engine.userId,
            targetUserId: invitedFriend.id,
            roomCode: code,
          }),
        }).catch(() => {});
        try {
          const ch = supabase.channel(`arena_social_${invitedFriend.id}`);
          ch.subscribe((s) => {
            if (s === 'SUBSCRIBED') {
              ch.send({
                type: 'broadcast',
                event: 'match_room_ready',
                payload: { roomCode: code },
              });
              setTimeout(() => supabase.removeChannel(ch), 1500);
            }
          });
        } catch {}
      }
      return;
    }

    if (engine.combatMode === 'custom') {
      engine.createCustomRoom();
    } else {
      engine.launchInstantMatch(false);
    }
  };

  const displayCallsign =
    engine.isGuest && (!engine.playerName || engine.playerName.startsWith('G-'))
      ? 'Builder_01'
      : engine.playerName || 'Builder_01';

  const displayRating =
    engine.isGuest && engine.stats.wins === 0 && engine.stats.losses === 0
      ? '1,480'
      : engine.stats.elo.toLocaleString();

  const winDuelDone = engine.stats.wins > 0;
  const readyCount = invitedFriend ? '2/2 READY' : '1/2 READY';

  return (
    <div className="relative min-h-screen w-full bg-[#07090d] text-zinc-100 flex flex-col justify-between overflow-x-hidden select-none">
      {/* FULL-VIEWPORT BACKGROUND STAGE ON DESKTOP; DEDICATED HERO STAGE BLOCK ON MOBILE */}
      <div className="hidden lg:block fixed inset-0 z-0">
        <ArenaWarRoomStage
          playerReadyLabel="YOU (READY)"
          challengerLabel={
            invitedFriend ? `${invitedFriend.name.toUpperCase()} (READY)` : '+ INVITE CHALLENGER'
          }
          hasChallenger={Boolean(invitedFriend)}
          onClickYouPad={() => setShowIdentityModal(true)}
          onClickChallengerPad={() => setActiveModal('invite')}
        />
      </div>

      {/* TOP NAVIGATION HEADER + RIGHT USER PILL */}
      <header className="relative z-30 w-full px-2.5 sm:px-5 pt-2.5 sm:pt-4 flex items-center justify-between gap-2 sm:gap-3">
        <nav
          aria-label="Arena navigation"
          className="inline-flex items-center gap-2.5 sm:gap-7 px-2.5 sm:px-5 h-10 sm:h-12 rounded-lg bg-[#0c0e13]/85 border border-white/10 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.65)] min-w-0"
        >
          <button
            type="button"
            onClick={engine.onClose}
            title="Return to Kollabrix Home"
            className="inline-flex items-center gap-2.5 shrink-0 text-white hover:opacity-90 transition-opacity cursor-pointer"
          >
            <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-6 sm:h-6 text-white shrink-0" fill="none">
              <path d="M14 2L25 25H19.4L14 13.2L8.6 25H3L14 2Z" fill="currentColor" />
              <path d="M14 16.5L17.4 24H10.6L14 16.5Z" fill="currentColor" fillOpacity="0.45" />
            </svg>
            <span className="hidden md:inline text-xs md:text-[13px] font-semibold tracking-[0.22em] uppercase text-zinc-100">
              KOLLABRIX
            </span>
          </button>

          <div className="flex items-center gap-2.5 sm:gap-6 h-full text-[10px] sm:text-[13px] font-heading font-bold uppercase tracking-[0.04em] sm:tracking-[0.08em]">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className={`relative h-full inline-flex items-center shrink-0 transition-colors cursor-pointer ${
                activeModal === null ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>ARENA</span>
              {activeModal === null && (
                <span className="absolute bottom-0 inset-x-0 h-[2.5px] bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('challenges')}
              className={`relative h-full inline-flex items-center shrink-0 transition-colors cursor-pointer ${
                activeModal === 'challenges' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>CHALLENGES</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('leaderboard')}
              className={`relative h-full inline-flex items-center shrink-0 transition-colors cursor-pointer ${
                activeModal === 'leaderboard' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>LEADERBOARD</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('history')}
              className={`relative h-full inline-flex items-center shrink-0 transition-colors cursor-pointer ${
                activeModal === 'history' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>HISTORY</span>
            </button>
          </div>
        </nav>

        <button
          type="button"
          onClick={() => setShowIdentityModal(true)}
          title="Edit Callsign or Sign In"
          className="h-10 sm:h-12 px-2.5 sm:px-6 rounded-lg bg-[#14171d]/85 hover:bg-[#1c2029]/90 border border-white/15 backdrop-blur-md text-[11px] sm:text-sm font-medium text-zinc-100 shadow-[0_8px_24px_rgba(0,0,0,0.55)] shrink-0 max-w-[96px] sm:max-w-none truncate transition-colors cursor-pointer"
        >
          {displayCallsign}
        </button>
      </header>

      {/* MOBILE / TABLET STAGE PREVIEW (< 1024px) */}
      <div className="lg:hidden relative w-full aspect-[16/10] sm:aspect-[16/9] mt-2">
        <ArenaWarRoomStage
          playerReadyLabel="YOU (READY)"
          challengerLabel={
            invitedFriend ? `${invitedFriend.name.toUpperCase()} (READY)` : '+ INVITE CHALLENGER'
          }
          hasChallenger={Boolean(invitedFriend)}
          onClickYouPad={() => setShowIdentityModal(true)}
          onClickChallengerPad={() => setActiveModal('invite')}
        />
      </div>

      {/* LEFT ("MATCH SETUP") & RIGHT ("CHALLENGE BRIEF") FLOATING PANELS */}
      <main className="relative z-20 w-full flex-1 flex flex-col lg:flex-row items-stretch lg:items-start justify-between gap-4 px-3 sm:px-5 pt-3 lg:pt-8 pb-4 lg:pb-0 pointer-events-none">
        {/* LEFT CARD: MATCH SETUP */}
        <section
          aria-label="Match Setup"
          className="pointer-events-auto w-full lg:w-[258px] xl:w-[276px] rounded-xl bg-[#0b0e13]/84 border border-white/12 p-4 sm:p-5 backdrop-blur-md shadow-[0_18px_50px_rgba(0,0,0,0.75)]"
        >
          <h2 className="font-heading text-sm sm:text-[15px] font-semibold uppercase tracking-[0.06em] text-zinc-300">
            MATCH SETUP
          </h2>

          {/* 1v1 CODING DUEL / SQUAD SPRINT toggle + dot-slider track */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs sm:text-[13px] font-heading font-bold uppercase tracking-[0.05em]">
              <button
                type="button"
                onClick={() => {
                  setDuelType('1v1');
                  engine.setTeamSize('1v1');
                }}
                className={`transition-colors cursor-pointer ${
                  duelType === '1v1' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                1v1 CODING DUEL
              </button>
              <span className="text-zinc-600">/</span>
              <button
                type="button"
                onClick={() => {
                  setDuelType('squad');
                  engine.setTeamSize('2v2');
                }}
                className={`transition-colors cursor-pointer ${
                  duelType === 'squad' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                SQUAD SPRINT
              </button>
            </div>

            <div className="relative mt-2.5 h-[2px] w-full bg-white/15 rounded-full">
              <span
                className={`absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_10px_#ffffff] transition-all duration-300 ${
                  duelType === '1v1' ? 'left-[20%]' : 'left-[76%]'
                }`}
              />
              <span
                className={`absolute top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-zinc-600 transition-all duration-300 ${
                  duelType === '1v1' ? 'left-[76%]' : 'left-[20%]'
                }`}
              />
            </div>
          </div>

          {/* Topic / Difficulty Dropdown */}
          <div className="relative mt-4">
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md bg-[#12161e]/95 hover:bg-[#171c26] border border-white/15 text-xs sm:text-[13px] font-medium text-zinc-100 transition-colors cursor-pointer"
            >
              <span className="truncate">{selectedPreset.label}</span>
              <ChevronDown
                className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {dropdownOpen && (
              <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-lg bg-[#0f131a] border border-white/15 shadow-2xl p-1.5 space-y-1">
                {PRESET_TRACKS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p)}
                    className={`w-full text-left px-2.5 py-2 rounded text-xs transition-colors cursor-pointer ${
                      p.id === selectedPresetId
                        ? 'bg-white/12 text-white font-semibold'
                        : 'text-zinc-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                {selectedPreset.mode !== 'web_clash' && (
                  <div className="pt-1.5 mt-1 border-t border-white/10 flex items-center justify-between px-2 py-1">
                    <span className="text-[10px] font-mono uppercase text-zinc-400">Stack:</span>
                    <div className="flex items-center gap-1">
                      {(['python', 'cpp', 'java'] as AlgoLanguage[]).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => engine.selectStackLanguage(lang)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase cursor-pointer ${
                            engine.algoLanguage === lang
                              ? 'bg-white text-zinc-950 font-bold'
                              : 'bg-white/[0.06] text-zinc-300 hover:text-white'
                          }`}
                        >
                          {lang === 'cpp' ? 'C++' : lang === 'python' ? 'PY' : 'JAVA'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Dashed Invite Opponent / Teammate Button */}
          <button
            type="button"
            onClick={() => setActiveModal('invite')}
            className="mt-4 w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-md border border-dashed border-white/20 hover:border-white/40 bg-white/[0.02] hover:bg-white/[0.05] text-xs text-zinc-300 hover:text-white transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-zinc-400" />
            <span>Invite Opponent / Teammate</span>
          </button>
        </section>

        {/* RIGHT CARD: CHALLENGE BRIEF & DAILY PRACTICE GOALS */}
        <section
          aria-label="Challenge Brief"
          className="pointer-events-auto w-full lg:w-[298px] xl:w-[310px] rounded-xl bg-[#0b0e13]/84 border border-white/12 p-4 sm:p-5 backdrop-blur-md shadow-[0_18px_50px_rgba(0,0,0,0.75)]"
        >
          <h2 className="font-heading text-sm sm:text-[15px] font-semibold uppercase tracking-[0.06em] text-zinc-300">
            CHALLENGE BRIEF
          </h2>

          {/* Colored Topic & Duration Pills (Single Row) */}
          <div className="mt-3 flex items-center gap-1.5 flex-nowrap overflow-x-auto">
            <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold whitespace-nowrap bg-[#5b1620]/90 border border-rose-400/35 text-rose-100">
              {selectedPreset.tags[0]}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold whitespace-nowrap bg-[#38185c]/90 border border-purple-400/35 text-purple-100">
              {selectedPreset.tags[1]}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold whitespace-nowrap bg-[#153161]/90 border border-sky-400/35 text-sky-100">
              {selectedPreset.tags[2]}
            </span>
          </div>

          <div className="mt-3.5 text-xs sm:text-[13px] text-zinc-300">
            Rating: <strong className="text-white font-bold">{displayRating}</strong>
          </div>

          <div className="mt-4 pt-3.5 border-t border-white/10">
            <h3 className="font-heading text-xs sm:text-[13px] font-semibold uppercase tracking-[0.06em] text-zinc-300">
              DAILY PRACTICE GOALS
            </h3>

            <div className="mt-3 space-y-3">
              {/* Goal 1: Solve 1 Graph Problem */}
              <div>
                <button
                  type="button"
                  onClick={() => setGoalGraphDone((v) => !v)}
                  className="flex items-center gap-2 text-xs text-zinc-200 hover:text-white cursor-pointer"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center ${
                      goalGraphDone ? 'border-zinc-300 bg-white/10' : 'border-zinc-500'
                    }`}
                  >
                    {goalGraphDone && <Check className="w-2.5 h-2.5 text-white" />}
                  </span>
                  <span>Solve 1 Graph Problem</span>
                </button>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      style={{ width: goalGraphDone ? '100%' : '0%' }}
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-100 shadow-[0_0_10px_rgba(163,230,53,0.65)] transition-all duration-300"
                    />
                  </div>
                  <span className="text-[11px] font-mono text-zinc-300">
                    {goalGraphDone ? '1/1' : '0/1'}
                  </span>
                </div>
              </div>

              {/* Goal 2: Win 1v1 Coding Duel */}
              <div>
                <button
                  type="button"
                  onClick={handlePlayMatch}
                  className="flex items-center gap-2 text-xs text-zinc-200 hover:text-white cursor-pointer"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center ${
                      winDuelDone ? 'border-zinc-300 bg-white/10' : 'border-zinc-500'
                    }`}
                  >
                    {winDuelDone && <Check className="w-2.5 h-2.5 text-white" />}
                  </span>
                  <span>Win 1v1 Coding Duel</span>
                </button>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      style={{ width: winDuelDone ? '100%' : '0%' }}
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-300 transition-all duration-300"
                    />
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {winDuelDone ? '1/1' : '0/1'}
                  </span>
                </div>
              </div>

              {/* Goal 3: Review Edge Cases */}
              <div>
                <button
                  type="button"
                  onClick={() => setGoalEdgeCount((c) => (c >= 3 ? 2 : 3))}
                  className="flex items-center gap-2 text-xs text-zinc-200 hover:text-white cursor-pointer"
                >
                  <span className="w-3.5 h-3.5 rounded-[3px] border border-zinc-300 bg-white/10 flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </span>
                  <span>Review Edge Cases</span>
                </button>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      style={{ width: `${Math.round((goalEdgeCount / 3) * 100)}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 via-orange-400 to-amber-100 shadow-[0_0_10px_rgba(251,146,60,0.65)] transition-all duration-300"
                    />
                  </div>
                  <span className="text-[11px] font-mono text-zinc-300">{goalEdgeCount}/3</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* BOTTOM ACTION BAR: CENTER "FIND OPPONENT" TRAPEZOID + RIGHT STAR & "1/2 READY" */}
      <footer className="relative z-30 w-full px-4 sm:px-6 pb-2 sm:pb-3 pt-1 flex items-end justify-center">
        {/* Centered Brushed-Silver Chamfered Trapezoid Button */}
        <button
          type="button"
          onClick={handlePlayMatch}
          style={{
            clipPath: 'polygon(6% 0%, 94% 0%, 100% 72%, 95% 100%, 5% 100%, 0% 72%)',
            color: '#090b0f',
          }}
          className="px-10 sm:px-14 py-2.5 sm:py-3 bg-gradient-to-b from-white via-zinc-100 to-zinc-300 hover:from-white hover:to-white !text-zinc-950 font-heading text-sm sm:text-base font-extrabold uppercase tracking-[0.08em] shadow-[0_0_28px_rgba(255,255,255,0.45)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] cursor-pointer"
        >
          <span style={{ color: '#090b0f' }} className="!text-zinc-950 font-black">
            FIND OPPONENT
          </span>
        </button>

        {/* Bottom-Right 4-Point Sparkle + 1/2 READY Badge */}
        <div className="absolute right-3 sm:right-6 bottom-2 sm:bottom-3 flex flex-col items-center gap-2">
          <svg
            aria-hidden="true"
            viewBox="0 0 32 32"
            className="hidden sm:block w-7 h-7 text-zinc-400/75"
            fill="currentColor"
          >
            <path d="M16 2C16.8 9.8 22.2 15.2 30 16C22.2 16.8 16.8 22.2 16 30C15.2 22.2 9.8 16.8 2 16C9.8 15.2 15.2 9.8 16 2Z" />
          </svg>
          <div
            style={{ clipPath: 'polygon(8% 0%, 100% 0%, 92% 100%, 0% 100%)' }}
            className="px-4 sm:px-5 py-1.5 bg-[#0d1016]/90 border border-white/12 font-heading text-xs sm:text-sm font-bold uppercase tracking-[0.08em] text-zinc-200"
          >
            {readyCount}
          </div>
        </div>
      </footer>

      {/* Incoming Friend Invite Toast */}
      {incomingInvite && (
        <ArenaInvitePopup
          invite={incomingInvite}
          onAccept={async (inv) => {
            setIncomingInvite(null);
            setInvitedFriend({
              id: inv.fromUserId,
              name: inv.fromName,
              college: '1v1 Squad',
              elo: inv.fromElo,
              avatarId: inv.fromAvatarId,
              inviteId: inv.inviteId,
              isGuestInSquad: true,
              ready: true,
            });
          }}
          onDecline={() => setIncomingInvite(null)}
        />
      )}

      {/* Top-Tab & Invite Modals */}
      <ArenaWarRoomModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        engine={engine}
        invitedFriend={invitedFriend}
        onInviteFriend={setInvitedFriend}
        onOpenJoinModal={onOpenJoinModal}
        onStartDuelNow={handlePlayMatch}
      />

      {/* Callsign / Identity Modal (Opened ON DEMAND when clicking Builder_01 or YOU pad) */}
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
