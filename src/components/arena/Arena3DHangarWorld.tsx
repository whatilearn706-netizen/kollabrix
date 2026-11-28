'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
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
    ctx.fillStyle = '#061224';
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle terminal scanlines
    ctx.fillStyle = 'rgba(0, 240, 255, 0.08)';
    for (let y = 0; y < 512; y += 6) {
      ctx.fillRect(0, y, 1024, 2);
    }

    // Glowing outer bezel frame
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 1008, 496);

    // Header bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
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

    // Code lines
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
  tex.flipY = false;
  return tex;
}

/**
 * Kollabrix KΛ ARENA AAA 3D Cyber Stage + Animated Mixamo Warrior:
 * - Loads full cleaned Cyber War-Room Stage (`cyber-stage.glb`) from Blender 5.3.0
 * - Binds live dark syntax-highlighted KΛ ARENA code telemetry to wall monitors
 * - Auto-raycasts exact raised deck elevation to plant the Mixamo Fighter (`hero-warrior.glb`)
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
      scene.background = new THREE.Color(0x03050a);
      scene.fog = new THREE.FogExp2(0x03050a, 0.045);

      const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 90);
      camera.position.set(0, 3.35, 7.6);
      camera.lookAt(0, 2.25, -0.4);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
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

      // --- AAA STUDIO & CYBER STAGE LIGHTING ---
      scene.add(new THREE.HemisphereLight(0xdbeafe, 0x040711, 1.05));

      const topKey = new THREE.DirectionalLight(0xf8fafc, 2.2);
      topKey.position.set(-2.2, 7.5, 5.2);
      scene.add(topKey);

      const frontFill = new THREE.DirectionalLight(0xbae6fd, 1.15);
      frontFill.position.set(3.2, 3.8, 6.2);
      scene.add(frontFill);

      const stageGlowLight = new THREE.PointLight(0x00f0ff, 10.0, 18, 1.3);
      stageGlowLight.position.set(0, 4.2, -0.5);
      scene.add(stageGlowLight);

      // Matte Obsidian Reflective Floor beneath Cyber Stage
      const mirrorFloor = new Reflector(tg(new THREE.PlaneGeometry(48, 48)), {
        clipBias: 0.003,
        textureWidth: Math.min(512, width),
        textureHeight: Math.min(512, height),
        color: 0x070a12,
      });
      mirrorFloor.rotation.x = -Math.PI / 2;
      mirrorFloor.position.y = -0.01;
      scene.add(mirrorFloor);

      const blueprintGrid = new THREE.GridHelper(48, 48, 0x162033, 0x0b101b);
      blueprintGrid.position.y = 0.0;
      scene.add(blueprintGrid);

      // Rising Cyber Sparks / Embers around Stage
      const emberCount = 65;
      const emberPositions = new Float32Array(emberCount * 3);
      for (let i = 0; i < emberCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.6 + Math.random() * 3.8;
        emberPositions[i * 3] = Math.cos(a) * r;
        emberPositions[i * 3 + 1] = 0.4 + Math.random() * 4.5;
        emberPositions[i * 3 + 2] = Math.sin(a) * r;
      }
      const emberGeo = tg(new THREE.BufferGeometry());
      emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
      const emberMat = tm(
        new THREE.PointsMaterial({
          color: 0x38bdf8,
          size: 0.042,
          transparent: true,
          opacity: 0.65,
        })
      );
      const embers = new THREE.Points(emberGeo, emberMat);
      scene.add(embers);

      // Load Blender 5.3.0 Cyber War-Room Stage (.glb) + Sculpted Mixamo Warrior (.glb)
      const gltfLoader = new GLTFLoader();
      let assetDisposed = false;
      const stageRoot = new THREE.Group();
      scene.add(stageRoot);

      const heroRoot = new THREE.Group();
      heroRoot.position.set(0, 1.47, 0.05);
      scene.add(heroRoot);

      const heroRimLight = new THREE.PointLight(0xff4655, 8.5, 11);
      heroRimLight.position.set(-2.2, 3.8, -1.6);
      scene.add(heroRimLight);

      const heroFillLight = new THREE.PointLight(0x00f0ff, 6.8, 10);
      heroFillLight.position.set(2.2, 3.6, 2.4);
      scene.add(heroFillLight);

      let heroScene: THREE.Group | null = null;
      let heroMixer: THREE.AnimationMixer | null = null;
      let stageScene: THREE.Group | null = null;
      const monitorTex = createCodeMonitorTexture('#00F0FF');
      textures.push(monitorTex);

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

      // Full AAA Cyber Stage (cleaned & oriented in Blender 5.3.0)
      gltfLoader.load(
        '/models/cyber-stage.glb',
        (gltf) => {
          if (assetDisposed) return;
          stageScene = gltf.scene;
          stageScene.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh || !mesh.material) return;
            const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const rawMat of matsArr) {
              const mat = rawMat as THREE.MeshStandardMaterial;
              if (mat.name === 'Arena_Monitors') {
                mat.color?.setHex(0xffffff);
                mat.map = monitorTex;
                mat.emissiveMap = monitorTex;
                mat.emissive?.setHex(0xffffff);
                mat.emissiveIntensity = 1.35;
                mat.toneMapped = false;
                mat.needsUpdate = true;
              }
            }
          });
          stageRoot.add(stageScene);

          // Exact Raycast downward onto the open center-left landing of the raised cyber deck
          const raycaster = new THREE.Raycaster(
            new THREE.Vector3(-0.42, 6.0, 0.25),
            new THREE.Vector3(0, -1, 0)
          );
          stageRoot.updateMatrixWorld(true);
          const hits = raycaster.intersectObject(stageScene, true);
          if (hits.length > 0) {
            heroRoot.position.set(-0.42, hits[0].point.y, 0.25);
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
          const normScale = 2.05 / height;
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
          emberMat.color.setHex(0xff4655);
        } else if (proto === 'deadzone') {
          heroRimLight.color.setHex(0x10b981);
          stageGlowLight.color.setHex(0x10b981);
          emberMat.color.setHex(0x10b981);
        } else {
          heroRimLight.color.setHex(0x00f0ff);
          stageGlowLight.color.setHex(0x00f0ff);
          emberMat.color.setHex(0x00f0ff);
        }
      };
      applyProtocolFnRef.current = applyProtocolScene;
      applyProtocolScene(protocolRef.current);

      // --- INTERACTIVE 360 DRAG & CAMERA PARALLAX ---
      let targetYaw = 0.08;
      let currentYaw = 0.08;
      let targetCamX = 0;
      let targetCamY = 3.35;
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
        targetCamX = nx * 0.65;
        targetCamY = 3.35 - ny * 0.25;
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

        camera.position.x += (targetCamX - camera.position.x) * 0.06;
        camera.position.y += (targetCamY - camera.position.y) * 0.06;
        camera.lookAt(0, 2.25, -0.4);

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
