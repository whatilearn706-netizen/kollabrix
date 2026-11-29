'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Swords,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import type { TopDuelistEntry } from '@/app/api/arena/top-duelists/route';
import type { LobbyInviteEntry, PresenceStatus } from '@/app/api/arena/friends/route';
import { ModelAvatar } from './ArenaIdentitySetupModal';
import { supabase } from '@/lib/supabase/client';

export interface InvitedFriendStage {
  id: string;
  name: string;
  college: string;
  elo: number;
  avatarId: string;
  inviteId?: string;
  isGuestInSquad?: boolean;
  ready?: boolean;
}

interface SocialFriendCard {
  userId: string;
  binaryUid?: string;
  name: string;
  college: string;
  elo: number;
  avatarId: string;
  status: PresenceStatus;
  matchMinutes?: number;
  pendingOutgoing?: boolean;
}

interface ArenaRightFriendsWingProps {
  engine: ReturnType<typeof useArenaEngine>;
  invitedFriend: InvitedFriendStage | null;
  onInviteFriend: (friend: InvitedFriendStage | null) => void;
  onIncomingInvite?: (invite: LobbyInviteEntry | null) => void;
  onNotify?: (msg: string) => void;
  variant?: 'cyber' | 'warroom';
}

const AVATAR_KEYS = ['walker', 'ronin', 'sentinel', 'coder', 'architect'];

function pickAvatarForUser(userId: string, idx: number, persistedAvatarId?: string): string {
  if (persistedAvatarId && AVATAR_KEYS.includes(persistedAvatarId)) {
    return persistedAvatarId;
  }
  let hash = idx;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return AVATAR_KEYS[hash % AVATAR_KEYS.length] || 'sentinel';
}

const STATUS_DOT: Record<PresenceStatus, string> = {
  online: 'bg-emerald-400',
  in_lobby: 'bg-cyan-400',
  in_match: 'bg-amber-400',
  offline: 'bg-zinc-500',
};

function formatStatusLabel(status: PresenceStatus, matchMinutes?: number): string {
  if (status === 'online') return 'ONLINE · READY';
  if (status === 'in_lobby') return 'IN LOBBY';
  if (status === 'in_match') return `IN MATCH · ${matchMinutes || 1}m`;
  return 'OFFLINE';
}

/**
 * Free Fire / BGMI-Style Right Friends Wing:
 * - Tabs: FRIENDS (sorted by live status + Invite/Reserve), ADD (Search UID/Name + Recommended), REQ (Accept/Decline), TOP 5
 * - Active 1v1 Squad banner with Ready / Waiting sync
 */
export function ArenaRightFriendsWing({
  engine,
  invitedFriend,
  onInviteFriend,
  onIncomingInvite,
  onNotify,
  variant = 'cyber',
}: ArenaRightFriendsWingProps) {
  const isWarRoom = variant === 'warroom';
  const [tab, setTab] = useState<'friends' | 'add' | 'requests' | 'duelists'>('friends');
  const [collapsed, setCollapsed] = useState(false);
  const [duelists, setDuelists] = useState<TopDuelistEntry[]>([]);
  const [friends, setFriends] = useState<SocialFriendCard[]>([]);
  const [requests, setRequests] = useState<SocialFriendCard[]>([]);
  const [recommended, setRecommended] = useState<SocialFriendCard[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});
  const [pendingInviteTo, setPendingInviteTo] = useState<string | null>(null);
  const [reservedMap, setReservedMap] = useState<Record<string, boolean>>({});

  const activeUid = engine.userId || '';

  const fetchSocialGraph = useCallback(async () => {
    try {
      const [topRes, socRes] = await Promise.all([
        fetch(`/api/arena/top-duelists?_t=${Date.now()}`, { cache: 'no-store' }),
        fetch(
          `/api/arena/friends?userId=${encodeURIComponent(activeUid)}&q=${encodeURIComponent(searchQ)}&_t=${Date.now()}`,
          { cache: 'no-store' }
        ),
      ]);

      const topData = topRes.ok ? await topRes.json() : null;
      if (topData?.success && Array.isArray(topData.duelists)) {
        setDuelists(topData.duelists.slice(0, 5));
      }

      const socData = socRes.ok ? await socRes.json() : null;
      if (socData?.success) {
        setFriends(Array.isArray(socData.friends) ? socData.friends : []);
        setRequests(Array.isArray(socData.requests) ? socData.requests : []);
        setRecommended(Array.isArray(socData.recommended) ? socData.recommended : []);

        if (Array.isArray(socData.invites) && socData.invites.length > 0) {
          onIncomingInvite?.(socData.invites[0]);
        }

        // Host sees Guest join & toggle Ready live ONLY after Guest accepts
        if (socData.outgoingInvite?.status === 'accepted') {
          setPendingInviteTo(null);
          const out = socData.outgoingInvite as LobbyInviteEntry;
          onInviteFriend({
            id: out.toUserId,
            name: out.guestName || 'Friend',
            college: '1v1 Squad',
            elo: out.guestElo || 1200,
            avatarId: out.guestAvatarId || 'sentinel',
            inviteId: out.inviteId,
            isGuestInSquad: false,
            ready: Boolean(out.guestReady),
          });
        } else if (socData.outgoingInvite?.status === 'pending') {
          setPendingInviteTo(socData.outgoingInvite.toUserId);
        } else {
          setPendingInviteTo(null);
          if (
            activeUid &&
            !socData.joinedInvite &&
            invitedFriend &&
            !invitedFriend.id.startsWith('invite-')
          ) {
            // Partner left, declined, or invite expired — clear stage on both screens
            onInviteFriend(null);
          }
        }

        // If Friend (Guest) was pulled into Host's active battle room, auto-enter that room
        if (socData.joinedInvite?.roomCode && engine.stage === 'lobby') {
          engine.joinRoomByCode(socData.joinedInvite.roomCode);
        }
      }
    } catch {
    } finally {
      setLoaded(true);
    }
  }, [activeUid, searchQ, invitedFriend, engine.stage, onIncomingInvite, onInviteFriend]);

  // Initial load + polling + ELO update listener
  useEffect(() => {
    fetchSocialGraph();
    const poll = setInterval(fetchSocialGraph, 3500);
    window.addEventListener('kollabrix:arena-elo-updated', fetchSocialGraph);
    return () => {
      clearInterval(poll);
      window.removeEventListener('kollabrix:arena-elo-updated', fetchSocialGraph);
    };
  }, [fetchSocialGraph]);

  // Presence Heartbeat (every 20s) + Realtime Invite Listener for signed-in users
  useEffect(() => {
    if (!activeUid) return;
    const sendHeartbeat = () => {
      fetch('/api/arena/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'heartbeat',
          userId: activeUid,
          status: invitedFriend ? 'in_lobby' : 'online',
          name: engine.playerName,
          avatarId: engine.selectedAvatarId,
          elo: engine.stats.elo,
          college: engine.playerCollege,
        }),
      }).catch(() => {});
    };

    sendHeartbeat();
    const hbTimer = setInterval(sendHeartbeat, 20000);

    let channel: any = null;
    try {
      channel = supabase
        .channel(`arena_social_${activeUid}`)
        .on('broadcast', { event: 'lobby_invite' }, ({ payload }) => {
          if (payload?.invite) {
            onIncomingInvite?.(payload.invite);
          }
        })
        .on('broadcast', { event: 'match_room_ready' }, ({ payload }) => {
          if (payload?.roomCode && engine.stage === 'lobby') {
            engine.joinRoomByCode(payload.roomCode);
          }
        })
        .on('broadcast', { event: 'lobby_left' }, () => {
          setPendingInviteTo(null);
          onInviteFriend(null);
          fetchSocialGraph();
        })
        .on('broadcast', { event: 'invite_declined' }, ({ payload }) => {
          setPendingInviteTo(null);
          onInviteFriend(null);
          if (payload?.fromName) {
            onNotify?.(`✕ ${payload.fromName} declined your 1v1 invite.`);
          }
          fetchSocialGraph();
        })
        .on('broadcast', { event: 'social_refresh' }, () => {
          fetchSocialGraph();
        })
        .subscribe();
    } catch {}

    return () => {
      clearInterval(hbTimer);
      if (channel) {
        try {
          supabase.removeChannel(channel);
        } catch {}
      }
    };
  }, [
    activeUid,
    invitedFriend,
    engine.playerName,
    engine.selectedAvatarId,
    engine.stats.elo,
    engine.playerCollege,
    onIncomingInvite,
    fetchSocialGraph,
  ]);

  const handleInviteToStage = async (
    target: { userId: string; name: string; college: string; elo: number; avatarId?: string },
    idx: number
  ) => {
    if (invitedFriend?.id === target.userId) {
      if (activeUid) {
        fetch('/api/arena/friends', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'leave_lobby',
            userId: activeUid,
            inviteId: invitedFriend.inviteId,
            partnerUserId: target.userId,
          }),
        }).catch(() => {});
        try {
          const ch = supabase.channel(`arena_social_${target.userId}`);
          ch.subscribe((s) => {
            if (s === 'SUBSCRIBED') {
              ch.send({
                type: 'broadcast',
                event: 'lobby_left',
                payload: { fromUserId: activeUid },
              });
              setTimeout(() => supabase.removeChannel(ch), 1500);
            }
          });
        } catch {}
      }
      onInviteFriend(null);
      return;
    }

    const avatarId = pickAvatarForUser(target.userId, idx, target.avatarId);

    // Send real invite if signed in — do NOT spawn them on stage until they click ACCEPT
    if (activeUid) {
      setPendingInviteTo(target.userId);
      try {
        const res = await fetch('/api/arena/friends', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'send_invite',
            userId: activeUid,
            targetUserId: target.userId,
            hostName: engine.playerName,
            hostAvatarId: engine.selectedAvatarId,
            hostElo: engine.stats.elo,
            mode: engine.combatMode,
            stack: engine.algoLanguage,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (data?.invite) {
          try {
            const ch = supabase.channel(`arena_social_${target.userId}`);
            ch.subscribe((s) => {
              if (s === 'SUBSCRIBED') {
                ch.send({
                  type: 'broadcast',
                  event: 'lobby_invite',
                  payload: { invite: data.invite },
                });
                setTimeout(() => supabase.removeChannel(ch), 1500);
              }
            });
          } catch {}
        }
      } catch {}
      onNotify?.(`📨 Invite sent to ${target.name} — waiting for them to accept...`);
      return;
    }

    // Guest preview fallback (not signed in): preview partner on stage locally
    onInviteFriend({
      id: target.userId,
      name: target.name,
      college: target.college,
      elo: target.elo,
      avatarId,
      ready: true,
    });
    onNotify?.(`⚡ Previewing 1v1 Stage with ${target.name}. Sign in to invite real friends.`);
  };

  const handleReserveFriend = async (target: SocialFriendCard) => {
    setReservedMap((prev) => ({ ...prev, [target.userId]: true }));
    if (activeUid) {
      fetch('/api/arena/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reserve_friend',
          userId: activeUid,
          targetUserId: target.userId,
          fromName: engine.playerName,
        }),
      }).catch(() => {});
    }
    onNotify?.(`🔔 Reserved ${target.name} — they'll be notified when their match ends.`);
  };

  const handleAddFriend = async (target: SocialFriendCard) => {
    if (!activeUid) {
      engine.openAuthForArena();
      return;
    }
    setSentMap((prev) => ({ ...prev, [target.userId]: true }));
    await fetch('/api/arena/friends', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'send_request',
        userId: activeUid,
        targetUserId: target.userId,
      }),
    }).catch(() => {});
    onNotify?.(`✓ Friend request sent to ${target.name}`);
  };

  const handleRespondRequest = async (fromUserId: string, accept: boolean) => {
    if (!activeUid) return;
    setRequests((prev) => prev.filter((r) => r.userId !== fromUserId));
    await fetch('/api/arena/friends', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: accept ? 'accept_request' : 'decline_request',
        userId: activeUid,
        fromUserId,
      }),
    }).catch(() => {});
    fetchSocialGraph();
  };

  const handleToggleGuestReady = async () => {
    if (!invitedFriend?.inviteId || !activeUid) return;
    const nextReady = !invitedFriend.ready;
    onInviteFriend({ ...invitedFriend, ready: nextReady });
    await fetch('/api/arena/friends', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'set_ready',
        userId: activeUid,
        inviteId: invitedFriend.inviteId,
        ready: nextReady,
      }),
    }).catch(() => {});
  };

  const handleRemoveMemberFromStage = async () => {
    if (!invitedFriend) return;
    const partnerId = invitedFriend.id;
    const invId = invitedFriend.inviteId;
    setPendingInviteTo(null);
    onInviteFriend(null);

    if (activeUid) {
      await fetch('/api/arena/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'leave_lobby',
          userId: activeUid,
          inviteId: invId,
          partnerUserId: partnerId,
        }),
      }).catch(() => {});
      try {
        const ch = supabase.channel(`arena_social_${partnerId}`);
        ch.subscribe((s) => {
          if (s === 'SUBSCRIBED') {
            ch.send({
              type: 'broadcast',
              event: 'lobby_left',
              payload: { fromUserId: activeUid },
            });
            setTimeout(() => supabase.removeChannel(ch), 1500);
          }
        });
      } catch {}
    }
  };

  if (collapsed) {
    return (
      <aside className={`${isWarRoom ? 'flex justify-end' : 'hidden lg:flex'} items-center relative z-20 pointer-events-auto`}>
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand Friends & Duelists"
          aria-label="Expand Friends & Duelists"
          className={`flex flex-col items-center gap-2 py-4 px-2.5 backdrop-blur-2xl shadow-[0_16px_40px_rgba(0,0,0,0.85)] cursor-pointer transition-all ${
            isWarRoom
              ? 'rounded-xl bg-[#0b0e13]/88 hover:bg-[#141822] border border-white/15 text-zinc-300 hover:text-white'
              : 'bg-[#07050E]/82 hover:bg-[#141029] border-y border-l border-white/15 text-zinc-300 hover:text-cyan-300'
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
          <Users className={`w-4 h-4 ${isWarRoom ? 'text-white' : 'text-fuchsia-300'}`} />
          <span className="font-mono text-[8px] font-black tracking-widest [writing-mode:vertical-rl]">
            FRIENDS
          </span>
        </button>
      </aside>
    );
  }

  // Every new user starts with 0 friends until they search/add & accept requests
  const displayFriends: SocialFriendCard[] = friends;

  return (
    <aside
      className={`${
        isWarRoom ? 'flex w-full lg:w-[292px] xl:w-[312px]' : 'hidden lg:flex w-[288px] xl:w-[312px]'
      } flex-col shrink-0 relative z-20 pointer-events-auto`}
    >
      <div
        style={{
          transform: isWarRoom ? 'perspective(1100px) rotateY(-6deg)' : 'perspective(1000px) rotateY(-7deg)',
          transformOrigin: 'right center',
        }}
        className={`relative backdrop-blur-2xl overflow-hidden ${
          isWarRoom
            ? 'rounded-xl bg-[#0b0e13]/86 border border-white/12 shadow-[0_18px_50px_rgba(0,0,0,0.82)]'
            : 'bg-[#07050E]/78 border-y border-l border-white/15 shadow-[-12px_20px_50px_rgba(0,0,0,0.85)]'
        }`}
      >
        <div
          className={`absolute inset-x-0 top-0 h-[1.5px] ${
            isWarRoom
              ? 'bg-gradient-to-r from-transparent via-white/35 to-transparent'
              : 'bg-gradient-to-r from-cyan-400 via-violet-400 to-fuchsia-500'
          }`}
        />

        {/* Header: 4 Compact Tabs + Collapse */}
        <div className="flex items-center justify-between gap-1 px-2.5 py-2.5 border-b border-white/12">
          <div className="flex items-center gap-0.5 bg-white/[0.04] p-0.5 border border-white/10 rounded-md flex-1">
            <button
              type="button"
              onClick={() => setTab('friends')}
              className={`flex-1 py-1 px-1.5 rounded font-mono text-[8.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer ${
                tab === 'friends'
                  ? isWarRoom
                    ? 'bg-white/15 text-white border border-white/25'
                    : 'bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/40'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Users className="w-2.5 h-2.5" />
              <span>FRIENDS</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('add')}
              className={`flex-1 py-1 px-1.5 rounded font-mono text-[8.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer ${
                tab === 'add'
                  ? isWarRoom
                    ? 'bg-white/15 text-white border border-white/25'
                    : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <UserPlus className="w-2.5 h-2.5" />
              <span>ADD</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`relative flex-1 py-1 px-1.5 font-mono text-[8.5px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer ${
                tab === 'requests'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>REQ</span>
              {requests.length > 0 && (
                <span className="px-1 bg-rose-500 text-white text-[7px] font-black leading-tight">
                  {requests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('duelists')}
              title="Top 5 Duelists"
              className={`py-1 px-1.5 font-mono text-[8.5px] font-black flex items-center justify-center transition-all cursor-pointer ${
                tab === 'duelists'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Trophy className="w-3 h-3" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Collapse Panel"
            aria-label="Collapse Friends Panel"
            className="w-6 h-6 bg-white/[0.04] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Active Stage Partner Banner — visible ONLY to Squad Leader */}
        {invitedFriend && !invitedFriend.isGuestInSquad && (
          <div className="px-3 py-2 bg-gradient-to-r from-fuchsia-500/20 via-violet-500/12 to-transparent border-b border-fuchsia-400/35 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-black text-white truncate">
                  1V1: {invitedFriend.name}
                </p>
                <p className="font-mono text-[8px] uppercase text-emerald-300">
                  ON STAGE · LEADER VIEW
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRemoveMemberFromStage}
              title={`Remove ${invitedFriend.name} from 1v1 Stage`}
              className="w-6 h-6 bg-black/40 hover:bg-rose-950/70 flex items-center justify-center text-zinc-300 hover:text-rose-300 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: MY FRIENDS */}
        {tab === 'friends' && (
          <div className="divide-y divide-white/[0.08] max-h-[320px] overflow-y-auto">
            {!loaded ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="h-14 bg-white/[0.02] animate-pulse" />
              ))
            ) : displayFriends.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-2">
                <p className="text-[11px] font-mono text-zinc-300 font-bold">
                  0 Friends Yet
                </p>
                <p className="text-[10px] font-mono text-zinc-400 leading-relaxed">
                  {activeUid
                    ? 'Open ADD and search by Binary ID (e.g. 1, 10, 11) or Name to add friends.'
                    : 'Sign in or open ADD to search contenders by Binary ID or Name.'}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('add')}
                  className="mt-1 px-3 py-1.5 bg-cyan-500/18 hover:bg-cyan-500/30 border border-cyan-400/45 font-mono text-[9.5px] font-black text-cyan-200 cursor-pointer"
                >
                  + ADD FRIENDS
                </button>
              </div>
            ) : (
              displayFriends.slice(0, 6).map((b, i) => {
                const isJoined = invitedFriend?.id === b.userId;
                const isReserved = Boolean(reservedMap[b.userId]);
                return (
                  <div
                    key={b.userId}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-3 transition-colors ${
                      isJoined ? 'bg-fuchsia-500/15' : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative w-9 h-9 border border-white/15 bg-[#120D22] overflow-hidden shrink-0">
                        <ModelAvatar avatarId={b.avatarId} alt={b.name} />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 border border-[#07050E] ${
                            STATUS_DOT[b.status]
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-xs font-bold text-white truncate">{b.name}</p>
                          {b.binaryUid && (
                            <span className="px-1 py-[1px] bg-fuchsia-500/20 border border-fuchsia-400/40 font-mono text-[8px] font-black text-fuchsia-200 shrink-0">
                              #{b.binaryUid}
                            </span>
                          )}
                        </div>
                        <p className="text-[9.5px] font-mono text-zinc-400 truncate flex items-center gap-1">
                          <span className="text-cyan-300 font-bold">{b.elo}</span>
                          <span>·</span>
                          <span
                            className={
                              b.status === 'online'
                                ? 'text-emerald-300'
                                : b.status === 'in_match'
                                  ? 'text-amber-300'
                                  : 'text-zinc-400'
                            }
                          >
                            {formatStatusLabel(b.status, b.matchMinutes)}
                          </span>
                        </p>
                      </div>
                    </div>

                    {b.status === 'in_match' ? (
                      <button
                        type="button"
                        onClick={() => handleReserveFriend(b)}
                        title="Reserve / Notify when match ends"
                        className={`w-7 h-7 border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                          isReserved
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : 'bg-amber-500/10 hover:bg-amber-500/25 border-amber-400/35 text-amber-300'
                        }`}
                      >
                        <BellRing className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleInviteToStage(b, i)}
                        disabled={(b.status === 'offline' && friends.length > 0) || pendingInviteTo === b.userId}
                        title={
                          isJoined
                            ? 'Remove from 1v1 Stage'
                            : pendingInviteTo === b.userId
                              ? `Waiting for ${b.name} to accept...`
                              : `Invite ${b.name} to 1v1 Stage`
                        }
                        className={`h-7 border flex items-center justify-center transition-all cursor-pointer shrink-0 disabled:opacity-55 disabled:cursor-not-allowed ${
                          pendingInviteTo === b.userId
                            ? 'px-2 bg-amber-500/20 border-amber-400/50 text-amber-200 font-mono text-[8px] font-black'
                            : isJoined
                              ? 'w-7 bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-200'
                              : 'w-7 bg-cyan-500/12 hover:bg-cyan-500/25 border-cyan-400/35 text-cyan-300 hover:scale-105'
                        }`}
                      >
                        {pendingInviteTo === b.userId ? (
                          'SENT'
                        ) : isJoined ? (
                          <Swords className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: ADD FRIENDS (UID / Name Search + Recommended) */}
        {tab === 'add' && (
          <div className="p-2.5 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search Binary ID (1, 10...) or Name"
                className="w-full pl-8 pr-2.5 py-2 bg-white/[0.05] border border-white/15 focus:border-cyan-400/60 outline-none font-mono text-[10.5px] text-white placeholder:text-zinc-500"
              />
            </div>
            <div className="divide-y divide-white/[0.08] max-h-[260px] overflow-y-auto">
              {recommended.length === 0 ? (
                <p className="text-[10px] font-mono text-zinc-400 py-4 text-center">
                  No matching players found.
                </p>
              ) : (
                recommended.slice(0, 6).map((c) => {
                  const isSent = c.pendingOutgoing || sentMap[c.userId];
                  return (
                    <div
                      key={c.userId}
                      className="flex items-center justify-between gap-2 py-2.5 hover:bg-white/[0.03]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 border border-white/15 bg-[#120D22] overflow-hidden shrink-0">
                          <ModelAvatar avatarId={c.avatarId} alt={c.name} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="text-[11px] font-bold text-white truncate">{c.name}</p>
                            {c.binaryUid && (
                              <span className="px-1 py-[1px] bg-fuchsia-500/20 border border-fuchsia-400/40 font-mono text-[8px] font-black text-fuchsia-200 shrink-0">
                                ID:{c.binaryUid}
                              </span>
                            )}
                          </div>
                          <p className="text-[9px] font-mono text-zinc-400 truncate">
                            <span className="text-cyan-300 font-bold">{c.elo}</span> · {c.college}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isSent}
                        onClick={() => handleAddFriend(c)}
                        className={`px-2 py-1 border font-mono text-[8.5px] font-black cursor-pointer shrink-0 ${
                          isSent
                            ? 'bg-white/[0.04] border-white/10 text-zinc-400 cursor-default'
                            : 'bg-cyan-500/15 hover:bg-cyan-500/30 border-cyan-400/45 text-cyan-200'
                        }`}
                      >
                        {isSent ? 'SENT' : '+ ADD'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 3: FRIEND REQUESTS */}
        {tab === 'requests' && (
          <div className="divide-y divide-white/[0.08] max-h-[280px] overflow-y-auto">
            {requests.length === 0 ? (
              <p className="text-[10.5px] font-mono text-zinc-400 py-6 text-center">
                No pending friend requests.
              </p>
            ) : (
              requests.map((req) => (
                <div key={req.userId} className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 border border-white/15 bg-[#120D22] overflow-hidden shrink-0">
                      <ModelAvatar avatarId={req.avatarId} alt={req.name} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-white truncate">{req.name}</p>
                      <p className="text-[8.5px] font-mono text-zinc-400 truncate">
                        <span className="text-cyan-300 font-bold">{req.elo}</span> · {req.college}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRespondRequest(req.userId, true)}
                      title="Accept"
                      className="w-6 h-6 bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-300 flex items-center justify-center cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondRequest(req.userId, false)}
                      title="Decline"
                      className="w-6 h-6 bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/40 text-rose-300 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: TOP 5 LEADERBOARD */}
        {tab === 'duelists' && (
          <div className="divide-y divide-white/[0.08]">
            {duelists.length === 0 ? (
              <p className="text-[11px] font-mono text-zinc-400 py-4 text-center">
                No ranked contenders yet.
              </p>
            ) : (
              duelists.slice(0, 5).map((b, i) => {
                const avId = pickAvatarForUser(b.userId, i, b.avatarId);
                const isJoined = invitedFriend?.id === b.userId;
                return (
                  <div
                    key={b.userId}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${
                      isJoined ? 'bg-fuchsia-500/15' : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-6 h-6 flex items-center justify-center text-[10px] font-mono font-black shrink-0 ${
                          i === 0
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                            : i === 1
                              ? 'bg-white/10 text-zinc-200 border border-white/15'
                              : 'bg-orange-950/60 text-amber-500/90 border border-amber-500/20'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-white truncate">{b.name}</p>
                        <p className="text-[9px] font-mono text-zinc-400 truncate">
                          <span className="text-cyan-300 font-bold">{b.elo}</span> · {b.college}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleInviteToStage(
                          { userId: b.userId, name: b.name, college: b.college, elo: b.elo, avatarId: avId },
                          i
                        )
                      }
                      title={isJoined ? 'Remove from 1v1 Stage' : `Challenge ${b.name}`}
                      className={`w-7 h-7 border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                        isJoined
                          ? 'bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-200'
                          : 'bg-cyan-500/12 hover:bg-cyan-500/25 border-cyan-400/35 text-cyan-300'
                      }`}
                    >
                      <Swords className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
