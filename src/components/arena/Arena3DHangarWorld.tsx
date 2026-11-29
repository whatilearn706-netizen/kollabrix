'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AVATAR_3D_PALETTES } from './Arena3DHangarCharacter';

export interface FriendStagePartner {
  id: string;
  name: string;
  avatarId: string;
}

export const HERO_MODEL_URLS: Record<string, string> = {
  walker: '/models/hero-warrior.glb',
  ronin: '/models/hero-dancer.glb',
  sentinel: '/models/hero-entry.glb',
  coder: '/models/hero-drunk.glb',
  architect: '/models/hero-crawl.glb',
};

interface Arena3DHangarWorldProps {
  avatarId: string;
  algoLanguage: string;
  combatMode?: string;
  playerName?: string;
  playerCollege?: string;
  tier?: string;
  elo?: number;
  wins?: number;
  losses?: number;
  winStreak?: number;
  teamSize?: string;
  paused?: boolean;
  friendPartner?: FriendStagePartner | null;
}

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

function applyPBRSuitToModel(root: THREE.Object3D, skinId: string) {
  const pal = AVATAR_3D_PALETTES[skinId] || AVATAR_3D_PALETTES.walker;
  const liftedArmor = new THREE.Color(pal.armorMain).lerp(new THREE.Color(0x94a3b8), 0.16);
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const n = mesh.name.toLowerCase();
    for (const rawMat of matsArr) {
      const mat = rawMat as THREE.MeshStandardMaterial;
      // Only re-tint untextured Mixamo Y-Bot meshes; preserve painted textures on Ch10/Ch44/Drunk characters
      if (n.includes('beta_')) {
        if (n.includes('joint')) {
          mat.color?.setHex(pal.armorDark);
          mat.emissive?.setHex(pal.visorGlow);
          mat.emissiveIntensity = 0.28;
          mat.metalness = 0.42;
          mat.roughness = 0.46;
        } else {
          mat.color?.copy(liftedArmor);
          mat.emissive?.setHex(0x000000);
          mat.emissiveIntensity = 0;
          mat.metalness = 0.72;
          mat.roughness = 0.30;
        }
        mat.needsUpdate = true;
      } else if (!mat.map) {
        mat.color?.copy(liftedArmor);
        mat.needsUpdate = true;
      }
    }
  });
}

function normalizeCharacterFit(obj: THREE.Object3D) {
  obj.scale.setScalar(1);
  obj.position.set(0, 0, 0);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  // Use max dimension so horizontal poses like Crawling scale to 1:1 human proportion instead of inflating
  const maxDim = Math.max(0.25, size.x, size.y, size.z);
  const normScale = 2.15 / maxDim;
  obj.scale.setScalar(normScale);
  obj.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(obj);
  const center = scaledBox.getCenter(new THREE.Vector3());
  obj.position.set(-center.x, -scaledBox.min.y, -center.z);
}

function getResponsiveStageFraming(w: number, h: number) {
  const aspect = Math.max(0.55, w / Math.max(1, h));
  const fov = aspect < 1.1 ? 54 : aspect > 1.75 ? 46 : 49;
  const camZ = aspect < 1.1 ? 6.65 : aspect > 1.75 ? 4.95 : 5.25;
  return { fov, camZ };
}

/**
 * Kollabrix KΛ ARENA AAA Full-Screen 3D Dark Neon Stage + 5-Model Roster & Dual-Warrior Support:
 * - Mounts Neon Stage (`neon-stage.glb`) with deep obsidian pillars, dark wet floor & magenta-to-cyan portal ring
 * - Dynamically loads & caches each of the 5 Mixamo GLB fighters with their unique animation clip
 */
export function Arena3DHangarWorld({
  avatarId,
  teamSize = '1v1',
  paused = false,
  friendPartner = null,
}: Arena3DHangarWorldProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const avatarIdRef = useRef(avatarId);
  avatarIdRef.current = avatarId;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const friendRef = useRef<FriendStagePartner | null>(friendPartner);
  friendRef.current = friendPartner;

  const syncHeroFnRef = useRef<((id: string) => void) | null>(null);
  const syncFriendFnRef = useRef<((f: FriendStagePartner | null) => void) | null>(null);

  useEffect(() => {
    syncHeroFnRef.current?.(avatarId);
  }, [avatarId]);

  useEffect(() => {
    syncFriendFnRef.current?.(friendPartner);
  }, [friendPartner]);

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

      const initialFraming = getResponsiveStageFraming(width, height);
      const camera = new THREE.PerspectiveCamera(initialFraming.fov, width / height, 0.1, 140);
      camera.position.set(0, 1.82, initialFraming.camZ);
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

      scene.add(new THREE.HemisphereLight(0x6d28d9, 0x05020d, 0.65));

      const stageAnchor = new THREE.Object3D();
      stageAnchor.position.set(0, 1.1, -0.55);
      scene.add(stageAnchor);

      const heroRoot = new THREE.Group();
      heroRoot.position.set(0, 0, -0.55);
      scene.add(heroRoot);

      const friendRoot = new THREE.Group();
      friendRoot.position.set(0.68, 0, -0.55);
      friendRoot.visible = false;
      scene.add(friendRoot);

      const heroSpot = new THREE.SpotLight(0xf1f5f9, 26.0, 14, Math.PI / 5.2, 0.65, 1.2);
      heroSpot.position.set(-1.3, 5.4, 4.2);
      heroSpot.target = stageAnchor;
      scene.add(heroSpot);

      const heroKeyFill = new THREE.PointLight(0xe0e7ff, 9.0, 10, 1.35);
      heroKeyFill.position.set(0.8, 2.1, 2.6);
      scene.add(heroKeyFill);

      const heroRimLight = new THREE.PointLight(0xf43f8e, 14.0, 9, 1.4);
      heroRimLight.position.set(-1.8, 2.1, -1.6);
      scene.add(heroRimLight);

      const heroFillLight = new THREE.PointLight(0x06b6d4, 14.0, 9, 1.4);
      heroFillLight.position.set(1.8, 2.1, -1.6);
      scene.add(heroFillLight);

      const ringLeftPink = new THREE.PointLight(0xe11d95, 26.0, 15, 1.3);
      ringLeftPink.position.set(-1.6, 2.25, -3.15);
      scene.add(ringLeftPink);

      const ringRightBlue = new THREE.PointLight(0x0284c7, 26.0, 15, 1.3);
      ringRightBlue.position.set(1.6, 2.25, -3.15);
      scene.add(ringRightBlue);

      const floorPoolGlow = new THREE.PointLight(0x9333ea, 16.0, 10.5, 1.45);
      floorPoolGlow.position.set(0, 0.9, -2.0);
      scene.add(floorPoolGlow);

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

      const modelCache = new Map<string, { scene: THREE.Group; animations: THREE.AnimationClip[] }>();
      let heroScene: THREE.Object3D | null = null;
      let heroMixer: THREE.AnimationMixer | null = null;
      let heroLoadToken = 0;

      let friendScene: THREE.Object3D | null = null;
      let friendMixer: THREE.AnimationMixer | null = null;
      let friendLoadToken = 0;
      let floorY = 0;

      const loadCachedModel = (
        url: string,
        cb: (entry: { scene: THREE.Group; animations: THREE.AnimationClip[] }) => void
      ) => {
        const hit = modelCache.get(url);
        if (hit) {
          cb(hit);
          return;
        }
        gltfLoader.load(
          url,
          (gltf) => {
            if (assetDisposed) return;
            const entry = { scene: gltf.scene, animations: gltf.animations || [] };
            modelCache.set(url, entry);
            cb(entry);
          },
          undefined,
          () => {}
        );
      };

      const mountModelIntoSlot = (
        skinId: string,
        targetRoot: THREE.Group,
        isFriend: boolean
      ) => {
        const url = HERO_MODEL_URLS[skinId] || HERO_MODEL_URLS.walker;
        const token = isFriend ? ++friendLoadToken : ++heroLoadToken;

        loadCachedModel(url, (entry) => {
          if (assetDisposed) return;
          if ((isFriend && token !== friendLoadToken) || (!isFriend && token !== heroLoadToken)) {
            return;
          }

          const cloned = cloneSkeleton(entry.scene);
          cloned.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh || !mesh.material) return;
            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map((m) => tm(m.clone()));
            } else {
              mesh.material = tm(mesh.material.clone());
            }
          });

          normalizeCharacterFit(cloned);
          applyPBRSuitToModel(cloned, skinId);

          if (isFriend) {
            if (friendScene) targetRoot.remove(friendScene);
            friendMixer?.stopAllAction();
            friendScene = cloned;
            targetRoot.add(cloned);
            if (entry.animations.length > 0) {
              friendMixer = new THREE.AnimationMixer(cloned);
              const act = friendMixer.clipAction(entry.animations[0]);
              act.time = 0.35;
              act.play();
            } else {
              friendMixer = null;
            }
            targetRoot.position.y = floorY;
            targetRoot.visible = true;
          } else {
            if (heroScene) targetRoot.remove(heroScene);
            heroMixer?.stopAllAction();
            heroScene = cloned;
            targetRoot.add(cloned);
            if (entry.animations.length > 0) {
              heroMixer = new THREE.AnimationMixer(cloned);
              heroMixer.clipAction(entry.animations[0]).play();
            } else {
              heroMixer = null;
            }
            const pal = AVATAR_3D_PALETTES[skinId] || AVATAR_3D_PALETTES.walker;
            heroKeyFill.color.setHex(pal.accentTrim);
            targetRoot.position.y = floorY;
          }
        });
      };

      const syncHeroModel = (skinId: string) => {
        mountModelIntoSlot(skinId, heroRoot, false);
      };
      syncHeroFnRef.current = syncHeroModel;

      const syncFriendOnStage = (partner: FriendStagePartner | null) => {
        if (!partner) {
          friendLoadToken++;
          friendRoot.visible = false;
          return;
        }
        mountModelIntoSlot(partner.avatarId, friendRoot, true);
      };
      syncFriendFnRef.current = syncFriendOnStage;

      gltfLoader.load(
        '/models/neon-stage.glb',
        (gltf) => {
          if (assetDisposed) return;
          const stageScene = gltf.scene;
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
              } else if (mat.name === 'Arena_Sky_Nebula') {
                mat.color?.setHex(0x000000);
                mat.emissive?.setHex(0x6b21a8);
                mat.emissiveIntensity = 0.26;
                mat.fog = false;
              } else if (mat.name === 'Arena_Obsidian_Pillars') {
                mat.color?.setHex(0x130e22);
                mat.metalness = 0.48;
                mat.roughness = 0.40;
              } else if (mat.name === 'Arena_Wet_Floor') {
                mat.color?.setHex(0x18112b);
                mat.emissive?.setHex(0x000000);
                mat.emissiveIntensity = 0;
                mat.metalness = 0.38;
                mat.roughness = 0.22;
              }
              mat.needsUpdate = true;
            }
          });
          stageRoot.add(stageScene);

          // Mount Energy Vortex Portal Shader & Halo inside the Arena_Neon_Ring
          let ringObj: THREE.Object3D | null = null;
          stageScene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh) return;
            const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            if (matsArr.some((m) => m?.name === 'Arena_Neon_Ring')) {
              ringObj = mesh;
            }
          });

          if (ringObj) {
            stageRoot.updateMatrixWorld(true);
            const ringBox = new THREE.Box3().setFromObject(ringObj);
            const ringCenter = ringBox.getCenter(new THREE.Vector3());
            const ringSize = ringBox.getSize(new THREE.Vector3());
            const ringRadius = Math.max(0.8, Math.max(ringSize.x, ringSize.y) * 0.485);

            const vortexUniforms = {
              uTime: { value: 0 },
            };

            const vortexMat = tm(
              new THREE.ShaderMaterial({
                uniforms: vortexUniforms,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide,
                vertexShader: `
                  varying vec2 vUv;
                  void main() {
                    vUv = uv * 2.0 - 1.0;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                  }
                `,
                fragmentShader: `
                  uniform float uTime;
                  varying vec2 vUv;

                  float hash(vec2 p) {
                    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
                  }

                  float noise(vec2 p) {
                    vec2 i = floor(p);
                    vec2 f = fract(p);
                    vec2 u = f * f * (3.0 - 2.0 * f);
                    return mix(
                      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
                      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
                      u.y
                    );
                  }

                  float fbm(vec2 p) {
                    float v = 0.0;
                    float a = 0.5;
                    for (int i = 0; i < 4; i++) {
                      v += a * noise(p);
                      p *= 2.05;
                      a *= 0.5;
                    }
                    return v;
                  }

                  void main() {
                    float r = length(vUv);
                    if (r > 1.0) discard;

                    float angle = atan(vUv.y, vUv.x);
                    // Swirling vortex twist
                    float swirl = angle + (1.0 - r) * 3.8 - uTime * 1.15;
                    vec2 polar = vec2(cos(swirl), sin(swirl)) * (r * 3.2) + vec2(uTime * 0.18, -uTime * 0.14);
                    float plasma = fbm(polar);

                    // Dynamic radiating energy lines outward from center
                    float rays = pow(0.5 + 0.5 * sin(angle * 10.0 + plasma * 5.5 - uTime * 2.2), 3.0);
                    float fineRays = pow(0.5 + 0.5 * cos(angle * 22.0 - r * 8.0 + uTime * 1.6), 4.0);

                    // Bright glowing core + rim energy ring
                    float core = exp(-r * 3.1) * 0.92;
                    float midSwirl = smoothstep(0.98, 0.12, r) * (0.28 + 0.72 * plasma);
                    float rimGlow = smoothstep(0.76, 0.99, r) * smoothstep(1.0, 0.92, r) * 0.85;

                    vec3 crimson = vec3(1.0, 0.14, 0.42);
                    vec3 violet = vec3(0.55, 0.18, 0.95);
                    vec3 cyanHot = vec3(0.25, 0.82, 1.0);

                    vec3 col = mix(violet, crimson, clamp(plasma * 1.25, 0.0, 1.0));
                    col += crimson * rays * (1.0 - r * 0.65) * 0.75;
                    col += cyanHot * fineRays * (0.35 + 0.65 * r) * 0.35;
                    col += mix(crimson, vec3(1.0, 0.72, 0.85), 0.55) * core;
                    col += mix(crimson, cyanHot, 0.35) * rimGlow;

                    float alpha = clamp(core * 0.85 + midSwirl * 0.52 + rays * 0.25 * (1.0 - r) + rimGlow * 0.75, 0.0, 0.92);
                    alpha *= smoothstep(1.0, 0.90, r);
                    gl_FragColor = vec4(col, alpha);
                  }
                `,
              })
            );

            const vortexMesh = new THREE.Mesh(
              tg(new THREE.CircleGeometry(ringRadius, 64)),
              vortexMat
            );
            vortexMesh.position.set(ringCenter.x, ringCenter.y, ringCenter.z - 0.02);
            stageRoot.add(vortexMesh);

            // Outer additive energy halo radiating beyond the ring
            const haloMat = tm(
              new THREE.ShaderMaterial({
                uniforms: vortexUniforms,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide,
                vertexShader: `
                  varying vec2 vUv;
                  void main() {
                    vUv = uv * 2.0 - 1.0;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                  }
                `,
                fragmentShader: `
                  uniform float uTime;
                  varying vec2 vUv;
                  void main() {
                    float r = length(vUv);
                    float a = atan(vUv.y, vUv.x);
                    float wave = 0.75 + 0.25 * sin(a * 6.0 - uTime * 2.0);
                    float ring = smoothstep(0.66, 0.78, r) * smoothstep(1.0, 0.74, r);
                    vec3 col = mix(vec3(1.0, 0.16, 0.48), vec3(0.32, 0.68, 1.0), 0.5 + 0.5 * cos(a + uTime * 0.6));
                    gl_FragColor = vec4(col, ring * wave * 0.42);
                  }
                `,
              })
            );
            const haloMesh = new THREE.Mesh(
              tg(new THREE.PlaneGeometry(ringRadius * 2.55, ringRadius * 2.55)),
              haloMat
            );
            haloMesh.position.set(ringCenter.x, ringCenter.y, ringCenter.z - 0.04);
            stageRoot.add(haloMesh);

            // Attach time updater for animate loop
            (stageRoot as any).__vortexUniforms = vortexUniforms;
          }

          const raycaster = new THREE.Raycaster(
            new THREE.Vector3(0, 4.0, -0.55),
            new THREE.Vector3(0, -1, 0)
          );
          stageRoot.updateMatrixWorld(true);
          const hits = raycaster.intersectObject(stageScene, true);
          if (hits.length > 0) {
            floorY = hits[0].point.y;
            heroRoot.position.y = floorY;
            friendRoot.position.y = floorY;
          }
        },
        undefined,
        () => {}
      );

      // Initial mount for Player & Optional Friend
      syncHeroModel(avatarIdRef.current);
      if (friendRef.current) {
        syncFriendOnStage(friendRef.current);
      }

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
        const nextFraming = getResponsiveStageFraming(w, h);
        camera.fov = nextFraming.fov;
        camera.aspect = w / h;
        camera.position.z = nextFraming.camZ;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      const clock = new THREE.Clock();
      let lastRenderTime = 0;
      let elapsed = 0;
      const animate = (nowMs: number = 0) => {
        rafId = requestAnimationFrame(animate);
        if (pausedRef.current || (typeof document !== 'undefined' && document.hidden)) return;

        const minInterval = isDragging ? 15 : 30;
        if (nowMs - lastRenderTime < minInterval) return;
        lastRenderTime = nowMs;

        const delta = Math.min(0.05, clock.getDelta());
        elapsed += delta;
        currentYaw += (targetYaw - currentYaw) * 0.1;
        const vu = (stageRoot as any).__vortexUniforms;
        if (vu) vu.uTime.value = elapsed;

        const hasFriend = Boolean(friendRef.current && friendRoot.visible);
        const targetHeroX = hasFriend ? -0.64 : 0;
        heroRoot.position.x += (targetHeroX - heroRoot.position.x) * 0.08;
        heroRoot.rotation.y = currentYaw + (hasFriend ? 0.14 : 0);

        if (hasFriend) {
          friendRoot.position.x += (0.64 - friendRoot.position.x) * 0.08;
          friendRoot.rotation.y = currentYaw - 0.24;
        }

        if (heroMixer) heroMixer.update(delta);
        if (friendMixer && hasFriend) friendMixer.update(delta);
        embers.rotation.y = elapsed * 0.12;

        camera.position.x += (targetCamX - camera.position.x) * 0.06;
        camera.position.y += (targetCamY - camera.position.y) * 0.06;
        camera.lookAt(0, 1.82, -2.5);

        renderer?.render(scene, camera);
      };
      rafId = requestAnimationFrame(animate);

      return () => {
        assetDisposed = true;
        syncHeroFnRef.current = null;
        syncFriendFnRef.current = null;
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
