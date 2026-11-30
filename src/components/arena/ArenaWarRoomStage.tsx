'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  HERO_MODEL_URLS,
  applyPBRSuitToModel,
  normalizeCharacterFit,
} from './Arena3DHangarWorld';

export interface StagePadOccupant {
  name: string;
  uidLabel: string;
  avatarUrl?: string | null;
  avatarId?: string | null;
}

interface ArenaWarRoomStageProps {
  youPad: StagePadOccupant;
  challengerPad: StagePadOccupant | null;
  onClickYouPad: () => void;
  onClickChallengerPad: () => void;
}

interface ProjectedPad {
  x: number;
  y: number;
  w: number;
  h: number;
}

const FLOOR_Y = -1.42;

/**
 * Pure 3D WebGL War-Room Lobby:
 * - Dark-obsidian architectural room with reflective floor, overhead light bar & 3D Gothic Gate
 * - Rotating 3D obsidian octahedron prism lattice + glowing halo rings on center pedestal
 * - Real animated 3D standing GLB fighter model on the left pad & teammate / '+' pad on the right
 * - Interactive drag-to-orbit + smooth mouse parallax + 3D-projected clickable floor pads & labels
 */
export function ArenaWarRoomStage({
  youPad,
  challengerPad,
  onClickYouPad,
  onClickChallengerPad,
}: ArenaWarRoomStageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const orbitRef = useRef({ yaw: 0, pitch: 0, dragging: false, lastX: 0, lastY: 0 });

  const [leftProj, setLeftProj] = useState<ProjectedPad>({ x: 380, y: 540, w: 150, h: 90 });
  const [rightProj, setRightProj] = useState<ProjectedPad>({ x: 900, y: 540, w: 150, h: 90 });

  const mountLeftSkinRef = useRef<((skinId: string) => void) | null>(null);
  const mountRightSkinRef = useRef<((skinId: string | null) => void) | null>(null);

  const youSkinId = youPad.avatarId || 'walker';
  const challengerSkinId = challengerPad ? challengerPad.avatarId || 'sentinel' : null;

  useEffect(() => {
    const el = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06080c);
    scene.fog = new THREE.FogExp2(0x06080c, 0.068);

    const w0 = el.clientWidth || 1280;
    const h0 = el.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(42, w0 / Math.max(1, h0), 0.1, 60);
    camera.position.set(0, 0.52, 7.35);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w0, h0, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 1. War-Room Lighting (Overhead Linear Key + Left Cyan + Right Amber/Violet Rim)
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.72));

    const overheadSpot = new THREE.SpotLight(0xffffff, 48, 22, Math.PI / 3.4, 0.55, 1.3);
    overheadSpot.position.set(0, 4.4, 1.4);
    overheadSpot.castShadow = true;
    overheadSpot.shadow.mapSize.set(1024, 1024);
    scene.add(overheadSpot);

    const leftRim = new THREE.PointLight(0x38bdf8, 12, 10, 1.4);
    leftRim.position.set(-2.9, 1.2, 2.2);
    scene.add(leftRim);

    const rightRim = new THREE.PointLight(0xf59e0b, 9, 10, 1.4);
    rightRim.position.set(2.9, 1.2, 2.2);
    scene.add(rightRim);

    const backGateLight = new THREE.PointLight(0xe2e8f0, 10, 12, 1.5);
    backGateLight.position.set(0, 1.9, -3.5);
    scene.add(backGateLight);

    // 2. Pure 3D Architectural Obsidian War-Room
    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      metalness: 0.72,
      roughness: 0.34,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 22), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;
    roomGroup.add(floor);

    const grid = new THREE.GridHelper(22, 28, 0x2a3346, 0x121722);
    grid.position.y = FLOOR_Y + 0.004;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.45;
    roomGroup.add(grid);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x090b10,
      metalness: 0.3,
      roughness: 0.88,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), wallMat);
    backWall.position.set(0, 2.8, -5.8);
    roomGroup.add(backWall);

    // Architectural obsidian pillars flanking the room
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x11151f,
      metalness: 0.55,
      roughness: 0.48,
    });
    [-4.6, -2.5, 2.5, 4.6].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.5, 0.65), pillarMat);
      pillar.position.set(px, 2.2, -5.35);
      roomGroup.add(pillar);
    });

    // Overhead white LED light bar (positioned below the top nav pill)
    const lightBar = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.055, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    lightBar.position.set(0, 2.22, -1.7);
    roomGroup.add(lightBar);

    // Gothic Arched Gate at back center (GLB + clean procedural frame fallback)
    const gateAnchor = new THREE.Group();
    gateAnchor.position.set(0, FLOOR_Y, -4.95);
    roomGroup.add(gateAnchor);

    const gltfLoader = new GLTFLoader();
    let disposed = false;

    gltfLoader.load(
      '/models/kollabrix-arena-gate.glb',
      (gltf) => {
        if (disposed) return;
        const gate = gltf.scene;
        const box = new THREE.Box3().setFromObject(gate);
        const size = box.getSize(new THREE.Vector3());
        const scale = 3.95 / Math.max(0.5, size.y);
        gate.scale.setScalar(scale);
        gate.updateMatrixWorld(true);
        const sb = new THREE.Box3().setFromObject(gate);
        const c = sb.getCenter(new THREE.Vector3());
        gate.position.set(-c.x, -sb.min.y, -c.z);
        gate.traverse((n) => {
          const m = n as THREE.Mesh;
          if (m.isMesh && m.material) {
            const mat = (m.material as THREE.MeshStandardMaterial).clone();
            mat.color?.multiplyScalar(0.55);
            mat.metalness = Math.max(0.45, mat.metalness ?? 0.4);
            mat.roughness = Math.min(0.65, mat.roughness ?? 0.55);
            m.material = mat;
          }
        });
        gateAnchor.add(gate);
      },
      undefined,
      () => {}
    );

    // 3. Centerpiece Pedestal + Rotating Obsidian Octahedron Core & Halo Rings
    const centerGroup = new THREE.Group();
    centerGroup.position.set(0, FLOOR_Y, -0.45);
    scene.add(centerGroup);

    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.1, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0x151923, metalness: 0.85, roughness: 0.25 })
    );
    pedBase.position.y = 0.07;
    centerGroup.add(pedBase);

    const pedGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.025, 16, 64),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    pedGlowRing.rotation.x = Math.PI / 2;
    pedGlowRing.position.y = 0.15;
    centerGroup.add(pedGlowRing);

    const prismGroup = new THREE.Group();
    prismGroup.position.y = 1.65;
    centerGroup.add(prismGroup);

    const outerFrame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.72, 0),
      new THREE.MeshStandardMaterial({
        color: 0x1e2430,
        metalness: 0.9,
        roughness: 0.2,
        wireframe: true,
      })
    );
    prismGroup.add(outerFrame);

    const innerPrism = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.54, 0),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.45,
        metalness: 0.88,
        roughness: 0.18,
      })
    );
    prismGroup.add(innerPrism);

    const topHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.045, 18, 56),
      new THREE.MeshStandardMaterial({
        color: 0x181c24,
        emissive: 0x60a5fa,
        emissiveIntensity: 0.35,
        metalness: 0.9,
        roughness: 0.2,
      })
    );
    topHalo.rotation.x = Math.PI / 2;
    topHalo.position.y = 0.86;
    prismGroup.add(topHalo);

    const bottomHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.04, 18, 56),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    bottomHalo.rotation.x = Math.PI / 2;
    bottomHalo.position.y = -0.82;
    prismGroup.add(bottomHalo);

    // 4. Left & Right Holographic Floor Pads + Real Standing 3D GLB Fighters
    const createPadRig = (xPos: number, accentHex: number) => {
      const rig = new THREE.Group();
      rig.position.set(xPos, FLOOR_Y, 0.95);
      scene.add(rig);

      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.88, 0.96, 0.06, 48),
        new THREE.MeshStandardMaterial({ color: 0x11151e, metalness: 0.82, roughness: 0.28 })
      );
      disc.position.y = 0.03;
      disc.receiveShadow = true;
      rig.add(disc);

      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.9, 0.022, 16, 64),
        new THREE.MeshBasicMaterial({ color: accentHex })
      );
      outerRing.rotation.x = Math.PI / 2;
      outerRing.position.y = 0.068;
      rig.add(outerRing);

      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.012, 12, 48),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
      );
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 0.068;
      rig.add(innerRing);

      const slotAnchor = new THREE.Group();
      slotAnchor.position.y = 0.06;
      rig.add(slotAnchor);

      return { rig, slotAnchor, outerRing };
    };

    const leftPad = createPadRig(-1.45, 0x38bdf8);
    const rightPad = createPadRig(1.45, 0xf59e0b);

    // '+' 3D Hologram emblem on Right Pad when no challenger is staged yet
    const plusGroup = new THREE.Group();
    plusGroup.position.y = 0.62;
    const plusMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.82 });
    const plusH = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.06), plusMat);
    const plusV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.06), plusMat);
    plusGroup.add(plusH, plusV);
    rightPad.slotAnchor.add(plusGroup);

    // GLB Model Loader & Cache for Standing 3D Fighters
    const modelCache = new Map<string, { scene: THREE.Group; animations: THREE.AnimationClip[] }>();
    let leftModel: THREE.Object3D | null = null;
    let leftMixer: THREE.AnimationMixer | null = null;
    let leftToken = 0;

    let rightModel: THREE.Object3D | null = null;
    let rightMixer: THREE.AnimationMixer | null = null;
    let rightToken = 0;

    const loadFighter = (
      skinId: string,
      cb: (entry: { scene: THREE.Group; animations: THREE.AnimationClip[] }) => void
    ) => {
      const url = HERO_MODEL_URLS[skinId] || HERO_MODEL_URLS.walker;
      const cached = modelCache.get(url);
      if (cached) {
        cb(cached);
        return;
      }
      gltfLoader.load(
        url,
        (gltf) => {
          if (disposed) return;
          const entry = { scene: gltf.scene, animations: gltf.animations || [] };
          modelCache.set(url, entry);
          cb(entry);
        },
        undefined,
        () => {}
      );
    };

    const mountFighter = (skinId: string | null, isRight: boolean) => {
      if (isRight) {
        const tok = ++rightToken;
        if (!skinId) {
          if (rightModel) rightPad.slotAnchor.remove(rightModel);
          rightMixer?.stopAllAction();
          rightModel = null;
          rightMixer = null;
          plusGroup.visible = true;
          return;
        }
        plusGroup.visible = false;
        loadFighter(skinId, (entry) => {
          if (disposed || tok !== rightToken) return;
          const cloned = cloneSkeleton(entry.scene);
          normalizeCharacterFit(cloned);
          cloned.scale.multiplyScalar(0.96);
          cloned.rotation.y = -0.34;
          applyPBRSuitToModel(cloned, skinId);
          cloned.traverse((n) => {
            if ((n as THREE.Mesh).isMesh) (n as THREE.Mesh).castShadow = true;
          });
          if (rightModel) rightPad.slotAnchor.remove(rightModel);
          rightMixer?.stopAllAction();
          rightModel = cloned;
          rightPad.slotAnchor.add(cloned);
          if (entry.animations.length > 0) {
            rightMixer = new THREE.AnimationMixer(cloned);
            const act = rightMixer.clipAction(entry.animations[0]);
            act.time = 0.4;
            act.play();
          }
        });
      } else if (skinId) {
        const tok = ++leftToken;
        loadFighter(skinId, (entry) => {
          if (disposed || tok !== leftToken) return;
          const cloned = cloneSkeleton(entry.scene);
          normalizeCharacterFit(cloned);
          cloned.scale.multiplyScalar(0.96);
          cloned.rotation.y = 0.34;
          applyPBRSuitToModel(cloned, skinId);
          cloned.traverse((n) => {
            if ((n as THREE.Mesh).isMesh) (n as THREE.Mesh).castShadow = true;
          });
          if (leftModel) leftPad.slotAnchor.remove(leftModel);
          leftMixer?.stopAllAction();
          leftModel = cloned;
          leftPad.slotAnchor.add(cloned);
          if (entry.animations.length > 0) {
            leftMixer = new THREE.AnimationMixer(cloned);
            leftMixer.clipAction(entry.animations[0]).play();
          }
        });
      }
    };

    mountLeftSkinRef.current = (s) => mountFighter(s, false);
    mountRightSkinRef.current = (s) => mountFighter(s, true);

    mountFighter(youSkinId, false);
    mountFighter(challengerSkinId, true);

    // 5. Subtle 3D Ambient Particles
    const sparkCount = 60;
    const sparkPositions = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPositions[i * 3] = (Math.random() - 0.5) * 8;
      sparkPositions[i * 3 + 1] = FLOOR_Y + Math.random() * 4.2;
      sparkPositions[i * 3 + 2] = (Math.random() - 0.5) * 5;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.036,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    scene.add(new THREE.Points(sparkGeo, sparkMat));

    const updateSize = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      const aspect = w / Math.max(1, h);
      camera.aspect = aspect;
      camera.fov = aspect < 1.15 ? 50 : 42;
      camera.updateProjectionMatrix();
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);

    const clock = new THREE.Clock();
    const smoothPtr = { x: 0, y: 0 };
    const tmpVec = new THREE.Vector3();
    let rafId = 0;
    let frameTick = 0;

    const projectToScreen = (worldPos: THREE.Vector3, w: number, h: number) => {
      tmpVec.copy(worldPos).project(camera);
      return {
        x: (tmpVec.x * 0.5 + 0.5) * w,
        y: (-tmpVec.y * 0.5 + 0.5) * h,
      };
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;

      smoothPtr.x += (pointerRef.current.x - smoothPtr.x) * 0.06;
      smoothPtr.y += (pointerRef.current.y - smoothPtr.y) * 0.06;

      const camYaw = orbitRef.current.yaw + smoothPtr.x * 0.08;
      const camPitch = orbitRef.current.pitch - smoothPtr.y * 0.04;
      const dist = (el.clientWidth || 1280) < 900 ? 8.3 : 7.35;

      camera.position.x = Math.sin(camYaw) * dist;
      camera.position.z = Math.cos(camYaw) * dist;
      camera.position.y = 0.56 + camPitch * 2.1;
      camera.lookAt(0, -0.25, -0.35);

      // Animate core prism & rings
      prismGroup.rotation.y = t * 0.35;
      prismGroup.position.y = 1.65 + Math.sin(t * 1.4) * 0.07;
      topHalo.rotation.z = t * 0.6;
      bottomHalo.rotation.z = -t * 0.5;

      // Animate idle floating '+' hologram
      if (plusGroup.visible) {
        plusGroup.rotation.y = t * 0.85;
        plusGroup.position.y = 0.62 + Math.sin(t * 2.1) * 0.06;
      }

      leftMixer?.update(dt);
      rightMixer?.update(dt);

      const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        let py = posAttr.getY(i) + 0.003;
        if (py > FLOOR_Y + 4.2) py = FLOOR_Y;
        posAttr.setY(i, py);
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);

      // Update projected HTML pad buttons cleanly every 3 frames
      frameTick++;
      if (frameTick % 3 === 0) {
        const w = el.clientWidth || 1280;
        const h = el.clientHeight || 720;
        const lp = projectToScreen(new THREE.Vector3(-1.45, FLOOR_Y + 0.04, 0.95), w, h);
        const rp = projectToScreen(new THREE.Vector3(1.45, FLOOR_Y + 0.04, 0.95), w, h);
        const pw = Math.max(108, Math.min(200, w * 0.145));
        const ph = pw * 0.55;
        setLeftProj({ x: lp.x, y: lp.y, w: pw, h: ph });
        setRightProj({ x: rp.x, y: rp.y, w: pw, h: ph });
      }
    };

    rafId = requestAnimationFrame(animate);

    const onMouseMove = (e: MouseEvent) => {
      pointerRef.current = {
        x: (e.clientX / (window.innerWidth || 1) - 0.5) * 2,
        y: (e.clientY / (window.innerHeight || 1) - 0.5) * 2,
      };
      if (orbitRef.current.dragging) {
        const dx = e.clientX - orbitRef.current.lastX;
        const dy = e.clientY - orbitRef.current.lastY;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
        orbitRef.current.yaw = THREE.MathUtils.clamp(orbitRef.current.yaw - dx * 0.004, -0.45, 0.45);
        orbitRef.current.pitch = THREE.MathUtils.clamp(orbitRef.current.pitch + dy * 0.003, -0.18, 0.28);
      }
    };
    const onMouseUp = () => {
      orbitRef.current.dragging = false;
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      leftMixer?.stopAllAction();
      rightMixer?.stopAllAction();
      sparkGeo.dispose();
      sparkMat.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    mountLeftSkinRef.current?.(youSkinId);
  }, [youSkinId]);

  useEffect(() => {
    mountRightSkinRef.current?.(challengerSkinId);
  }, [challengerSkinId]);

  return (
    <div
      ref={wrapperRef}
      onMouseDown={(e) => {
        orbitRef.current.dragging = true;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
      }}
      className="relative w-full h-full overflow-hidden bg-[#06080c] select-none cursor-grab active:cursor-grabbing"
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Subtle radial vignette for crisp HUD contrast */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(4,6,10,0.68)_100%)]" />

      {/* LEFT 3D STANDING FIGHTER CLICKABLE PAD + LABEL */}
      <button
        type="button"
        onClick={onClickYouPad}
        style={{
          left: `${leftProj.x}px`,
          top: `${leftProj.y - leftProj.h * 0.9}px`,
          width: `${leftProj.w}px`,
          height: `${leftProj.h * 1.95}px`,
        }}
        title="Click 3D Fighter to edit your Arena ID & Model"
        className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none flex flex-col items-center justify-end pb-1"
      >
        <div className="flex flex-col items-center gap-0.5 translate-y-6">
          <span className="font-heading text-[11px] sm:text-xs md:text-[13px] font-bold uppercase tracking-[0.07em] text-white group-hover:text-cyan-200 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] whitespace-nowrap">
            {youPad.name} (READY)
          </span>
          <span className="px-2 py-0.5 rounded bg-black/80 border border-cyan-300/40 font-mono text-[9.5px] font-bold text-cyan-200 whitespace-nowrap">
            {youPad.uidLabel}
          </span>
        </div>
      </button>

      {/* RIGHT 3D PAD + '+ INVITE CHALLENGER' / JOINED TEAMMATE LABEL */}
      <button
        type="button"
        onClick={onClickChallengerPad}
        style={{
          left: `${rightProj.x}px`,
          top: `${rightProj.y - rightProj.h * 0.75}px`,
          width: `${rightProj.w}px`,
          height: `${rightProj.h * 1.8}px`,
        }}
        title={challengerPad ? `Teammate: ${challengerPad.name}` : 'Invite Friend or Enter Room Code'}
        className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none flex flex-col items-center justify-end pb-1"
      >
        <div className="flex flex-col items-center gap-0.5 translate-y-6">
          <span
            className={`font-heading text-[11px] sm:text-xs md:text-[13px] font-bold uppercase tracking-[0.07em] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] whitespace-nowrap transition-colors ${
              challengerPad
                ? 'text-emerald-200 group-hover:text-emerald-100'
                : 'text-zinc-200 group-hover:text-white'
            }`}
          >
            {challengerPad ? `${challengerPad.name} (JOINED)` : '+ INVITE CHALLENGER'}
          </span>
          {challengerPad && (
            <span className="px-2 py-0.5 rounded bg-black/80 border border-emerald-300/40 font-mono text-[9.5px] font-bold text-emerald-200 whitespace-nowrap">
              {challengerPad.uidLabel}
            </span>
          )}
        </div>
      </button>
    </div>
  );
}
