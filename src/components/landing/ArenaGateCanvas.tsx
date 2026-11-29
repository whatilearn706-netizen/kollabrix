'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Zap } from 'lucide-react';

interface ArenaGateCanvasProps {
  isEntering: boolean;
  onGateClick: () => void;
}

/**
 * Heavy-door S-curve with realistic static-friction breakaway and cushioned hinge settle.
 */
function heavyDoorEase(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  if (x < 0.22) {
    // Slow heavy unlatch / breakaway overcoming inertia
    const u = x / 0.22;
    return 0.09 * (u * u * u);
  }
  const v = (x - 0.22) / 0.78;
  const smooth = 1 - Math.pow(1 - v, 3.1);
  return 0.09 + 0.91 * smooth;
}

/**
 * Build a soft radial misty depth texture for the far arch horizon inside the stone corridor.
 */
function createMistyHorizonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 138, 12, 128, 138, 124);
    grad.addColorStop(0, 'rgba(226, 232, 240, 0.88)');
    grad.addColorStop(0.38, 'rgba(148, 163, 184, 0.48)');
    grad.addColorStop(0.75, 'rgba(30, 41, 59, 0.25)');
    grad.addColorStop(1, 'rgba(9, 11, 16, 0.95)');
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 1:1 Photorealistic Blender 3D Gothic Royal Gate with Real-Life Vaulted Stone Passageway.
 * Zero rectangular backplates; heavy inertia double-door swing + human walk-through camera.
 */
export function ArenaGateCanvas({ isEntering, onGateClick }: ArenaGateCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isEnteringRef = useRef(isEntering);
  const enterStartRef = useRef<number | null>(null);
  const isHoveredRef = useRef(false);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);

  useEffect(() => {
    isEnteringRef.current = isEntering;
    if (isEntering && enterStartRef.current === null) {
      enterStartRef.current = performance.now();
    } else if (!isEntering) {
      enterStartRef.current = null;
    }
  }, [isEntering]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 565;

    const scene = new THREE.Scene();
    // Atmospheric depth haze affecting ONLY the interior 3.6m stone vaulted hall (front gate sets fog: false)
    scene.fog = new THREE.FogExp2(0x07090d, 0.22);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    const baseCamPos = new THREE.Vector3(0, 2.0, 6.88);
    camera.position.copy(baseCamPos);
    camera.lookAt(0, 2.0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x000000, 0);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Interior vaulted hall lights (cast realistic grazing highlights along stone ribs, slate floor & 11cm door edges)
    const ambient = new THREE.AmbientLight(0xcbd5e1, 0.55);
    scene.add(ambient);

    const hallDeepLight = new THREE.PointLight(0xe2e8f0, 8.5, 9.5, 1.35);
    hallDeepLight.position.set(0, 2.15, -2.6);
    scene.add(hallDeepLight);

    const thresholdRimLight = new THREE.PointLight(0xf8fafc, 3.2, 6.0, 1.5);
    thresholdRimLight.position.set(0, 1.55, -0.55);
    scene.add(thresholdRimLight);

    const horizonTex = createMistyHorizonTexture();

    const gateRoot = new THREE.Group();
    scene.add(gateRoot);

    let leftDoorPivot: THREE.Object3D | null = null;
    let rightDoorPivot: THREE.Object3D | null = null;
    let vaultMesh: THREE.Object3D | null = null;
    let horizonMesh: THREE.Mesh | null = null;
    let horizonMat: THREE.MeshBasicMaterial | null = null;
    const disposableMaterials: THREE.Material[] = [];

    const loader = new GLTFLoader();
    loader.load(
      '/models/kollabrix-arena-gate.glb?v=7',
      (gltf) => {
        const model = gltf.scene;
        model.traverse((obj) => {
          if (obj.name === 'Door_Left_Pivot') leftDoorPivot = obj;
          if (obj.name === 'Door_Right_Pivot') rightDoorPivot = obj;
          if (obj.name === 'Tunnel_Vault_Mesh') vaultMesh = obj;

          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;

            if (mesh.name === 'Portal_Horizon_Arch') {
              const hMat = new THREE.MeshBasicMaterial({
                map: horizonTex,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                fog: false,
                toneMapped: false,
              });
              mesh.material = hMat;
              mesh.renderOrder = 0;
              horizonMesh = mesh;
              horizonMat = hMat;
              disposableMaterials.push(hMat);
              return;
            }

            if (mesh.name === 'Tunnel_Vault_Mesh') {
              mesh.renderOrder = 1;
              mesh.visible = false;
              return;
            }

            const isFrameMesh = mesh.name.includes('Frame');
            mesh.renderOrder = isFrameMesh ? 3 : 2;

            const replaceMat = (m: THREE.Material): THREE.Material => {
              const std = m as THREE.MeshStandardMaterial;
              if (std && std.map) {
                std.map.colorSpace = THREE.SRGBColorSpace;
                std.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
                std.map.needsUpdate = true;
                const isFrame = std.name.includes('Frame');
                const unlit = new THREE.MeshBasicMaterial({
                  map: std.map,
                  transparent: isFrame,
                  depthWrite: true,
                  alphaTest: isFrame ? 0.004 : 0,
                  fog: false,
                  toneMapped: false,
                });
                disposableMaterials.push(unlit);
                return unlit;
              }
              if (std && std.name.includes('ObsidianDoorEdge')) {
                const darkEdge = new THREE.MeshStandardMaterial({
                  color: 0x161920,
                  roughness: 0.42,
                  metalness: 0.65,
                });
                disposableMaterials.push(darkEdge);
                return darkEdge;
              }
              return m;
            };

            if (Array.isArray(mesh.material)) {
              mesh.material = mesh.material.map(replaceMat);
            } else if (mesh.material) {
              mesh.material = replaceMat(mesh.material);
            }
          }
        });

        gateRoot.add(model);
        setModelLoaded(true);
      },
      undefined,
      (err) => {
        console.error('Failed to load Vaulted 3D Royal Gate GLB:', err);
      }
    );

    let rafId = 0;
    const smoothPointer = { x: 0, y: 0 };

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);

      smoothPointer.x += (pointerTargetRef.current.x - smoothPointer.x) * 0.08;
      smoothPointer.y += (pointerTargetRef.current.y - smoothPointer.y) * 0.08;

      if (isEnteringRef.current && enterStartRef.current !== null) {
        const elapsed = Math.min(1.65, (now - enterStartRef.current) / 1000);

        if (vaultMesh) vaultMesh.visible = true;
        if (horizonMesh) horizonMesh.visible = true;

        // Real-life heavy iron-and-oak door swing with subtle natural left/right stagger (45ms)
        const leftEase = heavyDoorEase(elapsed / 1.08);
        const rightEase = heavyDoorEase(Math.max(0, elapsed - 0.045) / 1.08);

        if (leftDoorPivot) leftDoorPivot.rotation.y = leftEase * 1.66; // ~95 deg inward
        if (rightDoorPivot) rightDoorPivot.rotation.y = -rightEase * 1.60; // ~92 deg inward

        if (horizonMat) {
          horizonMat.opacity = Math.min(0.82, leftEase * 1.15);
        }
        hallDeepLight.intensity = 2.8 + leftEase * 6.5;
        thresholdRimLight.intensity = 1.4 + leftEase * 3.2;

        // Natural human walk-through stride starting once doors clear shoulder width (0.38s -> 1.60s)
        const walkRaw = Math.max(0, Math.min(1, (elapsed - 0.36) / 1.22));
        const walkEase = walkRaw * walkRaw * (3 - 2 * walkRaw);
        const strideBob = Math.sin(walkRaw * Math.PI * 2.2) * 0.022 * Math.sin(walkRaw * Math.PI);

        camera.position.set(
          smoothPointer.x * (1 - walkEase) * 0.07,
          THREE.MathUtils.lerp(2.0, 1.76, walkEase) + strideBob,
          THREE.MathUtils.lerp(6.88, -1.35, walkEase)
        );
        camera.lookAt(
          0,
          THREE.MathUtils.lerp(2.0, 1.74, walkEase) + strideBob * 0.4,
          THREE.MathUtils.lerp(0, -4.2, walkEase)
        );

        gateRoot.rotation.y = smoothPointer.x * 0.04 * (1 - walkEase);
        gateRoot.rotation.x = -smoothPointer.y * 0.02 * (1 - walkEase);
      } else {
        // Subtle 1.5-deg unlatch crack on hover (no bright box, just realistic stone crack)
        const targetAngle = isHoveredRef.current ? 0.026 : 0;

        if (leftDoorPivot) {
          leftDoorPivot.rotation.y += (targetAngle - leftDoorPivot.rotation.y) * 0.12;
        }
        if (rightDoorPivot) {
          rightDoorPivot.rotation.y += (-targetAngle - rightDoorPivot.rotation.y) * 0.12;
        }

        const curOpen = leftDoorPivot ? Math.abs(leftDoorPivot.rotation.y) : 0;
        const showInterior = curOpen > 0.002;
        if (vaultMesh) vaultMesh.visible = showInterior;
        if (horizonMesh) horizonMesh.visible = showInterior;
        if (horizonMat) horizonMat.opacity = showInterior ? Math.min(0.45, curOpen * 14) : 0;

        hallDeepLight.intensity = 4.5;
        thresholdRimLight.intensity = 2.0;

        gateRoot.rotation.y = smoothPointer.x * 0.045;
        gateRoot.rotation.x = -smoothPointer.y * 0.022;
        camera.position.copy(baseCamPos);
        camera.lookAt(0, 2.0, 0);
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 565;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      horizonTex.dispose();
      disposableMaterials.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerTargetRef.current = {
      x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
    };
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Click to open the 3D Royal Arena Gate and enter KΛ ARENA"
      onClick={onGateClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onGateClick();
        }
      }}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => {
        isHoveredRef.current = true;
        setIsHovered(true);
      }}
      onPointerLeave={() => {
        isHoveredRef.current = false;
        setIsHovered(false);
        pointerTargetRef.current = { x: 0, y: 0 };
      }}
      className="group relative w-full max-w-[1380px] h-[420px] sm:h-[510px] lg:h-[565px] mx-auto flex items-center justify-center cursor-pointer select-none focus:outline-none"
    >
      <div
        ref={containerRef}
        className={`relative z-10 w-full h-full transition-all duration-300 ${
          isEntering
            ? '[mask-image:radial-gradient(ellipse_68%_80%_at_50%_58%,black_48%,transparent_96%)]'
            : '[mask-image:radial-gradient(ellipse_at_center,black_78%,transparent_100%)]'
        }`}
      />

      <div
        className={`pointer-events-none absolute bottom-[18.5%] left-1/2 -translate-x-1/2 z-30 transition-all duration-300 ${
          isEntering
            ? 'opacity-0 scale-95'
            : isHovered
            ? 'opacity-100 -translate-y-0.5'
            : 'opacity-95 translate-y-0'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0b0c0f]/95 border border-amber-200/25 text-amber-100/95 text-[11px] sm:text-xs font-mono font-medium shadow-[0_4px_20px_rgba(0,0,0,0.85)] backdrop-blur-md whitespace-nowrap">
          <Zap className="w-3 h-3 text-amber-200 fill-amber-200" />
          <span>{modelLoaded ? 'Click to enter KΛ ARENA →' : 'Loading Gate...'}</span>
        </span>
      </div>
    </div>
  );
}
