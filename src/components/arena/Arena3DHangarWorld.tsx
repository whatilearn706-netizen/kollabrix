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
  envScene.background = new THREE.Color(0x090418);

  const stripGeo = new THREE.PlaneGeometry(6, 1.6);
  const magMat = new THREE.MeshBasicMaterial({ color: 0xec4899, side: THREE.DoubleSide });
  const magStrip = new THREE.Mesh(stripGeo, magMat);
  magStrip.position.set(-4.5, 2.5, -2.0);
  magStrip.lookAt(0, 1.5, 0);
  envScene.add(magStrip);

  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide });
  const cyanStrip = new THREE.Mesh(stripGeo, cyanMat);
  cyanStrip.position.set(4.5, 2.5, -2.0);
  cyanStrip.lookAt(0, 1.5, 0);
  envScene.add(cyanStrip);

  // Subtle front-top studio rim strip so sculpted armor & helmet visor catch crisp metallic highlights
  const keyMat = new THREE.MeshBasicMaterial({ color: 0x4338ca, side: THREE.DoubleSide });
  const keyStrip = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.2), keyMat);
  keyStrip.position.set(0, 4.8, 4.2);
  keyStrip.lookAt(0, 1.2, 0);
  envScene.add(keyStrip);

  const topMat = new THREE.MeshBasicMaterial({ color: 0x2e1065, side: THREE.DoubleSide });
  const topStrip = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), topMat);
  topStrip.position.set(0, 5.5, 0);
  topStrip.lookAt(0, 0, 0);
  envScene.add(topStrip);

  const rt = pmrem.fromScene(envScene, 0.04);
  stripGeo.dispose();
  magMat.dispose();
  cyanMat.dispose();
  keyStrip.geometry.dispose();
  keyMat.dispose();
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
      scene.background = new THREE.Color(0x03010a);
      scene.fog = new THREE.FogExp2(0x05020f, 0.042);

      const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
      camera.position.set(0, 1.82, 5.45);
      camera.lookAt(0, 1.82, -2.5);

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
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

      // --- DARK NEON PORTAL & FOCUSED HERO STUDIO LIGHTING ---
      scene.add(new THREE.HemisphereLight(0x6d28d9, 0x05020d, 0.55));

      const heroRoot = new THREE.Group();
      heroRoot.position.set(0, 0, -0.55);
      scene.add(heroRoot);

      // Tight studio key spotlight so every sculpted armor plate & leg reads clearly against the dark ring
      const heroSpot = new THREE.SpotLight(0xf1f5f9, 22.0, 13, Math.PI / 6.5, 0.65, 1.2);
      heroSpot.position.set(-1.3, 5.4, 4.2);
      heroSpot.target = heroRoot;
      scene.add(heroSpot);

      // Soft front fill for helmet & thigh contours + dual neon rim lights matching portal ring sides
      const heroKeyFill = new THREE.PointLight(0xe0e7ff, 7.5, 8.5, 1.4);
      heroKeyFill.position.set(0.8, 2.1, 2.4);
      scene.add(heroKeyFill);

      const heroRimLight = new THREE.PointLight(0xf43f8e, 14.0, 8.5, 1.4);
      heroRimLight.position.set(-1.6, 2.1, -1.6);
      scene.add(heroRimLight);

      const heroFillLight = new THREE.PointLight(0x06b6d4, 14.0, 8.5, 1.4);
      heroFillLight.position.set(1.6, 2.1, -1.6);
      scene.add(heroFillLight);

      // Matching left-magenta & right-blue portal lights illuminating dark obsidian crystals & wet floor
      const ringLeftPink = new THREE.PointLight(0xe11d95, 26.0, 15, 1.3);
      ringLeftPink.position.set(-1.6, 2.25, -3.15);
      scene.add(ringLeftPink);

      const ringRightBlue = new THREE.PointLight(0x0284c7, 26.0, 15, 1.3);
      ringRightBlue.position.set(1.6, 2.25, -3.15);
      scene.add(ringRightBlue);

      const floorPoolGlow = new THREE.PointLight(0x9333ea, 16.0, 10.5, 1.45);
      floorPoolGlow.position.set(0, 0.9, -2.0);
      scene.add(floorPoolGlow);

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
        heroKeyFill.color.setHex(pal.accentTrim);
        if (!heroScene) return;
        const liftedArmor = new THREE.Color(pal.armorMain).lerp(new THREE.Color(0x94a3b8), 0.16);
        heroScene.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh || !mesh.material) return;
          const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const n = mesh.name.toLowerCase();
          for (const rawMat of matsArr) {
            const mat = rawMat as THREE.MeshStandardMaterial;
            if (n.includes('joint') || n.includes('visor') || n.includes('glow')) {
              // Dark carbon under-suit with controlled saturated neon energy glow (zero white blowout)
              mat.color?.setHex(pal.armorDark);
              mat.emissive?.setHex(pal.visorGlow);
              mat.emissiveIntensity = 0.28;
              mat.metalness = 0.42;
              mat.roughness = 0.46;
            } else {
              // Outer sculpted satin-titanium armor plates
              mat.color?.copy(liftedArmor);
              mat.emissive?.setHex(0x000000);
              mat.emissiveIntensity = 0;
              mat.metalness = 0.72;
              mat.roughness = 0.30;
            }
            mat.needsUpdate = true;
          }
        });
      };
      applySkinFnRef.current = applyHeroSkin;

      // Full-Screen Dark Neon Stage (Blender 5.3.0) calibrated for dark-theme luxury with crisp crystal facets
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
                mat.emissiveIntensity = 1.48;
                mat.toneMapped = false;
                mat.needsUpdate = true;
              } else if (mat.name === 'Arena_Sky_Nebula') {
                mat.color?.setHex(0x000000);
                mat.emissive?.setHex(0x6b21a8);
                mat.emissiveIntensity = 0.26;
                mat.fog = false;
                mat.needsUpdate = true;
              } else if (mat.name === 'Arena_Obsidian_Pillars') {
                mat.color?.setHex(0x130e22);
                mat.metalness = 0.48;
                mat.roughness = 0.40;
                mat.needsUpdate = true;
              } else if (mat.name === 'Arena_Wet_Floor') {
                mat.color?.setHex(0x18112b);
                mat.emissive?.setHex(0x000000);
                mat.emissiveIntensity = 0;
                mat.metalness = 0.38;
                mat.roughness = 0.22;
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
