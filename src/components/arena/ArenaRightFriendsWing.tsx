'use client';

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Swords,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import type { TopDuelistEntry } from '@/app/api/arena/top-duelists/route';
import { AVATAR_CLASS_META, ColoredMechBadge } from './ArenaIdentitySetupModal';

export interface InvitedFriendStage {
  id: string;
  name: string;
  college: string;
  elo: number;
  avatarId: string;
}

interface ArenaRightFriendsWingProps {
  engine: ReturnType<typeof useArenaEngine>;
  invitedFriend: InvitedFriendStage | null;
  onInviteFriend: (friend: InvitedFriendStage | null) => void;
  onNotify?: (msg: string) => void;
}

const AVATAR_KEYS = Object.keys(AVATAR_CLASS_META);

function pickAvatarForUser(userId: string, idx: number): string {
  let hash = idx;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return AVATAR_KEYS[hash % AVATAR_KEYS.length] || 'sentinel';
}

/**
 * Right-Side Standalone Frosted Glass Friends (1v1) & Top 5 Duelists Panel:
 * - Tilted subtly inward (`perspective(1000px) rotateY(-8deg)`) matching the 3D cockpit wrap
 * - Sized cleanly (`w-[276px] xl:w-[300px]`) with crisp 1px glass dividers and collapse toggle
 */
export function ArenaRightFriendsWing({
  engine,
  invitedFriend,
  onInviteFriend,
  onNotify,
}: ArenaRightFriendsWingProps) {
  const [tab, setTab] = useState<'friends' | 'duelists'>('friends');
  const [collapsed, setCollapsed] = useState(false);
  const [duelists, setDuelists] = useState<TopDuelistEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchTopDuelists = () => {
      fetch(`/api/arena/top-duelists?_t=${Date.now()}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active) return;
          if (data?.success && Array.isArray(data.duelists)) {
            setDuelists(data.duelists.slice(0, 6));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoaded(true);
        });
    };

    fetchTopDuelists();
    window.addEventListener('kollabrix:arena-elo-updated', fetchTopDuelists);
    return () => {
      active = false;
      window.removeEventListener('kollabrix:arena-elo-updated', fetchTopDuelists);
    };
  }, []);

  const handleQuickInvite = (d: TopDuelistEntry, idx: number) => {
    if (invitedFriend?.id === d.userId) {
      onInviteFriend(null);
      return;
    }
    const avatarId = pickAvatarForUser(d.userId, idx);
    onInviteFriend({
      id: d.userId,
      name: d.name,
      college: d.college,
      elo: d.elo,
      avatarId,
    });
    if (typeof window !== 'undefined' && navigator.clipboard) {
      const link = `${window.location.origin}/arena?invite=${encodeURIComponent(engine.playerName)}`;
      navigator.clipboard.writeText(link).catch(() => {});
    }
    onNotify?.(`⚡ ${d.name} joined your 1v1 Stage! Hit DEPLOY / PLAY to battle.`);
  };

  if (collapsed) {
    return (
      <aside className="hidden lg:flex items-center pr-3 xl:pr-4 relative z-20 pointer-events-auto">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand Friends & Duelists"
          aria-label="Expand Friends & Duelists"
          className="flex flex-col items-center gap-2 py-4 px-2.5 bg-[#07050E]/80 hover:bg-[#141029] border border-white/15 rounded-xl backdrop-blur-2xl text-zinc-300 hover:text-cyan-300 shadow-[0_16px_40px_rgba(0,0,0,0.85)] cursor-pointer transition-all"
        >
          <ChevronLeft className="w-4 h-4" />
          <Users className="w-4 h-4 text-fuchsia-300" />
          <span className="font-mono text-[8px] font-black tracking-widest [writing-mode:vertical-rl]">
            FRIENDS
          </span>
        </button>
      </aside>
    );
  }

  return (
    <aside className="hidden lg:flex flex-col w-[276px] xl:w-[300px] pr-3 xl:pr-5 shrink-0 relative z-20 pointer-events-auto">
      <div
        style={{
          transform: 'perspective(1000px) rotateY(-8deg)',
          transformOrigin: 'right center',
        }}
        className="relative bg-[#07050E]/74 border border-white/15 rounded-2xl backdrop-blur-2xl shadow-[-12px_24px_60px_rgba(0,0,0,0.88)] overflow-hidden"
      >
        <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-cyan-400 via-violet-400 to-fuchsia-500" />

        {/* Header: Tabs + Collapse */}
        <div className="flex items-center justify-between gap-1.5 px-3 py-2.5 border-b border-white/12">
          <div className="flex items-center gap-1 bg-white/[0.04] p-0.5 rounded-lg border border-white/10 flex-1">
            <button
              type="button"
              onClick={() => setTab('friends')}
              className={`flex-1 py-1.5 px-2 rounded-md font-mono text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer ${
                tab === 'friends'
                  ? 'bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/40'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Users className="w-3 h-3" />
              <span>FRIENDS</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('duelists')}
              className={`flex-1 py-1.5 px-2 rounded-md font-mono text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all cursor-pointer ${
                tab === 'duelists'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Trophy className="w-3 h-3" />
              <span>TOP 5</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Collapse Panel"
            aria-label="Collapse Friends Panel"
            className="w-7 h-7 rounded-md bg-white/[0.04] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Active Stage Partner Banner */}
        {invitedFriend && (
          <div className="px-3.5 py-2.5 bg-gradient-to-r from-fuchsia-500/18 via-violet-500/12 to-transparent border-b border-fuchsia-400/35 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-black text-white truncate">
                  1V1: {invitedFriend.name}
                </p>
                <p className="font-mono text-[8px] text-emerald-300 uppercase">
                  ON STAGE · READY
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onInviteFriend(null)}
              title="Leave Duo Stage"
              className="w-5 h-5 rounded bg-black/40 hover:bg-rose-950/70 flex items-center justify-center text-zinc-300 hover:text-rose-300 cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* List Rows separated cleanly with hairline dividers */}
        <div className="divide-y divide-white/[0.08]">
          {!loaded ? (
            Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-12 bg-white/[0.02] animate-pulse" />
            ))
          ) : duelists.length === 0 ? (
            <p className="text-[11px] font-mono text-zinc-400 py-4 text-center">
              No online contenders yet.
            </p>
          ) : (
            duelists.slice(0, 5).map((b, i) => {
              const avId = pickAvatarForUser(b.userId, i);
              const meta = AVATAR_CLASS_META[avId] || AVATAR_CLASS_META.sentinel;
              const isJoined = invitedFriend?.id === b.userId;
              const isBusy = i === 1 && !isJoined;

              return (
                <div
                  key={b.userId}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 xl:py-3 transition-colors ${
                    isJoined ? 'bg-fuchsia-500/15' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {tab === 'friends' ? (
                      <div className="relative w-8 h-8 rounded-lg border border-white/15 bg-[#120D22] flex items-center justify-center shrink-0">
                        <ColoredMechBadge
                          armorHex={meta.armorHex}
                          armorDarkHex={meta.armorDarkHex}
                          jointHex={meta.jointHex}
                          uid={`fr-${b.userId}`}
                          size="sm"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-[#07050E] ${
                            isBusy ? 'bg-amber-400' : 'bg-emerald-400'
                          }`}
                        />
                      </div>
                    ) : (
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-mono font-black shrink-0 ${
                          i === 0
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                            : i === 1
                              ? 'bg-white/10 text-zinc-200 border border-white/15'
                              : 'bg-orange-950/60 text-amber-500/90 border border-amber-500/20'
                        }`}
                      >
                        {i + 1}
                      </span>
                    )}

                    <div className="min-w-0">
                      <p className="text-[11px] xl:text-xs font-bold text-white truncate">{b.name}</p>
                      <p className="text-[9px] font-mono text-zinc-400 truncate flex items-center gap-1">
                        <span className="text-cyan-300 font-bold">{b.elo}</span>
                        <span>·</span>
                        <span>{tab === 'friends' ? (isBusy ? 'IN DUEL' : 'READY') : b.college}</span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQuickInvite(b, i)}
                    title={isJoined ? 'Remove from 1v1 Stage' : `Invite ${b.name} onto your 1v1 Stage`}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                      isJoined
                        ? 'bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-200'
                        : 'bg-cyan-500/12 hover:bg-cyan-500/25 border-cyan-400/35 text-cyan-300 hover:scale-105'
                    }`}
                  >
                    <Swords className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
