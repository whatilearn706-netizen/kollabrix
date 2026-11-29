'use client';

import React, { useEffect, useState } from 'react';
import { useArenaEngine } from './useArenaEngine';
import { ArenaIdentitySetupModal } from './ArenaIdentitySetupModal';
import { Arena3DHangarWorld } from './Arena3DHangarWorld';
import { ArenaLeftOpsRail } from './ArenaLeftOpsRail';
import { ArenaRightFriendsWing, InvitedFriendStage } from './ArenaRightFriendsWing';
import { ArenaInvitePopup } from './ArenaInvitePopup';
import type { LobbyInviteEntry } from '@/app/api/arena/friends/route';
import { supabase } from '@/lib/supabase/client';
import { ArenaMatchPortalModal } from './ArenaMatchPortalModal';
import { ArenaTopHudBar } from './ArenaTopHudBar';
import { ArenaBottomDock } from './ArenaBottomDock';

type Engine = ReturnType<typeof useArenaEngine>;

interface ArenaLobbyProps {
  engine: Engine;
  onOpenJoinModal: () => void;
}

/**
 * Stage 1: Full-Viewport Kollabrix 3D Dark-Luxury Esports Lobby.
 * Anchors HUD cleanly in the 4 outer corners so the center Neon Portal, wet floor reflection,
 * and solo/duo Mixamo Warriors take full visual center stage.
 */
export function ArenaLobby({ engine, onOpenJoinModal }: ArenaLobbyProps) {
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [showMatchPortal, setShowMatchPortal] = useState(false);
  const [matchConfigured, setMatchConfigured] = useState(false);
  const [invitedFriend, setInvitedFriend] = useState<InvitedFriendStage | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<LobbyInviteEntry | null>(null);
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  const handlePlayMatch = async () => {
    // 1. If a friend is invited onto the stage, create a live 1v1 room (auto-starting as soon as friend joins)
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

    // 2. Solo Match -> Random Opponent / Custom Room
    if (engine.combatMode === 'custom') {
      engine.createCustomRoom();
    } else {
      engine.launchInstantMatch(false);
    }
  };

  const needsFirstSetup = !engine.hasCompletedIdentitySetup;

  // Automatically reflect ?invite=<friend>&model=<id> URL invite onto the 3D Neon Stage so both players see each other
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
      });
      setStageNotice(`⚡ Joined ${cleanName}'s 1v1 Neon Stage — ready for battle!`);
    }
  }, []);

  return (
    <div className="relative z-10 min-h-screen w-full flex flex-col justify-between overflow-hidden pointer-events-none">
      {/* FULL-SCREEN INTERACTIVE 3D NEON STAGE + SOLO/DUO MIXAMO WARRIORS */}
      <div className="pointer-events-auto">
        <Arena3DHangarWorld
          avatarId={engine.selectedAvatarId}
          algoLanguage={engine.algoLanguage}
          combatMode={engine.combatMode}
          playerName={engine.playerName}
          playerCollege={engine.playerCollege}
          tier={engine.stats.tier}
          elo={engine.stats.elo}
          wins={engine.stats.wins}
          losses={engine.stats.losses}
          winStreak={engine.stats.winStreak}
          teamSize={engine.teamSize}
          paused={showMatchPortal || showIdentityModal || needsFirstSetup}
          friendPartner={
            invitedFriend
              ? { id: invitedFriend.id, name: invitedFriend.name, avatarId: invitedFriend.avatarId }
              : null
          }
        />
      </div>

      {/* #1 TOP HUD BAR: Combatant Plate + Currencies + Utility/Exit Icons */}
      <ArenaTopHudBar
        engine={engine}
        onOpenIdentity={() => setShowIdentityModal(true)}
        onOpenJoinModal={onOpenJoinModal}
      />

      {/* Mobile-Only Crest (Desktop/Tablet renders brand inside Top-Right trapezoid) */}
      <div className="md:hidden flex justify-center pt-1.5 relative z-20">
        <div className="inline-flex items-center gap-2.5 px-6 py-2 rounded-full bg-gradient-to-b from-[#161229]/95 via-[#0B0916]/95 to-[#06050D]/95 border border-fuchsia-400/30 border-t-cyan-200/45 shadow-[0_10px_30px_rgba(0,0,0,0.85)]">
          <span className="w-1.5 h-1.5 rotate-45 bg-cyan-400" />
          <span className="font-heading font-black text-xs sm:text-sm tracking-[0.14em] [word-spacing:0.35em] uppercase bg-gradient-to-b from-white via-zinc-100 to-zinc-400 bg-clip-text text-transparent">
            THE PROVING GROUNDS
          </span>
          <span className="w-1.5 h-1.5 rotate-45 bg-fuchsia-400" />
        </div>
      </div>

      {/* #2 & #3 OUTER HUD WINGS: Flush Far-Left Ops Rail + Flush Far-Right Friends/Top 5 Strip */}
      <main className="relative z-20 w-full flex-1 flex items-center justify-between gap-4 my-auto py-3">
        <ArenaLeftOpsRail engine={engine} />

        {/* Subtle Dual-Warrior Stage Tag when a Friend steps beside you */}
        <div className="flex-1 flex flex-col items-center justify-end pb-4 self-stretch">
          {invitedFriend && (
            <div className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full bg-[#090714]/88 border border-fuchsia-400/40 backdrop-blur-xl shadow-[0_0_24px_rgba(217,70,239,0.25)]">
              <span className="font-mono text-[10px] font-black text-cyan-300">
                {engine.playerName}
              </span>
              <span className="font-mono text-[9px] font-black text-fuchsia-400">VS</span>
              <span className="font-mono text-[10px] font-black text-white">
                {invitedFriend.name}
              </span>
            </div>
          )}
        </div>

        <ArenaRightFriendsWing
          engine={engine}
          invitedFriend={invitedFriend}
          onInviteFriend={setInvitedFriend}
          onIncomingInvite={setIncomingInvite}
          onNotify={setStageNotice}
        />
      </main>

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
                  guestName: engine.playerName,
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
              ready: false,
            });
            setStageNotice(`⚡ Joined ${inv.fromName}'s 1v1 Lobby! Tap READY on the right panel.`);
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
              try {
                const ch = supabase.channel(`arena_social_${inv.fromUserId}`);
                ch.subscribe((s) => {
                  if (s === 'SUBSCRIBED') {
                    ch.send({
                      type: 'broadcast',
                      event: 'invite_declined',
                      payload: { fromName: engine.playerName },
                    });
                    setTimeout(() => supabase.removeChannel(ch), 1500);
                  }
                });
              } catch {}
            }
          }}
        />
      )}

      {/* #4 & #5 BOTTOM DOCKS: Left Feed/Loadout + Right Mode Pod/Deploy CTA */}
      <ArenaBottomDock
        engine={engine}
        matchConfigured={matchConfigured}
        invitedFriend={invitedFriend}
        stageNotice={stageNotice}
        onOpenMatchPortal={() => setShowMatchPortal(true)}
        onOpenJoinModal={onOpenJoinModal}
        onPlayMatch={handlePlayMatch}
      />

      {/* Mode & Stack Selector Modal */}
      {showMatchPortal && (
        <div className="pointer-events-auto">
          <ArenaMatchPortalModal
            engine={engine}
            onEnterMatch={() => {
              setMatchConfigured(true);
              setShowMatchPortal(false);
            }}
            onOpenJoinModal={onOpenJoinModal}
            onClose={() => setShowMatchPortal(false)}
          />
        </div>
      )}

      {/* First-Time Onboarding Gate OR Profile Editor */}
      {(needsFirstSetup || showIdentityModal) && (
        <div className="pointer-events-auto">
          <ArenaIdentitySetupModal
            initialCallsign={engine.playerName}
            initialAvatarId={engine.selectedAvatarId}
            initialCustomUrl={engine.customAvatarUrl}
            binaryUid={engine.binaryUid}
            isFirstEntry={needsFirstSetup && !showIdentityModal}
            isGuest={engine.isGuest}
            userId={engine.userId}
            onOpenAuth={engine.openAuthForArena}
            onConfirm={async (name, avId, custom) => {
              const res = await engine.saveGamerIdentity(name, avId, custom);
              if (!res || res.ok) {
                setShowIdentityModal(false);
              }
              return res;
            }}
            onCancel={() => setShowIdentityModal(false)}
          />
        </div>
      )}
    </div>
  );
}
