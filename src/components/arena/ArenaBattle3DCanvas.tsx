'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CombatModeId, GameProtocolId } from './arenaTypes';

export interface CombatBurstSignal {
  id: number;
  from: 'you' | 'rival';
  kind: 'strike' | 'crit' | 'emp' | 'freeze' | 'firewall' | 'beam_push' | 'storm_push';
}

interface ArenaBattle3DCanvasProps {
  protocol: GameProtocolId;
  combatMode: CombatModeId;
  yourPct: number;
  rivalPct: number;
  yourHp: number;
  rivalHp: number;
  beamBalance: number; // -1 (rival winning) .. 0 (center) .. +1 (you winning)
  stormRadiusPct: number; // 100 -> 15
  firewallActive?: boolean;
  empActive?: boolean;
  freezeActive?: boolean;
  burstSignal?: CombatBurstSignal | null;
  koWinner?: 'you' | 'rival' | null;
}

function createBotMesh(colorHex: number, emissiveHex: number) {
  const grp = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.85,
    roughness: 0.25,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: 1.6,
    metalness: 0.4,
    roughness: 0.2,
  });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.26), bodyMat);
  torso.position.y = 0.72;
  grp.add(torso);

  // Glowing chest core
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), coreMat);
  core.position.set(0, 0.76, 0.14);
  grp.add(core);

  // Head + Visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), bodyMat);
  head.position.y = 1.18;
  grp.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.06), coreMat);
  visor.position.set(0, 1.19, 0.13);
  grp.add(visor);

  // Shoulders
  const lSh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.18), bodyMat);
  lSh.position.set(-0.32, 0.78, 0);
  grp.add(lSh);
  const rSh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.18), bodyMat);
  rSh.position.set(0.32, 0.78, 0);
  grp.add(rSh);

  // Base pedestal ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.43, 32),
    new THREE.MeshBasicMaterial({
      color: emissiveHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  grp.add(ring);

  return grp;
}

/**
 * Real-Time 3D Code-to-Combat Viewport:
 * - Renders YOU (Cyan) vs RIVAL (Crimson) cyber fighters face-to-face
 * - Fires 3D plasma bolts, Critical Hit beams, Firewall domes, Tug-of-War Energy Clash beams,
 *   Closing Crimson Storm ring, and KO explosion particles.
 */
export function ArenaBattle3DCanvas({
  combatMode,
  yourHp,
  rivalHp,
  beamBalance,
  stormRadiusPct,
  firewallActive = false,
  empActive = false,
  freezeActive = false,
  burstSignal = null,
  koWinner = null,
}: ArenaBattle3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    combatMode,
    yourHp,
    rivalHp,
    beamBalance,
    stormRadiusPct,
    firewallActive,
    empActive,
    freezeActive,
    koWinner,
  });
  stateRef.current = {
    combatMode,
    yourHp,
    rivalHp,
    beamBalance,
    stormRadiusPct,
    firewallActive,
    empActive,
    freezeActive,
    koWinner,
  };

  const spawnBurstRef = useRef<((sig: CombatBurstSignal) => void) | null>(null);

  useEffect(() => {
    if (burstSignal) {
      spawnBurstRef.current?.(burstSignal);
    }
  }, [burstSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      const width = container.clientWidth || 340;
      const height = container.clientHeight || 205;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x04030b);
      scene.fog = new THREE.FogExp2(0x04030b, 0.09);

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
      camera.position.set(0, 1.85, 4.35);
      camera.lookAt(0, 0.82, 0);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      container.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight(0x94a3b8, 0.75));
      const cyanLight = new THREE.PointLight(0x22d3ee, 8, 8);
      cyanLight.position.set(-1.6, 2.2, 1.2);
      scene.add(cyanLight);

      const crimsonLight = new THREE.PointLight(0xf43f5e, 8, 8);
      crimsonLight.position.set(1.6, 2.2, 1.2);
      scene.add(crimsonLight);

      const grid = new THREE.GridHelper(12, 20, 0x3b0764, 0x0f172a);
      scene.add(grid);

      // Left Fighter (YOU - Cyan) & Right Fighter (RIVAL - Crimson)
      const youBot = createBotMesh(0x22d3ee, 0x06b6d4);
      youBot.position.set(-1.45, 0, 0);
      youBot.rotation.y = Math.PI / 2;
      scene.add(youBot);

      const rivalBot = createBotMesh(0xf43f5e, 0xe11d48);
      rivalBot.position.set(1.45, 0, 0);
      rivalBot.rotation.y = -Math.PI / 2;
      scene.add(rivalBot);

      // Firewall Shield Dome around YOU
      const shieldDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 24, 18),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          wireframe: true,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
        })
      );
      shieldDome.position.set(-1.45, 0.75, 0);
      shieldDome.visible = false;
      scene.add(shieldDome);

      // Tug-of-War Energy Clash Beams (Mode 3: web_clash)
      const beamMatCyan = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
      });
      const beamMatCrimson = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
      });
      const cyanBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1, 12), beamMatCyan);
      cyanBeam.rotation.z = Math.PI / 2;
      cyanBeam.position.y = 0.82;
      scene.add(cyanBeam);

      const crimsonBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 1, 12), beamMatCrimson);
      crimsonBeam.rotation.z = Math.PI / 2;
      crimsonBeam.position.y = 0.82;
      scene.add(crimsonBeam);

      const clashCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 16),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
        })
      );
      clashCore.position.y = 0.82;
      scene.add(clashCore);

      // Crimson Storm Ring (Mode 4: custom)
      const stormRing = new THREE.Mesh(
        new THREE.RingGeometry(2.3, 2.55, 48),
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
        })
      );
      stormRing.rotation.x = -Math.PI / 2;
      stormRing.position.y = 0.04;
      scene.add(stormRing);

      // Dynamic Flying Projectiles & Hit Sparks
      interface ActiveBolt {
        mesh: THREE.Mesh;
        vx: number;
        targetX: number;
        color: number;
        isCrit: boolean;
      }
      interface ActiveSpark {
        mesh: THREE.Mesh;
        vx: number;
        vy: number;
        vz: number;
        life: number;
      }
      const bolts: ActiveBolt[] = [];
      const sparks: ActiveSpark[] = [];
      let shakeIntensity = 0;

      const spawnImpactSparks = (x: number, color: number, count: number) => {
        for (let i = 0; i < count; i++) {
          const m = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, 0.06, 0.06),
            new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending })
          );
          m.position.set(x, 0.8 + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3);
          scene.add(m);
          sparks.push({
            mesh: m,
            vx: (Math.random() - 0.5) * 3.8,
            vy: 0.8 + Math.random() * 2.6,
            vz: (Math.random() - 0.5) * 3.2,
            life: 0.55 + Math.random() * 0.3,
          });
        }
      };

      spawnBurstRef.current = (sig: CombatBurstSignal) => {
        const fromYou = sig.from === 'you';
        const isCrit = sig.kind === 'crit';
        const color =
          sig.kind === 'freeze'
            ? 0x38bdf8
            : sig.kind === 'emp'
              ? 0xfacc15
              : sig.kind === 'firewall'
                ? 0x34d399
                : fromYou
                  ? 0x22d3ee
                  : 0xf43f5e;

        const bolt = new THREE.Mesh(
          new THREE.SphereGeometry(isCrit ? 0.2 : 0.12, 12, 12),
          new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending })
        );
        bolt.scale.set(isCrit ? 2.8 : 1.9, 1, 1);
        bolt.position.set(fromYou ? -1.1 : 1.1, 0.84, 0);
        scene.add(bolt);
        bolts.push({
          mesh: bolt,
          vx: fromYou ? 7.5 : -7.5,
          targetX: fromYou ? 1.35 : -1.35,
          color,
          isCrit,
        });
      };

      const clock = new THREE.Clock();
      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(0.05, clock.getDelta());
        const t = clock.elapsedTime;
        const st = stateRef.current;

        // Idle hover & hit recoil
        youBot.position.y = Math.sin(t * 2.8) * 0.04;
        rivalBot.position.y = Math.cos(t * 2.8) * 0.04;

        // KO state collapse/spin
        if (st.koWinner === 'you') {
          rivalBot.rotation.z = Math.min(Math.PI / 2, rivalBot.rotation.z + dt * 4);
          rivalBot.position.y = 0.25;
        } else if (st.koWinner === 'rival') {
          youBot.rotation.z = Math.max(-Math.PI / 2, youBot.rotation.z - dt * 4);
          youBot.position.y = 0.25;
        }

        // Firewall Dome
        shieldDome.visible = st.firewallActive;
        if (shieldDome.visible) {
          shieldDome.rotation.y += dt * 1.4;
        }

        // Tug-of-War Energy Clash Beams (web_clash mode)
        const isClash = st.combatMode === 'web_clash';
        cyanBeam.visible = isClash;
        crimsonBeam.visible = isClash;
        clashCore.visible = isClash;
        if (isClash) {
          const clashX = Math.max(-1.25, Math.min(1.25, st.beamBalance * 1.25));
          const leftLen = Math.max(0.2, clashX - -1.4);
          const rightLen = Math.max(0.2, 1.4 - clashX);
          cyanBeam.scale.set(1, leftLen, 1);
          cyanBeam.position.x = -1.4 + leftLen / 2;
          crimsonBeam.scale.set(1, rightLen, 1);
          crimsonBeam.position.x = 1.4 - rightLen / 2;
          clashCore.position.x = clashX;
          clashCore.scale.setScalar(1 + Math.sin(t * 16) * 0.16);
        }

        // Crimson Storm Ring (custom mode)
        stormRing.visible = st.combatMode === 'custom';
        if (stormRing.visible) {
          const scale = Math.max(0.35, st.stormRadiusPct / 100);
          stormRing.scale.setScalar(scale);
          stormRing.rotation.z += dt * 0.6;
        }

        // Update flying plasma bolts
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          b.mesh.position.x += b.vx * dt;
          const hit = (b.vx > 0 && b.mesh.position.x >= b.targetX) || (b.vx < 0 && b.mesh.position.x <= b.targetX);
          if (hit) {
            spawnImpactSparks(b.targetX, b.color, b.isCrit ? 18 : 10);
            shakeIntensity = b.isCrit ? 0.16 : 0.09;
            scene.remove(b.mesh);
            b.mesh.geometry.dispose();
            (b.mesh.material as THREE.Material).dispose();
            bolts.splice(i, 1);
          }
        }

        // Update impact sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life -= dt;
          sp.vy -= 6.5 * dt;
          sp.mesh.position.x += sp.vx * dt;
          sp.mesh.position.y = Math.max(0.03, sp.mesh.position.y + sp.vy * dt);
          sp.mesh.position.z += sp.vz * dt;
          sp.mesh.scale.setScalar(Math.max(0.01, sp.life * 1.4));
          if (sp.life <= 0) {
            scene.remove(sp.mesh);
            sp.mesh.geometry.dispose();
            (sp.mesh.material as THREE.Material).dispose();
            sparks.splice(i, 1);
          }
        }

        // Camera impact shake
        if (shakeIntensity > 0.002) {
          camera.position.x = (Math.random() - 0.5) * shakeIntensity;
          camera.position.y = 1.85 + (Math.random() - 0.5) * shakeIntensity;
          shakeIntensity *= 0.86;
        } else {
          camera.position.x = 0;
          camera.position.y = 1.85;
        }

        renderer?.render(scene, camera);
      };
      rafId = requestAnimationFrame(animate);

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 340;
        const h = container.clientHeight || 205;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', onResize);
        spawnBurstRef.current = null;
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      return () => {};
    }
  }, []);

  return (
    <div className="relative w-full h-[190px] sm:h-[210px] bg-[#04030b] overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Top Combatant HP Bars */}
      <div className="absolute top-2 inset-x-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex-1 space-y-0.5">
          <div className="flex items-center justify-between font-mono text-[9px] font-black text-cyan-300">
            <span>YOU</span>
            <span>{Math.max(0, Math.round(yourHp))} HP</span>
          </div>
          <div className="h-2 bg-black/70 border border-cyan-400/40 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, yourHp))}%` }}
            />
          </div>
        </div>
        <span className="font-mono text-[9px] font-black text-fuchsia-400 px-1">VS</span>
        <div className="flex-1 space-y-0.5">
          <div className="flex items-center justify-between font-mono text-[9px] font-black text-rose-300">
            <span>{Math.max(0, Math.round(rivalHp))} HP</span>
            <span>RIVAL</span>
          </div>
          <div className="h-2 bg-black/70 border border-rose-400/40 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-300 ml-auto"
              style={{ width: `${Math.max(0, Math.min(100, rivalHp))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Status Overlays (EMP / Freeze / KO) */}
      {(empActive || freezeActive || koWinner) && (
        <div className="absolute bottom-2 inset-x-2.5 flex items-center justify-center pointer-events-none">
          <span
            className={`px-2.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider border ${
              koWinner === 'you'
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : koWinner === 'rival'
                  ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                  : freezeActive
                    ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                    : 'bg-amber-500/25 border-amber-400 text-amber-200'
            }`}
          >
            {koWinner === 'you'
              ? '⚡ K.O. VICTORY!'
              : koWinner === 'rival'
                ? '💀 ELIMINATED'
                : freezeActive
                  ? '❄️ FROZEN BY RIVAL'
                  : '⚡ EMP GLITCH ACTIVE'}
          </span>
        </div>
      )}
    </div>
  );
}
