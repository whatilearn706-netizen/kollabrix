'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { normalizeCharacterFit } from './Arena3DHangarWorld';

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

const IMG_ASPECT = 1376 / 768;
const CAM_Z = 6.5;
const CAM_FOV = 38;

// Textured PBR upright tactical models (never the untextured plastic Y-Bot dummy)
const TACTICAL_GLB_BY_SKIN: Record<string, { url: string; tint: number; rim: number }> = {
  walker: { url: '/models/hero-entry.glb', tint: 0xdbeafe, rim: 0x38bdf8 },
  ronin: { url: '/models/hero-dancer.glb', tint: 0xe2e8f0, rim: 0x94a3b8 },
  sentinel: { url: '/models/hero-entry.glb', tint: 0xfecdd3, rim: 0xf43f5e },
  coder: { url: '/models/hero-entry.glb', tint: 0xd1fae5, rim: 0x34d399 },
  architect: { url: '/models/hero-entry.glb', tint: 0xfef3c7, rim: 0xfbbf24 },
};

/**
 * Applies dark-obsidian War-Room PBR grading so the 3D textured soldier blends
 * naturally with the overhead white fluorescent tube & misty concrete floor of Image 2.
 */
function styleWarRoomSoldier(root: THREE.Object3D, skinId: string) {
  const cfg = TACTICAL_GLB_BY_SKIN[skinId] || TACTICAL_GLB_BY_SKIN.walker;
  const tintColor = new THREE.Color(cfg.tint);
  const rimColor = new THREE.Color(cfg.rim);

  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const clonedMats = mats.map((raw) => {
      const m = (raw as THREE.MeshStandardMaterial).clone();
      if (m.color) {
        m.color.multiplyScalar(0.92).lerp(tintColor, 0.12);
      }
      m.roughness = Math.min(0.58, Math.max(0.28, m.roughness ?? 0.45));
      m.metalness = Math.max(0.42, m.metalness ?? 0.35);
      m.emissive = rimColor.clone().multiplyScalar(0.11);
      m.needsUpdate = true;
      return m;
    });
    mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
  });
}

/**
 * Grounds an animated Mixamo SkinnedMesh by measuring its LIVE posed bone positions
 * (feet/toes to head) after AnimationMixer evaluates frame 0, eliminating baked Hips offsets!
 */
function groundAnimatedSoldierToPad(
  cloned: THREE.Object3D,
  parentSlot: THREE.Group,
  targetHeight = 1.62
) {
  cloned.position.set(0, 0, 0);
  cloned.scale.setScalar(1);
  parentSlot.updateMatrixWorld(true);
  cloned.updateMatrixWorld(true);

  const invParent = parentSlot.matrixWorld.clone().invert();
  const boneLocal = new THREE.Vector3();
  let minY = Infinity;
  let maxY = -Infinity;
  let sumX = 0;
  let sumZ = 0;
  let footCount = 0;
  let boneCount = 0;

  cloned.traverse((n) => {
    if ((n as THREE.Bone).isBone) {
      n.getWorldPosition(boneLocal).applyMatrix4(invParent);
      if (boneLocal.y < minY) minY = boneLocal.y;
      if (boneLocal.y > maxY) maxY = boneLocal.y;
      boneCount++;
      const nm = n.name.toLowerCase();
      if (nm.includes('foot') || nm.includes('toe')) {
        sumX += boneLocal.x;
        sumZ += boneLocal.z;
        footCount++;
      }
    }
  });

  if (boneCount > 2 && maxY > minY + 0.01) {
    // Add ~8% head clearance above the neck/head bone
    const fullSpan = (maxY - minY) * 1.08;
    const s = targetHeight / fullSpan;
    cloned.scale.setScalar(s);
    const cx = footCount > 0 ? sumX / footCount : 0;
    const cz = footCount > 0 ? sumZ / footCount : 0;
    cloned.position.set(-cx * s, -minY * s + 0.02, -cz * s);
  } else {
    normalizeCharacterFit(cloned);
    cloned.scale.multiplyScalar(0.75);
  }
}

/**
 * Creates a soft radial dark-obsidian pad cap + cyan/emerald glow ring that covers
 * the painted '+' on an occupied floor pad and grounds the 3D fighter's boots with a contact shadow.
 */
function createOccupiedPadBase(ringHex: number) {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Dark obsidian center covering the static '+' with soft feathered outer edge
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    g.addColorStop(0, 'rgba(9, 12, 17, 0.98)');
    g.addColorStop(0.58, 'rgba(12, 16, 23, 0.95)');
    g.addColorStop(0.82, 'rgba(14, 20, 28, 0.55)');
    g.addColorStop(1, 'rgba(14, 20, 28, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const cap = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.44),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  cap.position.set(0, 0.01, -0.02);
  group.add(cap);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.41, 64),
    new THREE.MeshBasicMaterial({
      color: ringHex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2 + 0.34;
  ring.scale.set(1.15, 0.46, 1);
  ring.position.set(0, 0.015, 0.02);
  group.add(ring);

  return group;
}

/**
 * 3D Camera-Projected War-Room Diorama:
 * - Preserves 100% of Image 2's dark-obsidian War-Room & Infinity Octahedron Core aesthetic
 * - Displaces the entire architectural room along perspective camera rays using a 3D depth map
 *   so moving/dragging the camera produces genuine multi-plane 3D parallax across walls, chair, desk, door & prism
 * - Grounds a real PBR-textured 3D armored fighter (`hero-entry.glb`) standing directly on the left floor pad
 *   (and a second 3D fighter on the right pad when a challenger joins)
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
  const dragRef = useRef({ yaw: 0, pitch: 0, active: false, lx: 0, ly: 0 });

  const [leftProj, setLeftProj] = useState<ProjectedPad>({ x: 410, y: 660, w: 160, h: 90 });
  const [rightProj, setRightProj] = useState<ProjectedPad>({ x: 870, y: 660, w: 160, h: 90 });

  const mountLeftRef = useRef<((skinId: string) => void) | null>(null);
  const mountRightRef = useRef<((skinId: string | null) => void) | null>(null);

  const youSkinId = youPad.avatarId || 'walker';
  const challengerSkinId = challengerPad ? challengerPad.avatarId || 'sentinel' : null;

  useEffect(() => {
    const el = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;

    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07090d);

    const w0 = el.clientWidth || 1280;
    const h0 = el.clientHeight || 800;
    const camera = new THREE.PerspectiveCamera(CAM_FOV, w0 / Math.max(1, h0), 0.1, 40);
    camera.position.set(0, 0, CAM_Z);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w0, h0, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    // Studio lighting matching Image 2's overhead white fluorescent bar + cool cyan/warm floor pad bounce
    scene.add(new THREE.AmbientLight(0xdbeafe, 1.05));

    const keyTop = new THREE.DirectionalLight(0xffffff, 2.5);
    keyTop.position.set(0, 4.6, 3.2);
    scene.add(keyTop);

    const leftPadBounce = new THREE.PointLight(0x67e8f9, 4.5, 5.5, 1.5);
    leftPadBounce.position.set(-1.35, -1.15, 2.2);
    scene.add(leftPadBounce);

    const rightPadBounce = new THREE.PointLight(0xfbbf24, 3.2, 5.5, 1.5);
    rightPadBounce.position.set(1.35, -1.15, 2.2);
    scene.add(rightPadBounce);

    const backRim = new THREE.DirectionalLight(0x93c5fd, 1.35);
    backRim.position.set(0, 1.8, -3.0);
    scene.add(backRim);

    // 1. Perspective-Correct 3D Camera-Ray Displaced Diorama Mesh of Image 2
    const texLoader = new THREE.TextureLoader();
    const colorTex = texLoader.load('/images/arena-warroom-stage.jpg');
    colorTex.colorSpace = THREE.SRGBColorSpace;
    colorTex.minFilter = THREE.LinearFilter;
    colorTex.magFilter = THREE.LinearFilter;

    const depthTex = texLoader.load('/images/arena-warroom-depth.png');
    depthTex.minFilter = THREE.LinearFilter;
    depthTex.magFilter = THREE.LinearFilter;

    const dioramaUniforms = {
      uMap: { value: colorTex },
      uDepth: { value: depthTex },
      uCamZ: { value: CAM_Z },
      uDepthStrength: { value: 2.65 },
    };

    const dioramaMat = new THREE.ShaderMaterial({
      uniforms: dioramaUniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
        uniform sampler2D uDepth;
        uniform float uCamZ;
        uniform float uDepthStrength;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          float d = texture2D(uDepth, uv).r;
          // d in [0..1]: 0.08 = back wall (far), 0.72 = floor pads / prism (near)
          // Displace strictly along the neutral camera ray from (0, 0, uCamZ) in world space
          // so at rest the image aligns 100% pixel-exact, and shifts with true 3D perspective on camera move!
          vec3 baseWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          vec3 camOrigin = vec3(0.0, 0.0, uCamZ);
          vec3 ray = baseWorld - camOrigin;
          float rayScale = 1.0 + (0.48 - d) * (uDepthStrength / uCamZ);
          vec3 worldPos = camOrigin + ray * rayScale;
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(uMap, vUv);
          gl_FragColor = c;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    const dioramaGeo = new THREE.PlaneGeometry(1, 1, 160, 90);
    const dioramaMesh = new THREE.Mesh(dioramaGeo, dioramaMat);
    dioramaMesh.renderOrder = -10;
    scene.add(dioramaMesh);

    // 2. Subtle 3D Rotating Holographic Orbital Ring locked around Image 2's Center Infinity Core
    const prismAuraGroup = new THREE.Group();
    scene.add(prismAuraGroup);

    const auraRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.007, 12, 96),
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    auraRing1.rotation.set(1.08, 0.32, 0);
    prismAuraGroup.add(auraRing1);

    const auraRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.16, 0.006, 12, 96),
      new THREE.MeshBasicMaterial({
        color: 0xe9d5ff,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    auraRing2.rotation.set(-1.02, -0.38, 0);
    prismAuraGroup.add(auraRing2);

    // 3. Left & Right 3D Floor Pad Anchors (computed dynamically to stay locked to Image 2's exact pad UVs)
    const leftPadGroup = new THREE.Group();
    scene.add(leftPadGroup);
    const leftBaseCover = createOccupiedPadBase(0x67e8f9);
    leftPadGroup.add(leftBaseCover);
    const leftFighterSlot = new THREE.Group();
    leftPadGroup.add(leftFighterSlot);

    const rightPadGroup = new THREE.Group();
    scene.add(rightPadGroup);
    const rightBaseCover = createOccupiedPadBase(0x34d399);
    rightBaseCover.visible = false;
    rightPadGroup.add(rightBaseCover);
    const rightFighterSlot = new THREE.Group();
    rightPadGroup.add(rightFighterSlot);

    // Load & cache PBR Tactical GLB Fighters
    const gltfLoader = new GLTFLoader();
    const modelCache = new Map<string, { scene: THREE.Group; animations: THREE.AnimationClip[] }>();
    let leftFighter: THREE.Object3D | null = null;
    let leftMixer: THREE.AnimationMixer | null = null;
    let leftTok = 0;

    let rightFighter: THREE.Object3D | null = null;
    let rightMixer: THREE.AnimationMixer | null = null;
    let rightTok = 0;

    const loadTacticalModel = (
      skinId: string,
      cb: (entry: { scene: THREE.Group; animations: THREE.AnimationClip[] }) => void
    ) => {
      const cfg = TACTICAL_GLB_BY_SKIN[skinId] || TACTICAL_GLB_BY_SKIN.walker;
      const hit = modelCache.get(cfg.url);
      if (hit) {
        cb(hit);
        return;
      }
      gltfLoader.load(
        cfg.url,
        (gltf) => {
          if (disposed) return;
          const entry = { scene: gltf.scene, animations: gltf.animations || [] };
          modelCache.set(cfg.url, entry);
          cb(entry);
        },
        undefined,
        () => {}
      );
    };

    const mountPadFighter = (skinId: string | null, isRight: boolean) => {
      if (isRight) {
        const tok = ++rightTok;
        if (!skinId) {
          if (rightFighter) rightFighterSlot.remove(rightFighter);
          rightMixer?.stopAllAction();
          rightFighter = null;
          rightMixer = null;
          rightBaseCover.visible = false;
          return;
        }
        rightBaseCover.visible = true;
        loadTacticalModel(skinId, (entry) => {
          if (disposed || tok !== rightTok) return;
          const cloned = cloneSkeleton(entry.scene);
          cloned.rotation.y = -0.28;
          styleWarRoomSoldier(cloned, skinId);
          if (rightFighter) rightFighterSlot.remove(rightFighter);
          rightMixer?.stopAllAction();
          rightFighter = cloned;
          rightFighterSlot.add(cloned);
          if (entry.animations.length > 0) {
            rightMixer = new THREE.AnimationMixer(cloned);
            const act = rightMixer.clipAction(entry.animations[0]);
            act.time = 1.2;
            act.timeScale = 0.75;
            act.play();
            rightMixer.update(0.01);
          }
          groundAnimatedSoldierToPad(cloned, rightFighterSlot, 1.62);
        });
      } else if (skinId) {
        const tok = ++leftTok;
        loadTacticalModel(skinId, (entry) => {
          if (disposed || tok !== leftTok) return;
          const cloned = cloneSkeleton(entry.scene);
          cloned.rotation.y = 0.28;
          styleWarRoomSoldier(cloned, skinId);
          if (leftFighter) leftFighterSlot.remove(leftFighter);
          leftMixer?.stopAllAction();
          leftFighter = cloned;
          leftFighterSlot.add(cloned);
          if (entry.animations.length > 0) {
            leftMixer = new THREE.AnimationMixer(cloned);
            const act = leftMixer.clipAction(entry.animations[0]);
            act.timeScale = 0.78;
            act.play();
            leftMixer.update(0.01);
          }
          groundAnimatedSoldierToPad(cloned, leftFighterSlot, 1.62);
        });
      }
    };

    mountLeftRef.current = (s) => mountPadFighter(s, false);
    mountRightRef.current = (s) => mountPadFighter(s, true);
    mountPadFighter(youSkinId, false);
    mountPadFighter(challengerSkinId, true);

    // 4. Floating 3D War-Room Dust & Pad Sparks in Real 3D Depth
    const sparkCount = 72;
    const sparkPos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 6.8;
      sparkPos[i * 3 + 1] = (Math.random() - 0.5) * 3.8;
      sparkPos[i * 3 + 2] = -0.8 + Math.random() * 2.4;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfef3c7,
      size: 0.032,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    scene.add(new THREE.Points(sparkGeo, sparkMat));

    // Helper: Map Image 2 UV (u in 0..1 left->right, vImg in 0..1 top->bottom) + depth d into exact 3D world space!
    let planeW = 10;
    let planeH = 5.6;

    const uvToWorld = (u: number, vImg: number, d: number) => {
      const uvY = 1.0 - vImg;
      const baseX = (u - 0.5) * planeW;
      const baseY = (uvY - 0.5) * planeH;
      const rayScale = 1.0 + (0.48 - d) * (dioramaUniforms.uDepthStrength.value / CAM_Z);
      return new THREE.Vector3(
        baseX * rayScale,
        baseY * rayScale,
        CAM_Z - CAM_Z * rayScale
      );
    };

    const updateLayout = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      const viewAspect = w / Math.max(1, h);
      camera.aspect = viewAspect;
      camera.updateProjectionMatrix();

      // Fit plane at z=0 with object-fit: cover + 1.08x overscan so 3D camera orbit never reveals edges
      const visH = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(CAM_FOV * 0.5));
      const visW = visH * viewAspect;
      const overscan = 1.22;
      if (viewAspect > IMG_ASPECT) {
        planeW = visW * overscan;
        planeH = planeW / IMG_ASPECT;
      } else {
        planeH = visH * overscan;
        planeW = planeH * IMG_ASPECT;
      }
      dioramaMesh.scale.set(planeW, planeH, 1);

      // Lock 3D Fighter Pads & Center Aura Ring onto Image 2's exact architectural coordinates
      // Left pad center in Image 2: u = 0.3228, vImg = 0.8599 (depth d ≈ 0.68)
      // Right pad center in Image 2: u = 0.6762, vImg = 0.8605 (depth d ≈ 0.68)
      const lpWorld = uvToWorld(0.3228, 0.8599, 0.68);
      const rpWorld = uvToWorld(0.6762, 0.8605, 0.68);
      const coreWorld = uvToWorld(0.50, 0.49, 0.66);

      const unitScale = planeH / 5.1;
      leftPadGroup.position.copy(lpWorld);
      leftPadGroup.scale.setScalar(unitScale);

      rightPadGroup.position.copy(rpWorld);
      rightPadGroup.scale.setScalar(unitScale);

      prismAuraGroup.position.copy(coreWorld);
      prismAuraGroup.scale.setScalar(unitScale);
    };

    updateLayout();
    const ro = new ResizeObserver(updateLayout);
    ro.observe(el);

    const clock = new THREE.Clock();
    const smoothPtr = { x: 0, y: 0 };
    const tmp = new THREE.Vector3();
    let rafId = 0;
    let tick = 0;

    const projectPoint = (worldPos: THREE.Vector3, w: number, h: number) => {
      tmp.copy(worldPos).project(camera);
      return {
        x: (tmp.x * 0.5 + 0.5) * w,
        y: (-tmp.y * 0.5 + 0.5) * h,
      };
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;

      smoothPtr.x += (pointerRef.current.x - smoothPtr.x) * 0.065;
      smoothPtr.y += (pointerRef.current.y - smoothPtr.y) * 0.065;

      // Subtle idle breathing + mouse parallax + drag-to-orbit in real 3D world space
      const idleX = Math.sin(t * 0.55) * 0.06;
      const idleY = Math.cos(t * 0.42) * 0.035;
      camera.position.x = THREE.MathUtils.clamp(
        idleX + smoothPtr.x * 0.42 + dragRef.current.yaw * 0.65,
        -0.56,
        0.56
      );
      camera.position.y = THREE.MathUtils.clamp(
        idleY - smoothPtr.y * 0.24 + dragRef.current.pitch * 0.42,
        -0.32,
        0.32
      );
      camera.position.z = CAM_Z;
      camera.lookAt(0, -0.04, 0);

      // Animate subtle 3D holographic rings around the center Infinity Core
      auraRing1.rotation.z = t * 0.42;
      auraRing2.rotation.z = -t * 0.36;

      leftMixer?.update(dt);
      rightMixer?.update(dt);

      const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        let py = posAttr.getY(i) + 0.0032;
        if (py > 2.0) py = -1.9;
        posAttr.setY(i, py);
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);

      tick++;
      if (tick % 3 === 0) {
        const w = el.clientWidth || 1280;
        const h = el.clientHeight || 800;
        const lp = projectPoint(leftPadGroup.position, w, h);
        const rp = projectPoint(rightPadGroup.position, w, h);
        const pw = Math.max(110, Math.min(200, w * 0.135));
        const ph = pw * 0.52;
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
      if (dragRef.current.active) {
        const dx = e.clientX - dragRef.current.lx;
        const dy = e.clientY - dragRef.current.ly;
        dragRef.current.lx = e.clientX;
        dragRef.current.ly = e.clientY;
        dragRef.current.yaw = THREE.MathUtils.clamp(dragRef.current.yaw - dx * 0.0035, -0.5, 0.5);
        dragRef.current.pitch = THREE.MathUtils.clamp(dragRef.current.pitch + dy * 0.003, -0.35, 0.35);
      }
    };
    const onMouseUp = () => {
      dragRef.current.active = false;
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
      dioramaGeo.dispose();
      dioramaMat.dispose();
      colorTex.dispose();
      depthTex.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    mountLeftRef.current?.(youSkinId);
  }, [youSkinId]);

  useEffect(() => {
    mountRightRef.current?.(challengerSkinId);
  }, [challengerSkinId]);

  return (
    <div
      ref={wrapperRef}
      onMouseDown={(e) => {
        dragRef.current.active = true;
        dragRef.current.lx = e.clientX;
        dragRef.current.ly = e.clientY;
      }}
      className="relative w-full h-full overflow-hidden bg-[#07090d] select-none cursor-grab active:cursor-grabbing"
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Subtle dark edge vignette matching Image 2 */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(5,7,11,0.52)_100%)]" />

      {/* LEFT 3D STANDING FIGHTER CLICKABLE HITBOX + FLOOR PAD LABEL */}
      <button
        type="button"
        onClick={onClickYouPad}
        style={{
          left: `${leftProj.x}px`,
          top: `${leftProj.y - leftProj.h * 1.15}px`,
          width: `${leftProj.w}px`,
          height: `${leftProj.h * 2.6}px`,
        }}
        title="Click 3D Fighter to edit your Arena ID & Loadout"
        className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none flex flex-col items-center justify-end"
      >
        <div className="flex flex-col items-center gap-0.5 translate-y-6">
          <span className="font-heading text-[11px] sm:text-xs md:text-[13px] font-bold uppercase tracking-[0.07em] text-white group-hover:text-cyan-200 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] whitespace-nowrap">
            {youPad.name} (READY)
          </span>
          <span className="px-2 py-0.5 rounded bg-black/78 border border-cyan-300/35 font-mono text-[9.5px] font-bold text-cyan-200 whitespace-nowrap">
            {youPad.uidLabel}
          </span>
        </div>
      </button>

      {/* RIGHT FLOOR PAD HITBOX + '+ INVITE CHALLENGER' / TEAMMATE LABEL */}
      <button
        type="button"
        onClick={onClickChallengerPad}
        style={{
          left: `${rightProj.x}px`,
          top: `${rightProj.y - rightProj.h * 0.9}px`,
          width: `${rightProj.w}px`,
          height: `${rightProj.h * 2.1}px`,
        }}
        title={challengerPad ? `Teammate: ${challengerPad.name}` : 'Invite Friend or Enter Room Code'}
        className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none flex flex-col items-center justify-end"
      >
        <div className="flex flex-col items-center gap-0.5 translate-y-6">
          <span
            className={`font-heading text-[11px] sm:text-xs md:text-[13px] font-bold uppercase tracking-[0.07em] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] whitespace-nowrap transition-colors ${
              challengerPad
                ? 'text-emerald-200 group-hover:text-emerald-100'
                : 'text-zinc-100 group-hover:text-white'
            }`}
          >
            {challengerPad ? `${challengerPad.name} (JOINED)` : '+ INVITE CHALLENGER'}
          </span>
          {challengerPad && (
            <span className="px-2 py-0.5 rounded bg-black/78 border border-emerald-300/35 font-mono text-[9.5px] font-bold text-emerald-200 whitespace-nowrap">
              {challengerPad.uidLabel}
            </span>
          )}
        </div>
      </button>
    </div>
  );
}
