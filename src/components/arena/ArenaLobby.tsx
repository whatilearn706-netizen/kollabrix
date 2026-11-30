'use client';

import React, { useEffect, useState } from 'react';
import { Bug, ChevronDown, Globe, Swords, Zap } from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import { ArenaIdentitySetupModal } from './ArenaIdentitySetupModal';
import { ArenaRightFriendsWing, type InvitedFriendStage } from './ArenaRightFriendsWing';
import { ArenaInvitePopup } from './ArenaInvitePopup';
import type { LobbyInviteEntry } from '@/app/api/arena/friends/route';
import { supabase } from '@/lib/supabase/client';
import { ArenaWarRoomStage, type StagePadOccupant } from './ArenaWarRoomStage';
import { ArenaWarRoomModals, type WarRoomModalType } from './ArenaWarRoomModals';
import { ArenaMatchPortalModal } from './ArenaMatchPortalModal';
import { CombatModeId, PROVING_GROUNDS_AVATARS } from './arenaTypes';

type Engine = ReturnType<typeof useArenaEngine>;

interface ArenaLobbyProps {
  engine: Engine;
  onOpenJoinModal: () => void;
}

const GAME_MODE_META: Record<
  CombatModeId,
  { title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }
> = {
  blitz: {
    title: 'CODE STRIKE',
    subtitle: '100 HP Laser Duel · Pass tests to fire bolts',
    icon: Zap,
  },
  bug_hunt: {
    title: 'CYBER SABOTAGE',
    subtitle: 'Hack Rival Screen · EMP & Firewall spells',
    icon: Bug,
  },
  web_clash: {
    title: 'ENERGY CLASH',
    subtitle: 'Tug-of-War Beam · Shatter rival core',
    icon: Globe,
  },
  custom: {
    title: 'CRIMSON STORM',
    subtitle: 'Shrinking Zone · Solve to heal & survive',
    icon: Swords,
  },
};

function getAvatarImageUrl(avatarId?: string, customUrl?: string): string | null {
  if (customUrl) return customUrl;
  const match = PROVING_GROUNDS_AVATARS.find((a) => a.id === avatarId);
  return match?.image || PROVING_GROUNDS_AVATARS[0]?.image || null;
}

/**
 * Responsive 3D Dark-Obsidian KΛ ARENA War-Room Lobby.
 * - Left Panel: MATCH SETUP (1v1 / Squad toggle + Game Mode selector opening full Language/Difficulty modal)
 * - Center 3D Stage: Live Three.js rotating Prism + 3D perspective War Room + Player's own ID on Left Pad & Teammate on Right Pad
 * - Right Panel: Live Friends / Add / Requests / Top-5 Wing (ArenaRightFriendsWing in monochrome war-room style)
 */
export function ArenaLobby({ engine }: ArenaLobbyProps) {
  const [activeModal, setActiveModal] = useState<WarRoomModalType>(null);
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [showMatchPortal, setShowMatchPortal] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [duelType, setDuelType] = useState<'1v1' | 'squad'>(
    engine.teamSize === '2v2' ? 'squad' : '1v1'
  );
  const [invitedFriend, setInvitedFriend] = useState<InvitedFriendStage | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<LobbyInviteEntry | null>(null);
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync ?invite=<friend> URL param onto right Challenger Pad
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
        elo: 1200,
        avatarId: inviterModel,
        ready: true,
      });
    }
  }, []);

  // Sync teammate when joining/creating a room via Room Code so BOTH see who is on their team
  useEffect(() => {
    const rm: any = engine.roomData;
    if (!rm) return;
    const myName = (engine.playerName || '').toLowerCase();
    const peer =
      Array.isArray(rm.players)
        ? rm.players.find((p: any) => p?.name && String(p.name).toLowerCase() !== myName)
        : null;
    const hostPeer =
      !peer && rm.hostName && String(rm.hostName).toLowerCase() !== myName
        ? { id: rm.hostId || rm.code, name: rm.hostName, elo: rm.hostElo || 1200, avatarId: 'sentinel' }
        : null;
    const matched = peer || hostPeer;
    if (matched && !invitedFriend) {
      setInvitedFriend({
        id: matched.id || rm.code,
        name: matched.name,
        college: rm.code ? `Room ${rm.code}` : '1v1 Squad',
        elo: matched.elo || 1200,
        avatarId: matched.avatarId || 'sentinel',
        ready: true,
      });
    }
  }, [engine.roomData, engine.playerName, invitedFriend]);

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

  // Every user entering Battle Arena sees THEIR OWN Callsign + Binary UID / ELO (hydrated client-side to avoid SSR mismatch)
  const ownName = mounted
    ? engine.playerName || (engine.userId ? 'CONTENDER' : 'GUEST_01')
    : 'CONTENDER';
  const ownUidLabel = !mounted
    ? 'SYNCING ID...'
    : engine.binaryUid
    ? `ID:${engine.binaryUid} · ${engine.stats.elo} ELO`
    : `${engine.stats.elo} ELO`;

  const youPad: StagePadOccupant = {
    name: ownName,
    uidLabel: ownUidLabel,
    avatarUrl: getAvatarImageUrl(engine.selectedAvatarId, engine.customAvatarUrl),
    avatarId: engine.selectedAvatarId,
  };

  const challengerPad: StagePadOccupant | null = invitedFriend
    ? {
        name: invitedFriend.name,
        uidLabel: `${invitedFriend.college || 'CHALLENGER'} · ${invitedFriend.elo} ELO`,
        avatarUrl: getAvatarImageUrl(invitedFriend.avatarId),
        avatarId: invitedFriend.avatarId || 'sentinel',
      }
    : null;

  const activeModeMeta = GAME_MODE_META[engine.combatMode] || GAME_MODE_META.blitz;
  const ActiveModeIcon = activeModeMeta.icon;
  const langLabel =
    engine.algoLanguage === 'cpp'
      ? 'C++'
      : engine.algoLanguage === 'python'
      ? 'Python'
      : engine.algoLanguage === 'java'
      ? 'Java'
      : 'Web';
  const durationMins = Math.max(1, Math.round((engine.timeLimit || 300) / 60));

  return (
    <div className="relative min-h-screen w-full bg-[#07090d] text-zinc-100 flex flex-col justify-between overflow-x-hidden select-none">
      {/* FULL-VIEWPORT 3D WAR-ROOM STAGE ON DESKTOP */}
      <div className="hidden lg:block fixed inset-0 z-0">
        <ArenaWarRoomStage
          youPad={youPad}
          challengerPad={challengerPad}
          onClickYouPad={() => setShowIdentityModal(true)}
          onClickChallengerPad={() => setActiveModal('invite')}
        />
      </div>

      {/* TOP NAVIGATION HEADER + LOGGED-IN USER'S OWN CALLSIGN/ID PILL */}
      <header className="relative z-30 w-full px-2.5 sm:px-5 pt-2.5 sm:pt-4 flex items-center justify-between gap-2 sm:gap-3">
        <nav
          aria-label="Arena navigation"
          className="inline-flex items-center gap-2 sm:gap-7 px-2.5 sm:px-5 h-10 sm:h-12 rounded-lg bg-[#0c0e13]/85 border border-white/10 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.65)] min-w-0 max-w-[calc(100vw-104px)] sm:max-w-none overflow-x-auto"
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
          className="h-10 sm:h-12 px-2.5 sm:px-5 rounded-lg bg-[#14171d]/85 hover:bg-[#1c2029]/90 border border-white/15 backdrop-blur-md text-[10.5px] sm:text-xs font-mono font-semibold text-zinc-100 shadow-[0_8px_24px_rgba(0,0,0,0.55)] shrink-0 max-w-[82px] sm:max-w-[220px] truncate transition-colors cursor-pointer inline-flex items-center gap-2"
        >
          <span className="truncate">{ownName}</span>
          {engine.binaryUid && (
            <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-cyan-200">
              ID:{engine.binaryUid}
            </span>
          )}
        </button>
      </header>

      {/* Live Stage Notice Toast (e.g. Friend Invited / Joined) */}
      {stageNotice && (
        <div className="relative z-30 mx-auto mt-2 px-4 py-1.5 rounded-full bg-[#0c0f16]/90 border border-emerald-400/35 text-xs font-mono text-emerald-200 shadow-lg backdrop-blur-md">
          {stageNotice}
        </div>
      )}

      {/* MOBILE / TABLET 3D STAGE PREVIEW (< 1024px) */}
      <div className="lg:hidden relative w-full aspect-[16/10] sm:aspect-[16/9] mt-2">
        <ArenaWarRoomStage
          youPad={youPad}
          challengerPad={challengerPad}
          onClickYouPad={() => setShowIdentityModal(true)}
          onClickChallengerPad={() => setActiveModal('invite')}
        />
      </div>

      {/* LEFT ("MATCH SETUP" with 3D tilt + Game Modes) & RIGHT ("FRIENDS / ADD / REQ / TOP 5" Wing) */}
      <main className="relative z-20 w-full flex-1 flex flex-col lg:flex-row items-stretch lg:items-start justify-between gap-4 px-3 sm:px-5 pt-3 lg:pt-8 pb-4 lg:pb-0 pointer-events-none">
        {/* LEFT CARD: MATCH SETUP (Game Modes button opens full Mode/Language/Level modal; Invite button removed) */}
        <section
          aria-label="Match Setup"
          style={{
            transform: 'perspective(1100px) rotateY(6deg)',
            transformOrigin: 'left center',
          }}
          className="pointer-events-auto w-full lg:w-[272px] xl:w-[290px] rounded-xl bg-[#0b0e13]/86 border border-white/12 p-4 sm:p-5 backdrop-blur-md shadow-[0_18px_50px_rgba(0,0,0,0.8)]"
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

          {/* Interactive Game Mode Selector -> Tapping opens full Game Modes + Language + Level selector */}
          <div className="mt-5 space-y-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-zinc-400 block">
              ARENA GAME MODE
            </span>
            <button
              type="button"
              onClick={() => setShowMatchPortal(true)}
              className="w-full text-left p-3 rounded-lg bg-[#12161e]/95 hover:bg-[#191f2b] border border-white/18 hover:border-white/35 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ActiveModeIcon className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="font-heading text-xs sm:text-sm font-black uppercase tracking-wider text-white truncate">
                    {activeModeMeta.title}
                  </span>
                </div>
                <ChevronDown className="w-4 h-4 text-zinc-400 group-hover:text-white shrink-0" />
              </div>
              <p className="mt-1 text-[10.5px] text-zinc-400 truncate">
                {activeModeMeta.subtitle}
              </p>
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-white/[0.08] border border-white/12 font-mono text-[10px] font-bold uppercase text-zinc-100">
                  {langLabel}
                </span>
                <span className="px-2 py-0.5 rounded bg-white/[0.08] border border-white/12 font-mono text-[10px] font-bold capitalize text-zinc-200">
                  {engine.difficulty}
                </span>
                <span className="px-2 py-0.5 rounded bg-white/[0.08] border border-white/12 font-mono text-[10px] font-bold text-zinc-300">
                  {durationMins}m
                </span>
              </div>
            </button>
          </div>
        </section>

        {/* RIGHT PANEL: Full Real-Time Friends / Add / Requests / Top 5 Wing (replaces Challenge Brief) */}
        <ArenaRightFriendsWing
          variant="warroom"
          engine={engine}
          invitedFriend={invitedFriend}
          onInviteFriend={setInvitedFriend}
          onIncomingInvite={setIncomingInvite}
          onNotify={(msg) => {
            setStageNotice(msg);
            setTimeout(() => setStageNotice(null), 4000);
          }}
        />
      </main>

      {/* BOTTOM ACTION BAR: CENTERED "FIND OPPONENT" ONLY (Star & 1/2 READY removed) */}
      <footer className="relative z-30 w-full px-4 sm:px-6 pb-3 sm:pb-4 pt-1 flex items-end justify-center">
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
            {invitedFriend ? 'START 1V1 MATCH' : 'FIND OPPONENT'}
          </span>
        </button>
      </footer>

      {/* Incoming Friend Invite Toast */}
      {incomingInvite && (
        <ArenaInvitePopup
          invite={incomingInvite}
          onAccept={async (inv) => {
            setIncomingInvite(null);
            if (engine.userId) {
              await fetch('/api/arena/friends', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'respond_invite',
                  userId: engine.userId,
                  inviteId: inv.inviteId,
                  accept: true,
                  guestName: ownName,
                  guestAvatarId: engine.selectedAvatarId,
                  guestElo: engine.stats.elo,
                }),
              }).catch(() => {});
              try {
                const ch = supabase.channel(`arena_social_${inv.fromUserId}`);
                ch.subscribe((s) => {
                  if (s === 'SUBSCRIBED') {
                    ch.send({ type: 'broadcast', event: 'social_refresh', payload: {} });
                    setTimeout(() => supabase.removeChannel(ch), 1500);
                  }
                });
              } catch {}
            }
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
            setStageNotice(`⚡ Joined ${inv.fromName}'s 1v1 Lobby!`);
            setTimeout(() => setStageNotice(null), 4000);
          }}
          onDecline={async (inv) => {
            setIncomingInvite(null);
            if (engine.userId) {
              fetch('/api/arena/friends', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'respond_invite',
                  userId: engine.userId,
                  inviteId: inv.inviteId,
                  accept: false,
                }),
              }).catch(() => {});
            }
          }}
        />
      )}

      {/* Full Game Modes + Language + Difficulty Selector Modal */}
      {showMatchPortal && (
        <div className="pointer-events-auto">
          <ArenaMatchPortalModal
            engine={engine}
            onEnterMatch={() => setShowMatchPortal(false)}
            onOpenJoinModal={() => {
              setShowMatchPortal(false);
              setActiveModal('invite');
            }}
            onClose={() => setShowMatchPortal(false)}
          />
        </div>
      )}

      {/* Top-Tab & Invite Challenger / Join by Code Modals */}
      <ArenaWarRoomModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        engine={engine}
        youName={ownName}
        youUidLabel={ownUidLabel}
        invitedFriend={invitedFriend}
        onInviteFriend={setInvitedFriend}
        onStartDuelNow={handlePlayMatch}
      />

      {/* Callsign / Identity Modal (Opened on demand) */}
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
