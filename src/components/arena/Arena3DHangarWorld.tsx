'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AVATAR_3D_PALETTES } from './Arena3DHangarCharacter';
import type { GameProtocolId } from './arenaTypes';

interface Arena3DHangarWorldProps {
  avatarId: string;
  algoLanguage: string;
  combatMode?: string;
  gameProtocol?: GameProtocolId;
  playerName?: string;
  playerCollege?: string;
  tier?: string;
  elo?: number;
  wins?: number;
  losses?: number;
  winStreak?: number;
  teamSize?: string;
  paused?: boolean;
}

function createCodeMonitorTexture(accentHex = '#00F0FF'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(6, 14, 30, 0.92)';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.fillStyle = 'rgba(0, 240, 255, 0.07)';
    for (let y = 0; y < 512; y += 6) {
      ctx.fillRect(0, y, 1024, 2);
    }

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 1008, 496);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
    ctx.fillRect(24, 24, 976, 60);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 976, 60);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 30px monospace';
    ctx.fillText('KΛ ARENA // LIVE COMPILER CORE', 48, 64);

    ctx.fillStyle = '#34D399';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('● JUDGE0 READY · 12ms', 660, 62);

    const lines = [
      { c: '#38BDF8', t: 'def optimize_breach(nodes: list[int], k: int) -> int:' },
      { c: '#CBD5E1', t: '    dp = [0] * (len(nodes) + 1)' },
      { c: '#F8FAFC', t: '    for idx, weight in enumerate(nodes):' },
      { c: '#FBBF24', t: '        dp[idx + 1] = max(dp[idx], dp[max(0, idx - 1)] + weight)' },
      { c: '#34D399', t: '    return dp[-1]  # O(N) Optimal · 10/10 PASSED' },
      { c: '#475569', t: '────────────────────────────────────────────────────────' },
      { c: '#FB7185', t: '[SECURITY] ANTI-PASTE SHIELD: ARMED | ELO: +24 / -14' },
    ];
    ctx.font = 'bold 26px monospace';
    lines.forEach((ln, idx) => {
      ctx.fillStyle = ln.c;
      ctx.fillText(ln.t, 44, 146 + idx * 52);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTelemetryHoloTexture(
  accentHex: string,
  lang: string,
  tier: string,
  elo: number,
  wins: number,
  streak: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(6, 14, 30, 0.92)';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.fillStyle = 'rgba(168, 85, 247, 0.06)';
    for (let y = 0; y < 512; y += 6) {
      ctx.fillRect(0, y, 1024, 2);
    }

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 1008, 496);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
    ctx.fillRect(24, 24, 976, 60);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 976, 60);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 30px monospace';
    ctx.fillText('MATCH TELEMETRY // COMBAT MATRIX', 48, 64);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`LANG: ${lang.toUpperCase()}`, 760, 62);

    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('RANK DIVISION', 48, 134);
    ctx.fillText('COMBAT RATING', 420, 134);
    ctx.fillText('WIN STREAK', 740, 134);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(tier.toUpperCase(), 48, 182);
    ctx.fillStyle = accentHex;
    ctx.fillText(`${elo} ELO`, 420, 182);
    ctx.fillStyle = '#34D399';
    ctx.fillText(`${wins}W · ${streak}🔥`, 740, 182);

    // Performance wave bars
    const bars = [0.42, 0.68, 0.55, 0.88, 0.74, 0.94, 0.82, 0.97, 0.79, 0.91, 0.86, 0.99];
    bars.forEach((h, i) => {
      const bx = 48 + i * 78;
      const bh = Math.round(h * 150);
      ctx.fillStyle = i >= 9 ? '#34D399' : accentHex;
      ctx.fillRect(bx, 410 - bh, 52, bh);
    });

    ctx.fillStyle = '#CBD5E1';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('COMPLEXITY VERIFIER: O(N log N) PASS · SANDBOX: ISOLATED', 48, 466);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Kollabrix KΛ ARENA AAA Full-Screen 3D Neon Stage + Animated Mixamo Warrior:
 * - Mounts full-width Neon Stage (`neon-stage.glb`) with wet reflective floor, obsidian pillars & portal halo ring
 * - Flanks the hero with translucent holographic code compiler & match telemetry displays
 * - Reacts dynamically across BREACH, DEADZONE, and TITAN FORGE protocols
 */
export function Arena3DHangarWorld({
  avatarId,
  algoLanguage,
  combatMode = 'blitz',
  gameProtocol = 'breach',
  playerName = 'Builder',
  playerCollege = 'KOLLABRIX',
  tier = 'SILVER I',
  elo = 1200,
  wins = 0,
  losses = 0,
  winStreak = 0,
  teamSize = '1v1',
  paused = false,
}: Arena3DHangarWorldProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const avatarIdRef = useRef(avatarId);
  avatarIdRef.current = avatarId;
  const protocolRef = useRef<GameProtocolId>(gameProtocol);
  protocolRef.current = gameProtocol;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const eloRef = useRef(elo);
  eloRef.current = elo;
  const winsRef = useRef(wins);
  winsRef.current = wins;
  const streakRef = useRef(winStreak);
  streakRef.current = winStreak;
  const applySkinFnRef = useRef<((id: string) => void) | null>(null);
  const applyProtocolFnRef = useRef<((proto: GameProtocolId) => void) | null>(null);

  useEffect(() => {
    applySkinFnRef.current?.(avatarId);
  }, [avatarId]);

  useEffect(() => {
    applyProtocolFnRef.current?.(gameProtocol);
  }, [gameProtocol]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let rafId = 0;

    try {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x04030c);
      scene.fog = new THREE.FogExp2(0x070414, 0.022);

      const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
      camera.position.set(0, 1.85, 5.45);
      camera.lookAt(0, 1.82, -2.5);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      container.appendChild(renderer.domElement);

      pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();

      const geos: THREE.BufferGeometry[] = [];
      const mats: THREE.Material[] = [];
      const textures: THREE.Texture[] = [];
      const tg = <T extends THREE.BufferGeometry>(g: T): T => {
        geos.push(g);
        return g;
      };
      const tm = <T extends THREE.Material>(m: T): T => {
        mats.push(m);
        return m;
      };

      // --- AAA NEON PORTAL STUDIO LIGHTING ---
      scene.add(new THREE.HemisphereLight(0xa5b4fc, 0x05030d, 0.85));

      const topKey = new THREE.DirectionalLight(0xf8fafc, 1.45);
      topKey.position.set(-2.5, 7.5, 6.0);
      scene.add(topKey);

      const frontFill = new THREE.DirectionalLight(0xa5f3fc, 0.9);
      frontFill.position.set(3.0, 3.2, 5.5);
      scene.add(frontFill);

      // Portal Ring Core Backlight + Pillar Wash Lights
      const portalLight = new THREE.PointLight(0xd946ef, 24.0, 22, 1.25);
      portalLight.position.set(0, 2.3, -3.25);
      scene.add(portalLight);

      const stageGlowLight = new THREE.PointLight(0x00f0ff, 12.0, 16, 1.2);
      stageGlowLight.position.set(0, 0.55, -0.55);
      scene.add(stageGlowLight);

      // Rising Cyber Neon Particles along Stage Corridor
      const emberCount = 85;
      const emberPositions = new Float32Array(emberCount * 3);
      for (let i = 0; i < emberCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.4 + Math.random() * 5.2;
        emberPositions[i * 3] = Math.cos(a) * r;
        emberPositions[i * 3 + 1] = 0.2 + Math.random() * 4.8;
        emberPositions[i * 3 + 2] = Math.sin(a) * r - 1.5;
      }
      const emberGeo = tg(new THREE.BufferGeometry());
      emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
      const emberMat = tm(
        new THREE.PointsMaterial({
          color: 0x38bdf8,
          size: 0.045,
          transparent: true,
          opacity: 0.72,
        })
      );
      const embers = new THREE.Points(emberGeo, emberMat);
      scene.add(embers);

      // Load Blender 5.3.0 Full-Screen Neon Stage (.glb) + Sculpted Mixamo Warrior (.glb)
      const gltfLoader = new GLTFLoader();
      let assetDisposed = false;
      const stageRoot = new THREE.Group();
      scene.add(stageRoot);

      const heroRoot = new THREE.Group();
      heroRoot.position.set(0, 0, -0.55);
      scene.add(heroRoot);

      // Sleek Grounded Tactical Ring Under Fighter Boots
      const floorRingMat = tm(
        new THREE.MeshBasicMaterial({
          color: 0x00f0ff,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          toneMapped: false,
        })
      );
      const floorRing = new THREE.Mesh(tg(new THREE.RingGeometry(0.68, 0.75, 64)), floorRingMat);
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.set(0, 0.015, 0);
      heroRoot.add(floorRing);

      const innerRingMat = tm(
        new THREE.MeshBasicMaterial({
          color: 0xff4655,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          toneMapped: false,
        })
      );
      const innerPad = new THREE.Mesh(tg(new THREE.CircleGeometry(0.68, 48)), innerRingMat);
      innerPad.rotation.x = -Math.PI / 2;
      innerPad.position.set(0, 0.01, 0);
      heroRoot.add(innerPad);

      const heroRimLight = new THREE.PointLight(0xff4655, 11.0, 12);
      heroRimLight.position.set(-2.2, 2.8, -1.8);
      scene.add(heroRimLight);

      const heroFillLight = new THREE.PointLight(0x00f0ff, 8.5, 11);
      heroFillLight.position.set(2.0, 2.6, 2.2);
      scene.add(heroFillLight);

      let heroScene: THREE.Group | null = null;
      let heroMixer: THREE.AnimationMixer | null = null;
      let stageScene: THREE.Group | null = null;
      let ringMatRef: THREE.MeshStandardMaterial | null = null;

      // Dual Floating Holographic Coding Displays Flanking the Neon Portal
      const codeHoloTex = createCodeMonitorTexture('#00F0FF');
      const statsHoloTex = createTelemetryHoloTexture(
        '#00F0FF',
        algoLanguage,
        tier,
        eloRef.current,
        winsRef.current,
        streakRef.current
      );
      textures.push(codeHoloTex, statsHoloTex);

      const leftHoloGroup = new THREE.Group();
      leftHoloGroup.position.set(-1.82, 1.85, -1.95);
      leftHoloGroup.rotation.y = 0.45;
      scene.add(leftHoloGroup);

      const leftHoloScreen = new THREE.Mesh(
        tg(new THREE.PlaneGeometry(1.44, 0.72)),
        tm(
          new THREE.MeshBasicMaterial({
            map: codeHoloTex,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            toneMapped: false,
          })
        )
      );
      leftHoloGroup.add(leftHoloScreen);

      const rightHoloGroup = new THREE.Group();
      rightHoloGroup.position.set(1.82, 1.85, -1.95);
      rightHoloGroup.rotation.y = -0.45;
      scene.add(rightHoloGroup);

      const rightHoloScreen = new THREE.Mesh(
        tg(new THREE.PlaneGeometry(1.44, 0.72)),
        tm(
          new THREE.MeshBasicMaterial({
            map: statsHoloTex,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            toneMapped: false,
          })
        )
      );
      rightHoloGroup.add(rightHoloScreen);

      const applyHeroSkin = (skinId: string) => {
        const pal = AVATAR_3D_PALETTES[skinId] || AVATAR_3D_PALETTES.walker;
        heroFillLight.color.setHex(pal.visorGlow);
        if (!heroScene) return;
        heroScene.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh || !mesh.material) return;
          const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const n = mesh.name.toLowerCase();
          for (const rawMat of matsArr) {
            const mat = rawMat as THREE.MeshStandardMaterial;
            if (n.includes('joint') || n.includes('visor') || n.includes('glow')) {
              mat.color?.setHex(pal.armorDark);
              mat.emissive?.setHex(pal.visorGlow);
              mat.emissiveIntensity = 1.8;
              mat.metalness = 0.85;
              mat.roughness = 0.22;
            } else {
              mat.color?.setHex(pal.armorMain);
              mat.metalness = 0.88;
              mat.roughness = 0.24;
            }
          }
        });
      };
      applySkinFnRef.current = applyHeroSkin;

      // Full-Screen AAA Neon Stage (oriented & optimized in Blender 5.3.0)
      gltfLoader.load(
        '/models/neon-stage.glb',
        (gltf) => {
          if (assetDisposed) return;
          stageScene = gltf.scene;
          stageScene.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh || !mesh.material) return;
            const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const rawMat of matsArr) {
              const mat = rawMat as THREE.MeshStandardMaterial;
              if (mat.name === 'Arena_Neon_Ring') {
                mat.toneMapped = false;
                mat.emissiveIntensity = 2.6;
                mat.needsUpdate = true;
                ringMatRef = mat;
              } else if (mat.name === 'Arena_Sky_Nebula') {
                mat.fog = false;
                mat.toneMapped = false;
                mat.emissiveIntensity = 0.9;
                mat.needsUpdate = true;
              }
            }
          });
          stageRoot.add(stageScene);

          // Exact Raycast onto the Neon Stage floor at hero spot (0, -0.55)
          const raycaster = new THREE.Raycaster(
            new THREE.Vector3(0, 4.0, -0.55),
            new THREE.Vector3(0, -1, 0)
          );
          stageRoot.updateMatrixWorld(true);
          const hits = raycaster.intersectObject(stageScene, true);
          if (hits.length > 0) {
            heroRoot.position.set(0, hits[0].point.y, -0.55);
          }
        },
        undefined,
        () => {}
      );

      // Center Sculpted Animated Warrior from Mixamo + Blender 5.3.0
      gltfLoader.load(
        '/models/hero-warrior.glb',
        (gltf) => {
          if (assetDisposed) return;
          heroScene = gltf.scene;
          const box = new THREE.Box3().setFromObject(heroScene);
          const height = Math.max(0.1, box.max.y - box.min.y);
          const normScale = 2.22 / height;
          heroScene.scale.setScalar(normScale);

          const scaledBox = new THREE.Box3().setFromObject(heroScene);
          const center = scaledBox.getCenter(new THREE.Vector3());
          heroScene.position.set(-center.x, -scaledBox.min.y, -center.z);
          heroRoot.add(heroScene);

          if (gltf.animations && gltf.animations.length > 0) {
            heroMixer = new THREE.AnimationMixer(heroScene);
            const action = heroMixer.clipAction(gltf.animations[0]);
            action.play();
          }
          applyHeroSkin(avatarIdRef.current);
        },
        undefined,
        () => {}
      );

      const applyProtocolScene = (proto: GameProtocolId) => {
        if (proto === 'breach') {
          heroRimLight.color.setHex(0xff4655);
          stageGlowLight.color.setHex(0xff4655);
          portalLight.color.setHex(0xd946ef);
          floorRingMat.color.setHex(0xff4655);
          innerRingMat.color.setHex(0xff4655);
          emberMat.color.setHex(0xff4655);
          ringMatRef?.emissive?.setHex(0xffffff);
        } else if (proto === 'deadzone') {
          heroRimLight.color.setHex(0x10b981);
          stageGlowLight.color.setHex(0x10b981);
          portalLight.color.setHex(0x10b981);
          floorRingMat.color.setHex(0x10b981);
          innerRingMat.color.setHex(0x10b981);
          emberMat.color.setHex(0x10b981);
          ringMatRef?.emissive?.setHex(0x86efac);
        } else {
          heroRimLight.color.setHex(0x00f0ff);
          stageGlowLight.color.setHex(0x00f0ff);
          portalLight.color.setHex(0x00f0ff);
          floorRingMat.color.setHex(0x00f0ff);
          innerRingMat.color.setHex(0x00f0ff);
          emberMat.color.setHex(0x00f0ff);
          ringMatRef?.emissive?.setHex(0xa5f3fc);
        }
      };
      applyProtocolFnRef.current = applyProtocolScene;
      applyProtocolScene(protocolRef.current);

      // --- INTERACTIVE 360 DRAG & CAMERA PARALLAX ---
      let targetYaw = 0.08;
      let currentYaw = 0.08;
      let targetCamX = 0;
      let targetCamY = 1.85;
      let isDragging = false;
      let prevX = 0;

      const onPointerDown = (e: PointerEvent) => {
        const target = e.target as HTMLElement;
        if (target && target.closest('button, a, input, aside, header')) return;
        isDragging = true;
        prevX = e.clientX;
      };
      const onPointerMove = (e: PointerEvent) => {
        if (isDragging) {
          const dx = e.clientX - prevX;
          prevX = e.clientX;
          targetYaw += dx * 0.012;
        }
        const nx = e.clientX / (window.innerWidth || 1) - 0.5;
        const ny = e.clientY / (window.innerHeight || 1) - 0.5;
        targetCamX = nx * 0.55;
        targetCamY = 1.85 - ny * 0.18;
      };
      const onPointerUp = () => {
        isDragging = false;
      };

      window.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      const clock = new THREE.Clock();
      let lastRenderTime = 0;
      let elapsed = 0;
      const animate = (nowMs: number = 0) => {
        rafId = requestAnimationFrame(animate);

        // Sleep completely (0% GPU/CPU) when modal is open or tab is hidden
        if (pausedRef.current || (typeof document !== 'undefined' && document.hidden)) {
          return;
        }

        const minInterval = isDragging ? 15 : 30;
        if (nowMs - lastRenderTime < minInterval) {
          return;
        }
        lastRenderTime = nowMs;

        const delta = Math.min(0.05, clock.getDelta());
        elapsed += delta;
        const t = elapsed;
        currentYaw += (targetYaw - currentYaw) * 0.1;
        heroRoot.rotation.y = currentYaw;

        if (heroMixer) {
          heroMixer.update(delta);
        }
        embers.rotation.y = t * 0.14;
        leftHoloGroup.position.y = 1.85 + Math.sin(t * 1.3) * 0.04;
        rightHoloGroup.position.y = 1.85 + Math.cos(t * 1.3) * 0.04;

        camera.position.x += (targetCamX - camera.position.x) * 0.06;
        camera.position.y += (targetCamY - camera.position.y) * 0.06;
        camera.lookAt(0, 1.82, -2.5);

        renderer?.render(scene, camera);
      };
      rafId = requestAnimationFrame(animate);

      return () => {
        assetDisposed = true;
        applySkinFnRef.current = null;
        applyProtocolFnRef.current = null;
        cancelAnimationFrame(rafId);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('resize', onResize);
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
        textures.forEach((tx) => tx.dispose());
        envRT?.dispose();
        pmrem?.dispose();
        if (renderer) {
          renderer.dispose();
          try {
            renderer.forceContextLoss();
          } catch {}
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      return () => {};
    }
  }, [teamSize]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-0 bg-[#03060f] cursor-grab active:cursor-grabbing"
    />
  );
}
