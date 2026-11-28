'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Play,
  Users,
} from 'lucide-react';
import { playBattleSlamSound } from '@/lib/arena/soundEffects';
import { useArenaEngine } from './useArenaEngine';
import { ArenaIdentitySetupModal } from './ArenaIdentitySetupModal';
import { Arena3DHangarWorld } from './Arena3DHangarWorld';
import { ArenaLeftWing, ArenaRightWing } from './ArenaLobbyWings';
import { ArenaMatchPortalModal } from './ArenaMatchPortalModal';
import { ArenaTopHudBar } from './ArenaTopHudBar';

type Engine = ReturnType<typeof useArenaEngine>;

interface ArenaLobbyProps {
  engine: Engine;
  onOpenJoinModal: () => void;
}

const MODE_LABELS: Record<string, string> = {
  blitz: '1v1 Quick Blitz',
  bug_hunt: '60s Bug Hunt',
  web_clash: 'Web Pixel Clash',
  custom: 'Custom Room',
};

/**
 * Stage 1: Full-Viewport Kollabrix 3D Dark-Luxury Esports Lobby.
 * Clean uncluttered center floor underneath the 3D Ganker Mech (per user's red markups),
 * with Create Match -> Start The Match + Join Room cleanly anchored at the bottom.
 */
export function ArenaLobby({ engine, onOpenJoinModal }: ArenaLobbyProps) {
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [showMatchPortal, setShowMatchPortal] = useState(false);
  const [matchConfigured, setMatchConfigured] = useState(false);

  const needsFirstSetup = !engine.hasCompletedIdentitySetup;
  const isCustomMode = engine.combatMode === 'custom';

  return (
    <div className="relative z-10 min-h-screen w-full flex flex-col justify-between p-4 sm:p-6 lg:px-8 overflow-hidden pointer-events-none">
      {/* FULL-SCREEN INTERACTIVE 3D NEON STAGE & HERO WARRIOR */}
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
        />
      </div>

      {/* TOP HUD BAR: Combatant Plate + Currencies + Utility Icons */}
      <ArenaTopHudBar
        engine={engine}
        onOpenIdentity={() => setShowIdentityModal(true)}
        onOpenJoinModal={onOpenJoinModal}
      />

      {/* Mobile / Narrow Tablet Crest */}
      <div className="xl:hidden flex justify-center pt-1.5 relative z-20">
        <div className="inline-flex items-center gap-2.5 px-6 py-2 rounded-full bg-gradient-to-b from-[#161229]/95 via-[#0B0916]/95 to-[#06050D]/95 border border-fuchsia-400/30 border-t-cyan-200/45 shadow-[0_10px_30px_rgba(0,0,0,0.85)]">
          <span className="w-1.5 h-1.5 rotate-45 bg-cyan-400" />
          <span className="font-heading font-black text-xs sm:text-sm tracking-[0.14em] [word-spacing:0.35em] uppercase bg-gradient-to-b from-white via-zinc-100 to-zinc-400 bg-clip-text text-transparent">
            THE PROVING GROUNDS
          </span>
          <span className="w-1.5 h-1.5 rotate-45 bg-fuchsia-400" />
        </div>
      </div>

      {/* OUTER HUD WINGS */}
      <main className="relative z-20 w-full max-w-[1520px] mx-auto flex-1 flex items-center justify-between gap-4 my-auto py-2">
        <ArenaLeftWing engine={engine} onOpenIdentity={() => setShowIdentityModal(true)} />
        <div className="flex-1" />
        <ArenaRightWing engine={engine} />
      </main>

      {/* BOTTOM ACTION DOCK: Clean Uncluttered DEPLOY / PLAY + Join Room */}
      <div className="relative z-20 w-full max-w-[1520px] mx-auto flex flex-col items-center justify-center gap-3 pb-1 pointer-events-auto">
        {engine.lobbyNotice && (
          <div className="px-4 py-2 rounded-xl bg-amber-950/85 border border-amber-500/40 text-xs font-mono text-amber-200 backdrop-blur-xl">
            {engine.lobbyNotice}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {!matchConfigured ? (
            <button
              id="create-match-btn"
              type="button"
              disabled={engine.usernameStatus === 'taken'}
              onClick={() => {
                if (engine.audioEnabled) playBattleSlamSound();
                setShowMatchPortal(true);
              }}
              style={{
                clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
              }}
              className="group relative px-10 sm:px-12 py-3.5 bg-gradient-to-r from-[#FF4655] via-[#F97316] to-[#F59E0B] text-slate-950 font-mono text-sm sm:text-base font-black uppercase tracking-[0.18em] flex items-center justify-center gap-2.5 shadow-[0_0_36px_rgba(255,70,85,0.45)] hover:shadow-[0_0_52px_rgba(255,70,85,0.7)] active:translate-y-[2px] hover:scale-[1.03] transition-all cursor-pointer disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2">
                <Play className="w-4 h-4 fill-slate-950" />
                <span>DEPLOY / PLAY</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </span>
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
                clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
              }}
              className="group relative px-10 sm:px-12 py-3.5 bg-gradient-to-r from-[#FF4655] via-[#F97316] to-[#F59E0B] text-slate-950 font-mono text-sm sm:text-base font-black uppercase tracking-[0.18em] flex items-center justify-center gap-2.5 shadow-[0_0_36px_rgba(255,70,85,0.45)] hover:shadow-[0_0_52px_rgba(255,70,85,0.7)] active:translate-y-[2px] hover:scale-[1.03] transition-all cursor-pointer disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2">
                <Play className="w-4 h-4 fill-slate-950" />
                <span>START THE MATCH</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenJoinModal}
            className="px-5 py-3.5 rounded-xl bg-[#070A12]/90 hover:bg-white/[0.12] border border-white/15 text-xs font-mono font-bold text-zinc-200 hover:text-white flex items-center gap-2 backdrop-blur-xl cursor-pointer transition-all"
          >
            <Users className="w-3.5 h-3.5 text-amber-300" />
            <span>Join Room</span>
          </button>
        </div>

        {engine.isGuest && (
          <p className="px-3.5 py-1 rounded-full bg-[#070A12]/85 border border-white/10 backdrop-blur-md text-[10px] font-mono text-zinc-300 text-center">
            Guest Preview &bull; Random ID &amp; ELO reset on tab switch or exit.{' '}
            <button
              type="button"
              onClick={engine.openAuthForArena}
              className="text-white underline underline-offset-2 hover:text-amber-200 cursor-pointer"
            >
              Sign in to save everything
            </button>
          </p>
        )}
      </div>

      {/* Theme-Matched Radial Card Match Selector */}
      {showMatchPortal && (
        <div className="pointer-events-auto">
          <ArenaMatchPortalModal
            engine={engine}
            onEnterMatch={() => {
              setShowMatchPortal(false);
              if (engine.combatMode === 'custom') {
                engine.createCustomRoom();
              } else {
                engine.launchInstantMatch(false);
              }
            }}
            onOpenJoinModal={onOpenJoinModal}
            onClose={() => setShowMatchPortal(false)}
          />
        </div>
      )}

      {/* First-Time Onboarding Gate OR Manual Profile Editor */}
      {(needsFirstSetup || showIdentityModal) && (
        <div className="pointer-events-auto">
          <ArenaIdentitySetupModal
            initialCallsign={engine.playerName}
            initialAvatarId={engine.selectedAvatarId}
            initialCustomUrl={engine.customAvatarUrl}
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
