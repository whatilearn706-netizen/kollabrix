'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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

/**
 * Creates a dark midnight-neon PMREM environment cube so metallic surfaces
 * catch only deep obsidian, neon magenta, and electric blue reflections (zero white studio glare).
 */
function buildDarkNeonPMREM(pmrem: THREE.PMREMGenerator): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x020107);

  const stripGeo = new THREE.PlaneGeometry(6, 1.2);
  const magMat = new THREE.MeshBasicMaterial({ color: 0xe11d95, side: THREE.DoubleSide });
  const magStrip = new THREE.Mesh(stripGeo, magMat);
  magStrip.position.set(-4.5, 2.5, -2.0);
  magStrip.lookAt(0, 1.5, 0);
  envScene.add(magStrip);

  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide });
  const cyanStrip = new THREE.Mesh(stripGeo, cyanMat);
  cyanStrip.position.set(4.5, 2.5, -2.0);
  cyanStrip.lookAt(0, 1.5, 0);
  envScene.add(cyanStrip);

  const topMat = new THREE.MeshBasicMaterial({ color: 0x3b0764, side: THREE.DoubleSide });
  const topStrip = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), topMat);
  topStrip.position.set(0, 5.5, 0);
  topStrip.lookAt(0, 0, 0);
  envScene.add(topStrip);

  const rt = pmrem.fromScene(envScene, 0.04);
  stripGeo.dispose();
  magMat.dispose();
  cyanMat.dispose();
  topStrip.geometry.dispose();
  topMat.dispose();
  return rt;
}

/**
 * Kollabrix KΛ ARENA AAA Full-Screen 3D Dark Neon Stage + Animated Mixamo Warrior:
 * - Mounts Neon Stage (`neon-stage.glb`) with deep obsidian pillars, dark wet floor & magenta-to-cyan portal ring
 * - Focused spotlight + neon rim lighting illuminates the grounded Mixamo Fighter cleanly
 */
export function Arena3DHangarWorld({
  avatarId,
  teamSize = '1v1',
  paused = false,
}: Arena3DHangarWorldProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const avatarIdRef = useRef(avatarId);
  avatarIdRef.current = avatarId;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const applySkinFnRef = useRef<((id: string) => void) | null>(null);

  useEffect(() => {
    applySkinFnRef.current?.(avatarId);
  }, [avatarId]);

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
      scene.background = new THREE.Color(0x020106);
      scene.fog = new THREE.FogExp2(0x04010a, 0.068);

      const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
      camera.position.set(0, 1.82, 5.45);
      camera.lookAt(0, 1.82, -2.5);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      container.appendChild(renderer.domElement);

      pmrem = new THREE.PMREMGenerator(renderer);
      envRT = buildDarkNeonPMREM(pmrem);
      scene.environment = envRT.texture;

      const geos: THREE.BufferGeometry[] = [];
      const mats: THREE.Material[] = [];
      const tg = <T extends THREE.BufferGeometry>(g: T): T => {
        geos.push(g);
        return g;
      };
      const tm = <T extends THREE.Material>(m: T): T => {
        mats.push(m);
        return m;
      };

      // --- DARK NEON PORTAL & FOCUSED HERO LIGHTING ---
      scene.add(new THREE.HemisphereLight(0x3b0764, 0x020106, 0.3));

      const heroRoot = new THREE.Group();
      heroRoot.position.set(0, 0, -0.55);
      scene.add(heroRoot);

      // Tight spotlight focused on the Mixamo Warrior so background pillars stay rich dark obsidian
      const heroSpot = new THREE.SpotLight(0xe2e8f0, 16.0, 12, Math.PI / 8, 0.72, 1.4);
      heroSpot.position.set(-1.1, 5.2, 3.8);
      heroSpot.target = heroRoot;
      scene.add(heroSpot);

      // Matching left-magenta & right-blue portal lights illuminating pillars & wet floor like Sketchfab Neon Stage
      const ringLeftPink = new THREE.PointLight(0xe11d95, 24.0, 14, 1.35);
      ringLeftPink.position.set(-1.55, 2.25, -3.15);
      scene.add(ringLeftPink);

      const ringRightBlue = new THREE.PointLight(0x0284c7, 24.0, 14, 1.35);
      ringRightBlue.position.set(1.55, 2.25, -3.15);
      scene.add(ringRightBlue);

      const floorPoolGlow = new THREE.PointLight(0x9333ea, 14.0, 9.5, 1.5);
      floorPoolGlow.position.set(0, 0.85, -2.0);
      scene.add(floorPoolGlow);

      const heroRimLight = new THREE.PointLight(0xec4899, 7.5, 9);
      heroRimLight.position.set(-1.9, 2.5, -1.7);
      scene.add(heroRimLight);

      const heroFillLight = new THREE.PointLight(0x38bdf8, 5.5, 9);
      heroFillLight.position.set(1.8, 2.3, 1.9);
      scene.add(heroFillLight);

      // Subtle dark violet/cyan floating dust motes in the portal beam
      const emberCount = 70;
      const emberPositions = new Float32Array(emberCount * 3);
      for (let i = 0; i < emberCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.2 + Math.random() * 4.8;
        emberPositions[i * 3] = Math.cos(a) * r;
        emberPositions[i * 3 + 1] = 0.25 + Math.random() * 4.5;
        emberPositions[i * 3 + 2] = Math.sin(a) * r - 1.5;
      }
      const emberGeo = tg(new THREE.BufferGeometry());
      emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
      const emberMat = tm(
        new THREE.PointsMaterial({
          color: 0xc084fc,
          size: 0.04,
          transparent: true,
          opacity: 0.55,
        })
      );
      const embers = new THREE.Points(emberGeo, emberMat);
      scene.add(embers);

      const gltfLoader = new GLTFLoader();
      let assetDisposed = false;
      const stageRoot = new THREE.Group();
      scene.add(stageRoot);

      let heroScene: THREE.Group | null = null;
      let heroMixer: THREE.AnimationMixer | null = null;
      let stageScene: THREE.Group | null = null;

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
              mat.emissiveIntensity = 1.25;
              mat.metalness = 0.82;
              mat.roughness = 0.26;
            } else {
              mat.color?.setHex(pal.armorMain);
              mat.metalness = 0.85;
              mat.roughness = 0.26;
            }
          }
        });
      };
      applySkinFnRef.current = applyHeroSkin;

      // Full-Screen Dark Neon Stage (Blender 5.3.0) calibrated to Sketchfab's dark purple/obsidian palette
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
                mat.color?.setHex(0x000000);
                mat.emissive?.setHex(0xffffff);
                mat.emissiveIntensity = 1.42;
                mat.toneMapped = false;
                mat.needsUpdate = true;
              } else if (mat.name === 'Arena_Sky_Nebula') {
                mat.color?.setHex(0x000000);
                mat.emissive?.setHex(0x6b21a8);
                mat.emissiveIntensity = 0.24;
                mat.fog = false;
                mat.needsUpdate = true;
              } else if (mat.name === 'Arena_Obsidian_Pillars') {
                mat.color?.setHex(0x080510);
                mat.metalness = 0.36;
                mat.roughness = 0.48;
                mat.needsUpdate = true;
              } else if (mat.name === 'Arena_Wet_Floor') {
                mat.color?.setHex(0x140b24);
                mat.emissive?.setHex(0x000000);
                mat.emissiveIntensity = 0;
                mat.metalness = 0.32;
                mat.roughness = 0.26;
                mat.needsUpdate = true;
              }
            }
          });
          stageRoot.add(stageScene);

          // Raycast down onto wet stage floor at (0, -0.55)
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

      // --- INTERACTIVE 360 DRAG & CAMERA PARALLAX ---
      let targetYaw = 0.08;
      let currentYaw = 0.08;
      let targetCamX = 0;
      let targetCamY = 1.82;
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
        targetCamY = 1.82 - ny * 0.16;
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
        currentYaw += (targetYaw - currentYaw) * 0.1;
        heroRoot.rotation.y = currentYaw;

        if (heroMixer) {
          heroMixer.update(delta);
        }
        embers.rotation.y = elapsed * 0.12;

        camera.position.x += (targetCamX - camera.position.x) * 0.06;
        camera.position.y += (targetCamY - camera.position.y) * 0.06;
        camera.lookAt(0, 1.82, -2.5);

        renderer?.render(scene, camera);
      };
      rafId = requestAnimationFrame(animate);

      return () => {
        assetDisposed = true;
        applySkinFnRef.current = null;
        cancelAnimationFrame(rafId);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('resize', onResize);
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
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
      className="fixed inset-0 z-0 bg-[#020106] cursor-grab active:cursor-grabbing"
    />
  );
}
