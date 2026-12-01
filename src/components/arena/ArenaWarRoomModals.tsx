'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Link2, Loader2, Plus, Search, Trophy, UserCheck, Users, X } from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import type { InvitedFriendStage } from './ArenaRightFriendsWing';
import type { TopDuelistEntry } from '@/app/api/arena/top-duelists/route';
import {
  getArenaDateKey,
  getBountiesForDate,
  type ArenaBountyDef,
} from '@/lib/arena/bountyCatalog';
import { supabase } from '@/lib/supabase/client';

type Engine = ReturnType<typeof useArenaEngine>;
export type WarRoomModalType = 'challenges' | 'leaderboard' | 'history' | 'invite' | null;

interface ArenaWarRoomModalsProps {
  activeModal: WarRoomModalType;
  onClose: () => void;
  engine: Engine;
  youName: string;
  youUidLabel: string;
  invitedFriend: InvitedFriendStage | null;
  onInviteFriend: (friend: InvitedFriendStage | null) => void;
  onStartDuelNow: () => void;
}

const RANK_TIERS = [
  { tier: 'BRONZE', minElo: 800, badge: 'Starter Kernel' },
  { tier: 'SILVER I', minElo: 1050, badge: '+150 K-BITS' },
  { tier: 'GOLD II', minElo: 1300, badge: 'Prism Aura' },
  { tier: 'DIAMOND', minElo: 1500, badge: '+400 K-BITS' },
  { tier: 'OBSIDIAN', minElo: 1800, badge: 'Obsidian Crest' },
  { tier: 'APEX', minElo: 2000, badge: 'Season 01 Sovereign' },
];

/**
 * Clean dark-obsidian modal overlays for CHALLENGES, LEADERBOARD, HISTORY, and INVITE CHALLENGER.
 */
export function ArenaWarRoomModals({
  activeModal,
  onClose,
  engine,
  youName,
  youUidLabel,
  invitedFriend,
  onInviteFriend,
  onStartDuelNow,
}: ArenaWarRoomModalsProps) {
  const [bounties, setBounties] = useState<ArenaBountyDef[]>(
    () => getBountiesForDate(getArenaDateKey(0)).bounties
  );
  const [bountyProgress, setBountyProgress] = useState<Record<string, number>>({});
  const [duelists, setDuelists] = useState<TopDuelistEntry[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [candidates, setCandidates] = useState<
    Array<{ userId: string; name: string; college: string; elo: number; avatarId: string; binaryUid?: string }>
  >([]);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);

  useEffect(() => {
    if (activeModal === 'challenges') {
      fetch(`/api/arena/bounties?userId=${encodeURIComponent(engine.userId || '')}&_t=${Date.now()}`, {
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.success && Array.isArray(d.bounties) && d.bounties.length > 0) {
            setBounties(d.bounties);
          }
          if (d?.progress) setBountyProgress(d.progress);
        })
        .catch(() => {});
    } else if (activeModal === 'leaderboard') {
      fetch(`/api/arena/top-duelists?_t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.success && Array.isArray(d.duelists)) setDuelists(d.duelists.slice(0, 10));
        })
        .catch(() => {});
    } else if (activeModal === 'invite') {
      setLocalError(null);
      fetch(
        `/api/arena/friends?userId=${encodeURIComponent(engine.userId || '')}&q=${encodeURIComponent(searchQ)}&_t=${Date.now()}`,
        { cache: 'no-store' }
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const list = [...(d?.friends || []), ...(d?.recommended || [])];
          const deduped = list.filter(
            (item, idx, arr) =>
              item?.userId &&
              item.userId !== engine.userId &&
              arr.findIndex((x) => x.userId === item.userId) === idx
          );
          setCandidates(deduped.slice(0, 10));
        })
        .catch(() => {});
    }
  }, [activeModal, engine.userId, searchQ]);

  if (!activeModal) return null;

  const handleJoinCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const clean = roomCodeInput.trim().toUpperCase();
    if (!clean) {
      setLocalError('Enter a room code (e.g. KBX-4821)');
      return;
    }
    const ok = await engine.joinRoomByCode(clean);
    if (ok) {
      onClose();
    }
  };

  const handleStageAndInvite = async (c: {
    userId: string;
    name: string;
    college: string;
    elo: number;
    avatarId: string;
  }) => {
    onInviteFriend({
      id: c.userId,
      name: c.name,
      college: c.college || '1v1 Squad',
      elo: c.elo,
      avatarId: c.avatarId || 'sentinel',
      ready: true,
    });

    if (engine.userId) {
      try {
        const res = await fetch('/api/arena/friends', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'invite_lobby',
            userId: engine.userId,
            targetUserId: c.userId,
            fromName: youName,
            fromAvatarId: engine.selectedAvatarId || 'walker',
            fromElo: engine.stats.elo,
          }),
        });
        const data = await res.json().catch(() => null);
        if (data?.inviteId) {
          onInviteFriend({
            id: c.userId,
            name: c.name,
            college: c.college || '1v1 Squad',
            elo: c.elo,
            avatarId: c.avatarId || 'sentinel',
            inviteId: data.inviteId,
            ready: false,
          });
          try {
            const ch = supabase.channel(`arena_social_${c.userId}`);
            ch.subscribe((s) => {
              if (s === 'SUBSCRIBED') {
                ch.send({ type: 'broadcast', event: 'social_refresh', payload: {} });
                setTimeout(() => supabase.removeChannel(ch), 1500);
              }
            });
          } catch {}
        }
      } catch {}
    }

    setInviteStatus(`Invited ${c.name} onto your Challenger Pad!`);
    setTimeout(() => setInviteStatus(null), 2600);
  };

  const handleCreateFriendRoom = async () => {
    setLocalError(null);
    setIsCreatingRoom(true);
    try {
      const code = await engine.createCustomRoom({ autoStartOnJoin: true });
      if (!code) {
        setLocalError('Unable to initialize private friend room right now.');
        return;
      }
      const shareUrl =
        typeof window !== 'undefined' ? `${window.location.origin}/arena?room=${code}` : code;
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
      }
      onClose();
    } finally {
      setIsCreatingRoom(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9993] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-[#0c0f15]/95 border border-white/15 p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.9)] text-zinc-100 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
          <h3 className="font-heading text-base sm:text-lg font-bold uppercase tracking-[0.12em] text-white">
            {activeModal === 'challenges' && 'Daily Arena Challenges'}
            {activeModal === 'leaderboard' && 'Arena ELO Leaderboard'}
            {activeModal === 'history' && 'Combat Record & Rank Ladder'}
            {activeModal === 'invite' && 'Play a Friend'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeModal === 'challenges' && (
          <div className="mt-4 space-y-3">
            {bounties.slice(0, 5).map((b) => {
              const cur = Math.min(b.target, Number(bountyProgress[b.metric] || 0));
              const pct = Math.min(100, Math.round((cur / Math.max(1, b.target)) * 100));
              return (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{b.title}</span>
                    <span className="text-xs font-mono text-amber-300">+{b.rewardKbits} K-BITS</span>
                  </div>
                  <p className="text-xs text-zinc-400">Reward: {b.reward}</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-200"
                      />
                    </div>
                    <span className="text-xs font-mono text-zinc-300">
                      {cur}/{b.target}
                    </span>
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartDuelNow();
              }}
              className="w-full mt-2 py-3 rounded-xl bg-white text-zinc-950 font-heading text-sm font-bold uppercase tracking-wider hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              Launch Challenge Duel Now →
            </button>
          </div>
        )}

        {activeModal === 'leaderboard' && (
          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/15 text-xs">
              <span className="text-zinc-300">
                Your Rating: <strong className="text-white font-mono">{engine.stats.elo.toLocaleString()}</strong>
              </span>
              <span className="font-mono uppercase text-zinc-300">{engine.stats.tier}</span>
            </div>
            {duelists.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-400">Loading top arena contenders...</p>
            ) : (
              duelists.map((d, idx) => (
                <div
                  key={d.userId || idx}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-xs font-mono font-bold text-zinc-400">#{idx + 1}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{d.name}</div>
                      <div className="text-[11px] text-zinc-400 truncate">{d.college || 'Collegiate Contender'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-amber-200 shrink-0">
                    <Trophy className="w-3.5 h-3.5 text-amber-300" />
                    <span>{d.elo}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeModal === 'history' && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
                <div className="text-lg font-mono font-black text-white">{engine.stats.wins}</div>
                <div className="text-[11px] text-zinc-400 uppercase">Wins</div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
                <div className="text-lg font-mono font-black text-white">{engine.stats.losses}</div>
                <div className="text-[11px] text-zinc-400 uppercase">Losses</div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
                <div className="text-lg font-mono font-black text-emerald-300">{engine.stats.winStreak}</div>
                <div className="text-[11px] text-zinc-400 uppercase">Streak</div>
              </div>
            </div>

            {engine.matchHistory && engine.matchHistory.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-heading uppercase tracking-wider text-zinc-400">
                  All Recent Duels ({engine.matchHistory.length})
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {engine.matchHistory.map((m) => {
                    const isWin = m.outcome === 'win';
                    const isLeft = m.outcome === 'left';
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] font-extrabold uppercase shrink-0 ${
                              isWin
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                : isLeft
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                                  : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                            }`}
                          >
                            {isWin ? 'WON' : isLeft ? 'LEFT' : m.outcome === 'draw' ? 'DRAW' : 'LOST'}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">vs {m.opponent}</div>
                            <div className="text-[10px] text-zinc-400 truncate">
                              {m.questionTitle || (m.arena === 'bug_hunt' ? 'Bug Hunt' : m.arena === 'web_dev' ? 'Web Clash' : '1v1 Code Duel')}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <div
                            className={`font-mono font-bold ${
                              m.delta > 0 ? 'text-emerald-300' : m.delta < 0 ? 'text-rose-300' : 'text-zinc-400'
                            }`}
                          >
                            {m.delta > 0 ? `+${m.delta}` : m.delta} ELO
                          </div>
                          <div className="text-[10px] text-zinc-500">
                            {new Date(m.date).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <div className="text-xs font-heading uppercase tracking-wider text-zinc-400">Season Rank Ladder</div>
              {RANK_TIERS.map((r) => {
                const unlocked = engine.stats.elo >= r.minElo;
                return (
                  <div
                    key={r.tier}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
                      unlocked
                        ? 'bg-white/[0.06] border-white/20 text-white'
                        : 'bg-white/[0.02] border-white/[0.07] text-zinc-500'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className={`w-4 h-4 ${unlocked ? 'text-emerald-400' : 'text-zinc-600'}`} />
                      <span className="text-xs font-mono font-bold">{r.tier}</span>
                      <span className="text-[11px] text-zinc-400">({r.minElo}+ ELO)</span>
                    </div>
                    <span className="text-[11px] font-mono">{r.badge}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeModal === 'invite' && (
          <div className="mt-4 space-y-4">
            {/* Quick Create Private Room Link (zero-friction 1v1 Friend Duel) */}
            <div className="p-4 rounded-xl bg-[#070A10] border border-[#38BDF8]/30 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Create Private Friend Link</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Generate a private 1v1 room code &amp; copy the invite link (no bots).
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isCreatingRoom}
                onClick={handleCreateFriendRoom}
                className="w-full py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] border-b-[3px] border-[#1D4ED8] active:translate-y-[2px] active:border-b-0 text-xs font-bold text-white inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                {isCreatingRoom ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Create Room &amp; Copy Invite Link</span>
              </button>
            </div>

            {/* Active Squad Roster so BOTH teammates see each other clearly */}
            <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/12 space-y-2">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-cyan-300" />
                <span>Active Arena Squad Roster</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="px-3 py-2 rounded-lg bg-cyan-950/35 border border-cyan-400/30">
                  <div className="text-[10px] font-mono uppercase text-cyan-300">YOU (READY)</div>
                  <div className="text-xs font-bold text-white truncate">{youName}</div>
                  <div className="text-[10px] font-mono text-cyan-200/80">{youUidLabel}</div>
                </div>
                {invitedFriend ? (
                  <div className="px-3 py-2 rounded-lg bg-emerald-950/35 border border-emerald-400/35 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase text-emerald-300">TEAMMATE / CHALLENGER</div>
                      <div className="text-xs font-bold text-white truncate">{invitedFriend.name}</div>
                      <div className="text-[10px] font-mono text-emerald-200/80">
                        {invitedFriend.elo} ELO
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInviteFriend(null)}
                      className="p-1 rounded bg-white/10 hover:bg-rose-950/70 text-zinc-300 hover:text-rose-200 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="px-3 py-2 rounded-lg border border-dashed border-white/15 flex items-center text-[11px] text-zinc-400">
                    No teammate staged yet — invite below or join by code
                  </div>
                )}
              </div>
            </div>

            {/* Direct Room Code Input (replaces CREATE 1V1 ROOM CODE) */}
            <form onSubmit={handleJoinCodeSubmit} className="space-y-2">
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 block">
                Enter Teammate&apos;s Room Code
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter Room Code (e.g. KBX-4821)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-white/40 font-mono text-xs text-white outline-none uppercase tracking-wider"
                />
                <button
                  type="submit"
                  disabled={engine.isJoiningRoom}
                  className="px-4 py-2.5 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 font-heading text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
                >
                  {engine.isJoiningRoom && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Join Code</span>
                </button>
              </div>
              {(localError || engine.joinError) && (
                <p className="text-[11px] font-mono text-rose-400">{localError || engine.joinError}</p>
              )}
            </form>

            {inviteStatus && (
              <div className="px-3 py-2 rounded-lg bg-emerald-950/50 border border-emerald-400/35 text-xs font-mono text-emerald-200 flex items-center gap-2">
                <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{inviteStatus}</span>
              </div>
            )}

            {/* Live Contender Search + Invite */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search contenders by name or Binary UID..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-black/50 border border-white/12 text-xs text-white outline-none focus:border-white/35"
                />
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto">
                {candidates.map((c) => (
                  <div
                    key={c.userId}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{c.name}</div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {c.binaryUid ? `ID:${c.binaryUid} · ` : ''}
                        {c.college || 'Contender'} · {c.elo} ELO
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStageAndInvite(c)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Invite</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
