'use client';

import React, { useEffect, useState } from 'react';
import { Check, Swords, X } from 'lucide-react';
import { ModelAvatar } from './ArenaIdentitySetupModal';
import type { LobbyInviteEntry } from '@/app/api/arena/friends/route';

interface ArenaInvitePopupProps {
  invite: LobbyInviteEntry;
  onAccept: (invite: LobbyInviteEntry) => void;
  onDecline: (invite: LobbyInviteEntry) => void;
}

/**
 * Free Fire / BGMI-style Floating Live 1v1 Lobby Invite Popup with 35s countdown.
 */
export function ArenaInvitePopup({ invite, onAccept, onDecline }: ArenaInvitePopupProps) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(1, Math.ceil((invite.expiresAt - Date.now()) / 1000))
  );

  useEffect(() => {
    const update = () => {
      const left = Math.max(0, Math.ceil((invite.expiresAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        onDecline(invite);
      }
    };
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [invite, onDecline]);

  const pct = Math.min(100, Math.max(0, Math.round((secondsLeft / 35) * 100)));

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[330px] sm:w-[360px] pointer-events-auto">
      <div className="relative bg-[#07050E]/95 border border-fuchsia-400/55 backdrop-blur-2xl shadow-[0_24px_60px_rgba(0,0,0,0.92)] overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-fuchsia-500 via-cyan-400 to-fuchsia-500" />
        <div className="p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-black uppercase tracking-[0.22em] text-cyan-300 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-fuchsia-400" />
              1V1 LOBBY INVITE
            </span>
            <span className="font-mono text-[10px] font-black text-amber-300">{secondsLeft}s</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 border border-fuchsia-400/50 bg-[#0D0919] overflow-hidden shrink-0">
              <ModelAvatar avatarId={invite.fromAvatarId} alt={invite.fromName} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-xs font-black text-white truncate">
                {invite.fromName}
              </p>
              <p className="font-mono text-[10px] text-zinc-300">
                <span className="text-cyan-300 font-bold">{invite.fromElo} ELO</span> &bull;{' '}
                {invite.mode.toUpperCase()} ({invite.stack.toUpperCase()})
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onDecline(invite)}
              className="py-2 bg-white/[0.05] hover:bg-rose-950/60 border border-white/15 hover:border-rose-400/45 font-mono text-[10px] font-black text-zinc-300 hover:text-rose-200 flex items-center justify-center gap-1.5 cursor-pointer transition-all"
            >
              <X className="w-3.5 h-3.5" />
              DECLINE
            </button>
            <button
              type="button"
              onClick={() => onAccept(invite)}
              className="py-2 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 font-mono text-[10px] font-black text-slate-950 flex items-center justify-center gap-1.5 cursor-pointer transition-all"
            >
              <Check className="w-3.5 h-3.5" />
              ACCEPT
            </button>
          </div>
        </div>
        <div className="h-[2px] w-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
