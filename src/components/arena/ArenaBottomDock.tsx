'use client';

import React from 'react';
import {
  ArrowRight,
  ChevronUp,
  Play,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { useArenaEngine } from './useArenaEngine';
import { StackLanguage } from './arenaTypes';
import type { InvitedFriendStage } from './ArenaRightFriendsWing';
import { playBattleSlamSound } from '@/lib/arena/soundEffects';

interface ArenaBottomDockProps {
  engine: ReturnType<typeof useArenaEngine>;
  matchConfigured: boolean;
  invitedFriend: InvitedFriendStage | null;
  stageNotice?: string | null;
  onOpenMatchPortal: () => void;
  onOpenJoinModal: () => void;
}

const MODE_LABELS: Record<string, string> = {
  blitz: '1V1 BLITZ',
  bug_hunt: 'BUG HUNT',
  web_clash: 'WEB CLASH',
  custom: 'CUSTOM ROOM',
};

const LANG_SHORT: Record<StackLanguage, string> = {
  python: 'PY',
  cpp: 'CPP',
  java: 'JAVA',
  web: 'WEB',
};

/**
 * Flush Bottom-Right Launch Pod:
 * - Slanted-left Mode Switcher + Join Room stacked cleanly atop full-flush DEPLOY / PLAY
 * - Bottom-left & center remain completely open so the wet neon floor reflection shines unobstructed
 */
export function ArenaBottomDock({
  engine,
  matchConfigured,
  invitedFriend,
  onOpenMatchPortal,
  onOpenJoinModal,
}: ArenaBottomDockProps) {
  const currentLangShort = LANG_SHORT[engine.algoLanguage] || engine.algoLanguage.toUpperCase();
  const modeTitle = invitedFriend
    ? `1V1 VS ${invitedFriend.name.toUpperCase()}`
    : MODE_LABELS[engine.combatMode] || '1V1 BLITZ';
  const isCustomMode = engine.combatMode === 'custom';

  return (
    <footer className="relative z-30 w-full flex items-end justify-end pointer-events-none">
      {/* BOTTOM-RIGHT FLUSH LAUNCH POD */}
      <div className="flex flex-col items-end pointer-events-auto self-end">
        {engine.lobbyNotice && (
          <div className="mr-3 mb-2 px-3.5 py-1.5 bg-amber-950/90 border border-amber-500/40 text-[11px] font-mono text-amber-200 backdrop-blur-xl max-w-xs text-right">
            {engine.lobbyNotice}
          </div>
        )}

        {/* Stacked Mode Selector Card right above Start/Deploy */}
        <div className="flex items-stretch mb-0">
          <button
            type="button"
            onClick={onOpenJoinModal}
            style={{
              clipPath: 'polygon(14px 0, 100% 0, 100% 100%, 0 100%)',
            }}
            className="pl-6 pr-3.5 py-2 bg-[#090714]/82 hover:bg-[#141029] border-t border-l border-white/15 text-[10px] font-mono font-bold text-zinc-200 hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors backdrop-blur-2xl"
          >
            <Users className="w-3.5 h-3.5 text-cyan-300" />
            <span>Join Room</span>
          </button>

          <button
            type="button"
            onClick={onOpenMatchPortal}
            className="px-4 py-2 bg-[#0D0A1B]/88 hover:bg-[#181330] border-t border-l border-white/15 flex items-center gap-3 cursor-pointer transition-colors text-left backdrop-blur-2xl"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
            <div className="leading-tight min-w-0">
              <div className="font-mono text-[10px] xl:text-[11px] font-black text-white tracking-wider truncate max-w-[165px]">
                {modeTitle}
              </div>
              <div className="font-mono text-[9px] text-cyan-300 font-bold">
                {currentLangShort} · CHANGE
              </div>
            </div>
            <ChevronUp className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </button>
        </div>

        {/* Flush Bottom-Right Slanted Launch Trigger */}
        {!matchConfigured ? (
          <button
            id="create-match-btn"
            type="button"
            disabled={engine.usernameStatus === 'taken'}
            onClick={() => {
              if (engine.audioEnabled) playBattleSlamSound();
              onOpenMatchPortal();
            }}
            style={{
              clipPath: 'polygon(22px 0, 100% 0, 100% 100%, 0 100%)',
            }}
            className="group relative pl-12 pr-10 h-[54px] bg-gradient-to-r from-[#FF4655] via-[#F97316] to-[#F59E0B] text-slate-950 font-mono text-sm sm:text-base font-black uppercase tracking-[0.2em] flex items-center justify-center gap-2.5 hover:brightness-110 active:brightness-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>DEPLOY / PLAY</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        ) : (
          <button
            id="start-match-btn"
            type="button"
            disabled={engine.usernameStatus === 'taken'}
            onClick={() => {
              if (engine.audioEnabled) playBattleSlamSound();
              if (isCustomMode) engine.createCustomRoom();
              else engine.launchInstantMatch(false);
            }}
            style={{
              clipPath: 'polygon(22px 0, 100% 0, 100% 100%, 0 100%)',
            }}
            className="group relative pl-12 pr-10 h-[54px] bg-gradient-to-r from-[#FF4655] via-[#F97316] to-[#F59E0B] text-slate-950 font-mono text-sm sm:text-base font-black uppercase tracking-[0.2em] flex items-center justify-center gap-2.5 hover:brightness-110 active:brightness-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>START THE MATCH</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        )}
      </div>
    </footer>
  );
}
