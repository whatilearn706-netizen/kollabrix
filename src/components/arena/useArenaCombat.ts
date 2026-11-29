'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CombatBurstSignal } from './ArenaBattle3DCanvas';
import type { useArenaEngine } from './useArenaEngine';

type Engine = ReturnType<typeof useArenaEngine>;

export function useArenaCombat(engine: Engine) {
  const [yourHp, setYourHp] = useState(100);
  const [rivalHp, setRivalHp] = useState(100);
  const [spellCharge, setSpellCharge] = useState(35);
  const [beamBalance, setBeamBalance] = useState(0);
  const [stormRadiusPct, setStormRadiusPct] = useState(100);
  const [firewallActive, setFirewallActive] = useState(false);
  const [empActive, setEmpActive] = useState(false);
  const [freezeActive, setFreezeActive] = useState(false);
  const [burstSignal, setBurstSignal] = useState<CombatBurstSignal | null>(null);
  const [koWinner, setKoWinner] = useState<'you' | 'rival' | null>(null);
  const [combatLog, setCombatLog] = useState<string>('Pass testcases to fire 3D plasma attacks!');

  const prevYourPassedRef = useRef(engine.userTestsPassed);
  const prevRivalPassedRef = useRef(engine.rivalTestsPassed);
  const burstIdRef = useRef(1);
  const firewallRef = useRef(firewallActive);
  firewallRef.current = firewallActive;

  const fireBurst = useCallback(
    (from: 'you' | 'rival', kind: CombatBurstSignal['kind']) => {
      setBurstSignal({ id: burstIdRef.current++, from, kind });
    },
    []
  );

  // Trigger KO finish when either player hits 0 HP
  useEffect(() => {
    if (koWinner) return;
    if (rivalHp <= 0) {
      setKoWinner('you');
      setCombatLog('⚡ K.O.! Your code obliterated the rival!');
      const t = setTimeout(() => engine.finalizeMatchResult('you'), 1100);
      return () => clearTimeout(t);
    }
    if (yourHp <= 0) {
      setKoWinner('rival');
      setCombatLog('💀 ELIMINATED! Rival dropped your HP to 0.');
      const t = setTimeout(() => engine.finalizeMatchResult('rival'), 1100);
      return () => clearTimeout(t);
    }
  }, [yourHp, rivalHp, koWinner, engine]);

  // Your passed testcases -> Fire 3D attack on Rival!
  useEffect(() => {
    const delta = engine.userTestsPassed - prevYourPassedRef.current;
    if (delta > 0) {
      prevYourPassedRef.current = engine.userTestsPassed;
      const isCrit = engine.totalRuns <= 1 || engine.userTestsPassed >= engine.totalTests;
      const dmg =
        engine.combatMode === 'blitz'
          ? (isCrit ? 42 : 30) * delta
          : 25 * delta;

      setRivalHp((hp) => Math.max(0, hp - dmg));
      setSpellCharge((c) => Math.min(100, c + 40 * delta));

      if (engine.combatMode === 'web_clash') {
        setBeamBalance((b) => Math.min(1, b + 0.34 * delta));
        fireBurst('you', 'beam_push');
        setCombatLog(`⚡ ENERGY CLASH! Pushed beam forward (-${dmg} Rival HP)`);
      } else if (engine.combatMode === 'custom') {
        setYourHp((hp) => Math.min(100, hp + 15));
        setStormRadiusPct((r) => Math.min(100, r + 10));
        fireBurst('you', 'storm_push');
        setCombatLog(`🔥 STORM PUSH! +15 HP Shield & -${dmg} Rival HP`);
      } else {
        fireBurst('you', isCrit ? 'crit' : 'strike');
        setCombatLog(
          isCrit
            ? `💥 CRITICAL HIT! Clean pass dealt -${dmg} HP!`
            : `⚡ PLASMA HIT! Dealt -${dmg} HP to Rival`
        );
      }

      engine.sendEvent('combat_attack', {
        senderId: engine.userId || engine.playerName,
        kind: isCrit ? 'crit' : 'strike',
        damage: dmg,
      });
    } else if (engine.userTestsPassed < prevYourPassedRef.current) {
      prevYourPassedRef.current = engine.userTestsPassed;
    }
  }, [
    engine.userTestsPassed,
    engine.totalRuns,
    engine.totalTests,
    engine.combatMode,
    engine.userId,
    engine.playerName,
    engine.sendEvent,
    fireBurst,
  ]);

  // Rival passed testcases (bot or human fallback) -> Incoming attack on YOU
  useEffect(() => {
    const delta = engine.rivalTestsPassed - prevRivalPassedRef.current;
    if (delta > 0) {
      prevRivalPassedRef.current = engine.rivalTestsPassed;
      if (firewallRef.current) {
        setFirewallActive(false);
        fireBurst('rival', 'firewall');
        setCombatLog('🛡️ FIREWALL BLOCKED Rival plasma attack!');
        return;
      }
      const dmg = 24 * delta;
      setYourHp((hp) => Math.max(0, hp - dmg));
      if (engine.combatMode === 'web_clash') {
        setBeamBalance((b) => Math.max(-1, b - 0.32 * delta));
      }
      fireBurst('rival', 'strike');
      setCombatLog(`⚠️ RIVAL HIT YOU for -${dmg} HP!`);
    }
  }, [engine.rivalTestsPassed, engine.combatMode, fireBurst]);

  // Incoming live PvP combat_attack broadcast (EMP, Freeze, Crit, etc.)
  useEffect(() => {
    const ev = engine.combatAttackEvent;
    if (!ev) return;
    if (firewallRef.current) {
      setFirewallActive(false);
      setCombatLog('🛡️ FIREWALL BLOCKED incoming Rival spell!');
      return;
    }
    if (ev.kind === 'emp') {
      setEmpActive(true);
      fireBurst('rival', 'emp');
      setCombatLog('⚡ EMP GLITCH! Rival scrambled your editor for 4s!');
      setTimeout(() => setEmpActive(false), 4000);
    } else if (ev.kind === 'freeze') {
      setFreezeActive(true);
      fireBurst('rival', 'freeze');
      setCombatLog('❄️ FROZEN! Rival locked your Run button for 3s!');
      setTimeout(() => setFreezeActive(false), 3000);
    }
  }, [engine.combatAttackEvent, fireBurst]);

  // Crimson Storm shrinking zone tick (custom mode)
  useEffect(() => {
    if (engine.combatMode !== 'custom' || koWinner) return;
    const id = setInterval(() => {
      setStormRadiusPct((r) => Math.max(15, r - 2));
      const behind = engine.userTestsPassed < engine.rivalTestsPassed;
      setYourHp((hp) => Math.max(0, hp - (behind ? 3 : 1)));
    }, 2500);
    return () => clearInterval(id);
  }, [engine.combatMode, engine.userTestsPassed, engine.rivalTestsPassed, koWinner]);

  const castSpell = (spell: 'emp' | 'freeze' | 'firewall') => {
    if (spellCharge < 35) return;
    setSpellCharge((c) => Math.max(0, c - 35));
    if (spell === 'firewall') {
      setFirewallActive(true);
      fireBurst('you', 'firewall');
      setCombatLog('🛡️ FIREWALL ARMED — next rival attack blocked!');
      return;
    }
    fireBurst('you', spell);
    setRivalHp((hp) => Math.max(0, hp - 12));
    engine.sendEvent('combat_attack', {
      senderId: engine.userId || engine.playerName,
      kind: spell,
      damage: 12,
    });
    setCombatLog(
      spell === 'emp'
        ? '⚡ Cast EMP GLITCH on Rival (-12 HP & blurred editor)!'
        : '❄️ Cast FREEZE on Rival (-12 HP & locked Run 3s)!'
    );
  };

  return {
    yourHp,
    rivalHp,
    spellCharge,
    beamBalance,
    stormRadiusPct,
    firewallActive,
    empActive,
    freezeActive,
    burstSignal,
    koWinner,
    combatLog,
    castSpell,
  };
}
