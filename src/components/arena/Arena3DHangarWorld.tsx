'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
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

const SKIN_NEON_HEX: Record<string, number> = {
  walker: 0x22d3ee,
  ronin: 0xe879f9,
  sentinel: 0xf43f5e,
  coder: 0x10b981,
  architect: 0x38bdf8,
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
  const magMat = new THREE.MeshBasicMaterial({ color: 0xf43f8e, side: THREE.DoubleSide });
  const magStrip = new THREE.Mesh(stripGeo, magMat);
  magStrip.position.set(-4.5, 2.6, -1.8);
  magStrip.lookAt(0, 1.5, 0);
  envScene.add(magStrip);

  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide });
  const cyanStrip = new THREE.Mesh(stripGeo, cyanMat);
  cyanStrip.position.set(4.5, 2.6, -1.8);
  cyanStrip.lookAt(0, 1.5, 0);
  envScene.add(cyanStrip);

  const keyMat = new THREE.MeshBasicMaterial({ color: 0x6366f1, side: THREE.DoubleSide });
  const keyStrip = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.4), keyMat);
  keyStrip.position.set(0, 5.0, 4.2);
  keyStrip.lookAt(0, 1.2, 0);
  envScene.add(keyStrip);

  const topMat = new THREE.MeshBasicMaterial({ color: 0x3b0764, side: THREE.DoubleSide });
  const topStrip = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), topMat);
  topStrip.position.set(0, 5.8, 0);
  topStrip.lookAt(0, 0, 0);
  envScene.add(topStrip);

  const rt = pmrem.fromScene(envScene, 0.035);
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
 * Injects a subtle AAA Fresnel cyber-rim highlight + optional emerald circuit veins onto a MeshStandardMaterial.
 */
function attachCyberRimShader(
  mat: THREE.MeshStandardMaterial,
  rimHex: number,
  rimPower: number,
  rimStrength: number,
  circuitVeins: boolean
) {
  const rimCol = new THREE.Color(rimHex);
  mat.customProgramCacheKey = () =>
    `cyber_rim_${rimHex}_${rimStrength.toFixed(2)}_${circuitVeins ? '1' : '0'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimPower = { value: rimPower };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vCyberWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vCyberWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uRimColor;
         uniform float uRimPower;
         uniform float uRimStrength;
         varying vec3 vCyberWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 viewDirCyber = normalize(cameraPosition - vCyberWorldPos);
        float fresnelCyber = pow(1.0 - clamp( abs(dot(normal, viewDirCyber)), 0.0, 1.0 ), uRimPower);
        gl_FragColor.rgb += uRimColor * fresnelCyber * uRimStrength;
        ${
          circuitVeins
            ? `
        float gridLine = smoothstep(0.955, 0.995, abs(sin(vCyberWorldPos.y * 26.0 + sin(vCyberWorldPos.x * 14.0) * 1.5)));
        gl_FragColor.rgb += uRimColor * gridLine * 0.42;
        `
            : ''
        }
        #include <dithering_fragment>
        `
      );
  };
  mat.needsUpdate = true;
}

export function applyPBRSuitToModel(root: THREE.Object3D, skinId: string) {
  const pal = AVATAR_3D_PALETTES[skinId] || AVATAR_3D_PALETTES.walker;
  const neonHex = SKIN_NEON_HEX[skinId] || 0x22d3ee;
  const liftedArmor = new THREE.Color(pal.armorMain).lerp(new THREE.Color(0x94a3b8), 0.14);

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const n = mesh.name.toLowerCase();

    for (const rawMat of matsArr) {
      const mat = rawMat as THREE.MeshStandardMaterial;
      mat.envMapIntensity = 1.65;

      if (n.includes('beta_')) {
        // Y-BOT CYBER: Carbon-titanium armor + HDR glowing cyan joints/visor that trigger selective bloom
        if (n.includes('joint')) {
          mat.color?.setHex(0x082f49);
          mat.emissive?.setHex(0x22d3ee);
          mat.emissiveIntensity = 1.55;
          mat.metalness = 0.5;
          mat.roughness = 0.28;
        } else {
          mat.color?.setHex(0x0f172a);
          mat.emissive?.setHex(0x020617);
          mat.emissiveIntensity = 0.15;
          mat.metalness = 0.86;
          mat.roughness = 0.22;
          attachCyberRimShader(mat, 0x38bdf8, 2.8, 0.65, false);
        }
        mat.needsUpdate = true;
      } else if (skinId === 'coder') {
        // DRUNK STALKER: Upgrade plain beige mannequin into Obsidian-Chrome Cyber Synth with Emerald circuit veins
        mat.map = null;
        mat.color?.setHex(0x0b1320);
        mat.emissive?.setHex(0x052e16);
        mat.emissiveIntensity = 0.35;
        mat.metalness = 0.84;
        mat.roughness = 0.24;
        attachCyberRimShader(mat, 0x10b981, 2.4, 0.95, true);
        mat.needsUpdate = true;
      } else if (mat.map) {
        // Textured Mixamo Heroes (CYBER DANCER, VANGUARD ENTRY, SHADOW CRAWLER): preserve textures + crisp neon rim
        mat.roughness = Math.min(0.62, mat.roughness ?? 0.55);
        mat.metalness = Math.max(0.24, mat.metalness ?? 0.2);
        attachCyberRimShader(mat, neonHex, 3.1, 0.48, false);
        mat.needsUpdate = true;
      } else {
        mat.color?.copy(liftedArmor);
        attachCyberRimShader(mat, neonHex, 2.8, 0.55, false);
        mat.needsUpdate = true;
      }
    }
  });
}

export function normalizeCharacterFit(obj: THREE.Object3D) {
  obj.scale.setScalar(1);
  obj.position.set(0, 0, 0);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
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
 * Builds a grounded Contact Shadow + Animated Glowing Holographic Tech Pedestal under a fighter slot.
 */
function createFighterHoloPedestal(
  tg: <T extends THREE.BufferGeometry>(g: T) => T,
  tm: <T extends THREE.Material>(m: T) => T,
  initialHex: number
) {
  const group = new THREE.Group();

  // 1. Soft radial contact shadow directly beneath boots so fighter never floats
  const shadowMat = tm(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float r = length(vUv);
          float a = smoothstep(1.0, 0.12, r) * 0.82;
          gl_FragColor = vec4(0.0, 0.0, 0.0, a);
        }
      `,
    })
  );
  const shadowDisc = new THREE.Mesh(tg(new THREE.PlaneGeometry(1.38, 1.38)), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.005;
  group.add(shadowDisc);

  // 2. Animated holographic dual-ring tech pedestal with rotating ticks & under-glow
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(initialHex) },
  };

  const holoMat = tm(
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float r = length(vUv);
          if (r > 1.0) discard;
          float a = atan(vUv.y, vUv.x);

          // Outer crisp ring + segmented cyber ticks
          float outerRing = smoothstep(0.83, 0.865, r) * smoothstep(0.90, 0.87, r);
          float ticks = step(0.55, sin(a * 24.0 + uTime * 1.4)) * smoothstep(0.76, 0.79, r) * smoothstep(0.82, 0.795, r);

          // Inner counter-rotating ring + radar sweep
          float innerRing = smoothstep(0.52, 0.545, r) * smoothstep(0.57, 0.55, r);
          float sweep = pow(0.5 + 0.5 * sin(a - uTime * 2.1), 5.0) * smoothstep(0.90, 0.35, r) * 0.38;

          // Subtle center energy pool
          float centerGlow = exp(-r * 3.8) * 0.26;

          float intensity = outerRing * 1.35 + ticks * 0.95 + innerRing * 0.9 + sweep + centerGlow;
          vec3 col = mix(uColor, vec3(0.95, 0.98, 1.0), outerRing * 0.35);
          gl_FragColor = vec4(col * 1.35, clamp(intensity, 0.0, 0.95));
        }
      `,
    })
  );

  const holoDisc = new THREE.Mesh(tg(new THREE.PlaneGeometry(1.72, 1.72)), holoMat);
  holoDisc.rotation.x = -Math.PI / 2;
  holoDisc.position.y = 0.011;
  group.add(holoDisc);

  return { group, uniforms };
}

/**
 * Kollabrix KΛ ARENA AAA Full-Screen 3D Dark Neon Stage:
 * - Selective HDR UnrealBloomPass + ACES Filmic OutputPass
 * - Grounded Holo-Pedestal + Contact Shadow + Volumetric Ground Fog & Rising Sparks
 * - Custom Fresnel Cyber-Armor/Visor Shaders + Subtle Cinematic Camera Sway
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
    let composer: EffectComposer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let rafId = 0;

    try {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x020108);
      scene.fog = new THREE.FogExp2(0x04010d, 0.038);

      const initialFraming = getResponsiveStageFraming(width, height);
      const camera = new THREE.PerspectiveCamera(initialFraming.fov, width / height, 0.1, 140);
      let baseCamZ = initialFraming.camZ;
      camera.position.set(0, 1.82, baseCamZ);
      camera.lookAt(0, 1.82, -2.5);

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      container.appendChild(renderer.domElement);

      // HDR MSAA RenderTarget + EffectComposer (Selective UnrealBloom + ACES OutputPass)
      const composerRT = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(width * dpr)),
        Math.max(1, Math.floor(height * dpr)),
        {
          type: THREE.HalfFloatType,
          samples: 4,
        }
      );
      composer = new EffectComposer(renderer, composerRT);
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);

      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.38, // crisp neon strength without washing out faces
        0.52, // smooth halo spread
        0.90  // selective threshold: only HDR emissive portal rim, pedestal & cyber joints bloom
      );
      composer.addPass(bloomPass);

      const outputPass = new OutputPass();
      composer.addPass(outputPass);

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

      scene.add(new THREE.HemisphereLight(0x7c3aed, 0x05020d, 0.68));

      const stageAnchor = new THREE.Object3D();
      stageAnchor.position.set(0, 1.1, -0.55);
      scene.add(stageAnchor);

      const heroRoot = new THREE.Group();
      heroRoot.position.set(0, 0, -0.55);
      scene.add(heroRoot);

      const heroPedestal = createFighterHoloPedestal(
        tg,
        tm,
        SKIN_NEON_HEX[avatarIdRef.current] || 0x22d3ee
      );
      heroRoot.add(heroPedestal.group);

      const friendRoot = new THREE.Group();
      friendRoot.position.set(0.68, 0, -0.55);
      friendRoot.visible = false;
      scene.add(friendRoot);

      const friendPedestal = createFighterHoloPedestal(tg, tm, 0xf43f5e);
      friendRoot.add(friendPedestal.group);

      // Volumetric low-lying ground mist drifting across the stage floor
      const fogUniforms = { uTime: { value: 0 } };
      const groundFogMat = tm(
        new THREE.ShaderMaterial({
          uniforms: fogUniforms,
          transparent: true,
          depthWrite: false,
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            varying vec2 vUv;
            float hash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
            }
            float noise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              vec2 u = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
                u.y
              );
            }
            void main() {
              vec2 uv = vUv * 2.0 - 1.0;
              float r = length(uv * vec2(0.85, 1.15));
              float n1 = noise(vUv * 4.5 + vec2(uTime * 0.08, -uTime * 0.05));
              float n2 = noise(vUv * 8.0 - vec2(uTime * 0.06, uTime * 0.07));
              float wisp = n1 * 0.65 + n2 * 0.35;
              // Keep immediate center slightly clearer so wet floor reflection & pedestal shine
              float mask = smoothstep(1.0, 0.22, r) * smoothstep(0.05, 0.38, r);
              vec3 fogCol = mix(vec3(0.24, 0.06, 0.42), vec3(0.05, 0.26, 0.45), vUv.x);
              gl_FragColor = vec4(fogCol, wisp * mask * 0.34);
            }
          `,
        })
      );
      const groundFogPlane = new THREE.Mesh(tg(new THREE.PlaneGeometry(11.5, 7.5)), groundFogMat);
      groundFogPlane.rotation.x = -Math.PI / 2;
      groundFogPlane.position.set(0, 0.03, -1.1);
      scene.add(groundFogPlane);

      const heroSpot = new THREE.SpotLight(0xf8fafc, 28.0, 15, Math.PI / 5.0, 0.68, 1.2);
      heroSpot.position.set(-1.3, 5.5, 4.3);
      heroSpot.target = stageAnchor;
      scene.add(heroSpot);

      const heroKeyFill = new THREE.PointLight(0xe0e7ff, 9.5, 10, 1.35);
      heroKeyFill.position.set(0.8, 2.1, 2.6);
      scene.add(heroKeyFill);

      const heroRimLight = new THREE.PointLight(0xf43f8e, 16.0, 9.5, 1.35);
      heroRimLight.position.set(-1.9, 2.2, -1.6);
      scene.add(heroRimLight);

      const heroFillLight = new THREE.PointLight(0x22d3ee, 16.0, 9.5, 1.35);
      heroFillLight.position.set(1.9, 2.2, -1.6);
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

      // Rising plasma sparks & floating cyber embers
      const emberCount = 110;
      const emberPositions = new Float32Array(emberCount * 3);
      const emberSpeeds = new Float32Array(emberCount);
      for (let i = 0; i < emberCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.85 + Math.random() * 4.6;
        emberPositions[i * 3] = Math.cos(a) * r;
        emberPositions[i * 3 + 1] = 0.1 + Math.random() * 4.4;
        emberPositions[i * 3 + 2] = Math.sin(a) * r - 1.4;
        emberSpeeds[i] = 0.22 + Math.random() * 0.45;
      }
      const emberGeo = tg(new THREE.BufferGeometry());
      const emberPosAttr = new THREE.BufferAttribute(emberPositions, 3);
      emberGeo.setAttribute('position', emberPosAttr);
      const emberMat = tm(
        new THREE.PointsMaterial({
          color: 0xe879f9,
          size: 0.045,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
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

          const neonHex = SKIN_NEON_HEX[skinId] || 0x22d3ee;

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
            friendPedestal.uniforms.uColor.value.setHex(neonHex);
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
            heroPedestal.uniforms.uColor.value.setHex(neonHex);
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
          ++friendLoadToken;
          friendRoot.visible = false;
          if (friendScene) {
            friendRoot.remove(friendScene);
            friendScene = null;
          }
          friendMixer?.stopAllAction();
          friendMixer = null;
          return;
        }
        mountModelIntoSlot(partner.avatarId || 'sentinel', friendRoot, true);
      };
      syncFriendFnRef.current = syncFriendOnStage;

      // 1. Load AAA Neon Stage (`neon-stage.glb`)
      gltfLoader.load(
        '/models/neon-stage.glb',
        (gltf) => {
          if (assetDisposed) return;
          const stageScene = gltf.scene;
          stageScene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh) return;
            const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const rawMat of matsArr) {
              const mat = rawMat as THREE.MeshStandardMaterial;
              if (mat.name === 'Arena_Neon_Ring') {
                mat.color?.setHex(0x000000);
                mat.emissive?.setHex(0xffffff);
                mat.emissiveIntensity = 1.65;
                mat.toneMapped = false;
              } else if (mat.name === 'Arena_Sky_Nebula') {
                mat.color?.setHex(0x000000);
                mat.emissive?.setHex(0x6b21a8);
                mat.emissiveIntensity = 0.24;
                mat.fog = false;
              } else if (mat.name === 'Arena_Obsidian_Pillars') {
                mat.color?.setHex(0x110c20);
                mat.metalness = 0.62;
                mat.roughness = 0.32;
                mat.envMapIntensity = 1.4;
              } else if (mat.name === 'Arena_Wet_Floor') {
                mat.color?.setHex(0x160f29);
                mat.emissive?.setHex(0x000000);
                mat.emissiveIntensity = 0;
                mat.metalness = 0.52;
                mat.roughness = 0.16;
                mat.envMapIntensity = 1.55;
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
                    float swirl = angle + (1.0 - r) * 3.8 - uTime * 1.15;
                    vec2 polar = vec2(cos(swirl), sin(swirl)) * (r * 3.2) + vec2(uTime * 0.18, -uTime * 0.14);
                    float plasma = fbm(polar);

                    float rays = pow(0.5 + 0.5 * sin(angle * 10.0 + plasma * 5.5 - uTime * 2.2), 3.0);
                    float fineRays = pow(0.5 + 0.5 * cos(angle * 22.0 - r * 8.0 + uTime * 1.6), 4.0);

                    float core = exp(-r * 3.6) * 0.42;
                    float eyeDim = mix(0.62, 1.0, smoothstep(0.0, 0.28, r));
                    float midSwirl = smoothstep(0.98, 0.12, r) * (0.28 + 0.72 * plasma);
                    float rimGlow = smoothstep(0.76, 0.99, r) * smoothstep(1.0, 0.92, r) * 1.2;

                    vec3 crimson = vec3(1.05, 0.14, 0.45);
                    vec3 violet = vec3(0.55, 0.18, 0.95);
                    vec3 cyanHot = vec3(0.25, 0.88, 1.15);

                    vec3 col = mix(violet, crimson, clamp(plasma * 1.25, 0.0, 1.0));
                    col += crimson * rays * (1.0 - r * 0.65) * 0.78;
                    col += cyanHot * fineRays * (0.35 + 0.65 * r) * 0.36;
                    col += mix(crimson, vec3(1.05, 0.65, 0.85), 0.22) * core;
                    col *= eyeDim;
                    col += mix(crimson, cyanHot, 0.35) * rimGlow;

                    float alpha = clamp(core * 0.85 + midSwirl * 0.52 + rays * 0.25 * (1.0 - r) + rimGlow * 0.78, 0.0, 0.94);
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
                    vec3 col = mix(vec3(1.1, 0.16, 0.48), vec3(0.32, 0.75, 1.1), 0.5 + 0.5 * cos(a + uTime * 0.6));
                    gl_FragColor = vec4(col, ring * wave * 0.46);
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
            groundFogPlane.position.y = floorY + 0.03;
          }
        },
        undefined,
        () => {}
      );

      syncHeroModel(avatarIdRef.current);
      if (friendRef.current) {
        syncFriendOnStage(friendRef.current);
      }

      let targetYaw = 0.08;
      let currentYaw = 0.08;
      let pointerCamX = 0;
      let pointerCamY = 0;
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
        pointerCamX = nx * 0.52;
        pointerCamY = -ny * 0.16;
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
        baseCamZ = nextFraming.camZ;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        composer?.setSize(w, h);
        bloomPass.resolution.set(w, h);
      };
      window.addEventListener('resize', onResize);

      const clock = new THREE.Clock();
      let lastRenderTime = 0;
      let elapsed = 0;
      const animate = (nowMs: number = 0) => {
        rafId = requestAnimationFrame(animate);
        if (pausedRef.current || (typeof document !== 'undefined' && document.hidden)) return;

        const minInterval = isDragging ? 15 : 28;
        if (nowMs - lastRenderTime < minInterval) return;
        lastRenderTime = nowMs;

        const delta = Math.min(0.05, clock.getDelta());
        elapsed += delta;
        currentYaw += (targetYaw - currentYaw) * 0.1;

        const vu = (stageRoot as any).__vortexUniforms;
        if (vu) vu.uTime.value = elapsed;
        heroPedestal.uniforms.uTime.value = elapsed;
        friendPedestal.uniforms.uTime.value = elapsed;
        fogUniforms.uTime.value = elapsed;

        // Animate rising plasma sparks
        for (let i = 0; i < emberCount; i++) {
          let ny = emberPositions[i * 3 + 1] + emberSpeeds[i] * delta;
          if (ny > 4.6) ny = 0.08;
          emberPositions[i * 3 + 1] = ny;
        }
        emberPosAttr.needsUpdate = true;
        embers.rotation.y = elapsed * 0.09;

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

        // Subtle AAA Cinematic Camera Sway + Breathing layered over pointer parallax
        const swayX = Math.sin(elapsed * 0.52) * 0.085;
        const swayY = Math.cos(elapsed * 0.68) * 0.032;
        const swayZ = Math.sin(elapsed * 0.38) * 0.065;

        const desiredCamX = pointerCamX + swayX;
        const desiredCamY = 1.82 + pointerCamY + swayY;
        const desiredCamZ = baseCamZ + swayZ;

        camera.position.x += (desiredCamX - camera.position.x) * 0.055;
        camera.position.y += (desiredCamY - camera.position.y) * 0.055;
        camera.position.z += (desiredCamZ - camera.position.z) * 0.055;
        camera.lookAt(swayX * 0.25, 1.82 + swayY * 0.2, -2.5);

        if (composer) {
          composer.render();
        } else {
          renderer?.render(scene, camera);
        }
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
        composer?.dispose();
        composerRT.dispose();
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
