'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface StageRect {
  ox: number;
  oy: number;
  rw: number;
  rh: number;
}

export interface StagePadOccupant {
  name: string;
  uidLabel: string;
  avatarUrl?: string | null;
}

interface ArenaWarRoomStageProps {
  youPad: StagePadOccupant;
  challengerPad: StagePadOccupant | null;
  onClickYouPad: () => void;
  onClickChallengerPad: () => void;
}

const IMG_W = 1376;
const IMG_H = 768;

/**
 * Interactive 3D War-Room Stage combining the dark-obsidian architectural room with:
 * 1) Real 3D Three.js rotating dark-metallic prism lattice, glowing halo rings & orbiting 3D crystals,
 * 2) Smooth 3D mouse-parallax perspective across the room,
 * 3) Left & Right holographic floor pads showing the logged-in user's own ID/avatar & staged teammate.
 */
export function ArenaWarRoomStage({
  youPad,
  challengerPad,
  onClickYouPad,
  onClickChallengerPad,
}: ArenaWarRoomStageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rectRef = useRef<StageRect>({ ox: 0, oy: 0, rw: IMG_W, rh: IMG_H });
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stageRect, setStageRect] = useState<StageRect>({ ox: 0, oy: 0, rw: IMG_W, rh: IMG_H });
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  useEffect(() => {
    const el = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      (el.clientWidth || 1280) / (el.clientHeight || 720),
      0.1,
      50
    );
    camera.position.set(0, 0.15, 7.6);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    // 3D studio lighting for the floating central prism & gems
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.9);
    scene.add(ambient);
    const overheadLight = new THREE.PointLight(0xffffff, 24, 15, 1.3);
    overheadLight.position.set(0, 3.6, 2.4);
    scene.add(overheadLight);
    const rimCyan = new THREE.PointLight(0x38bdf8, 10, 12, 1.5);
    rimCyan.position.set(-2.8, 0.6, 2.5);
    scene.add(rimCyan);
    const rimViolet = new THREE.PointLight(0xa855f7, 10, 12, 1.5);
    rimViolet.position.set(2.8, -0.4, 2.5);
    scene.add(rimViolet);

    // Ambient 3D floating studio dust/sparks aligned in real 3D space (orbiting diamond meshes removed per user request)
    const sparkCount = 64;
    const sparkPositions = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPositions[i * 3] = (Math.random() - 0.5) * 6.5;
      sparkPositions[i * 3 + 1] = -2.2 + Math.random() * 4.4;
      sparkPositions[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.04,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparkPoints);

    const updateLayout = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      const scale = Math.max(w / IMG_W, h / IMG_H);
      const rw = IMG_W * scale;
      const rh = IMG_H * scale;
      const ox = (w - rw) * 0.5;
      const oy = (h - rh) * 0.5;
      const next = { ox, oy, rw, rh };
      rectRef.current = next;
      setStageRect(next);
    };

    updateLayout();
    const ro = new ResizeObserver(updateLayout);
    ro.observe(el);

    let rafId = 0;
    const smoothPtr = { x: 0, y: 0 };

    const animate = () => {
      rafId = requestAnimationFrame(animate);

      smoothPtr.x += (pointerRef.current.x - smoothPtr.x) * 0.08;
      smoothPtr.y += (pointerRef.current.y - smoothPtr.y) * 0.08;

      // True 3D camera shift with mouse parallax
      camera.position.x = smoothPtr.x * 0.38;
      camera.position.y = 0.15 - smoothPtr.y * 0.22;
      camera.lookAt(0, 0.08, 0);

      const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        let py = posAttr.getY(i) + 0.004;
        if (py > 2.2) py = -2.2;
        posAttr.setY(i, py);
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    const onWindowMove = (e: MouseEvent) => {
      const nx = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
      const ny = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
      pointerRef.current = { x: nx, y: ny };
      setTilt({ rx: -ny * 1.8, ry: nx * 2.4 });
    };
    window.addEventListener('mousemove', onWindowMove, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('mousemove', onWindowMove);
      sparkGeo.dispose();
      sparkMat.dispose();
      renderer.dispose();
    };
  }, []);

  const leftPadX = stageRect.ox + 0.3228 * stageRect.rw;
  const leftPadY = stageRect.oy + 0.8599 * stageRect.rh;
  const leftLabelY = stageRect.oy + 0.918 * stageRect.rh;

  const rightPadX = stageRect.ox + 0.6762 * stageRect.rw;
  const rightPadY = stageRect.oy + 0.8605 * stageRect.rh;
  const rightLabelY = stageRect.oy + 0.918 * stageRect.rh;

  const padW = Math.max(96, stageRect.rw * 0.125);
  const padH = Math.max(44, stageRect.rh * 0.072);

  return (
    <div ref={wrapperRef} className="relative w-full h-full overflow-hidden bg-[#07090d]">
      {/* 3D Perspective-Tilted War-Room Architecture */}
      <div
        style={{
          transform: `perspective(1400px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.035)`,
          transition: 'transform 160ms ease-out',
        }}
        className="absolute inset-0 will-change-transform pointer-events-none"
      >
        <img
          src="/images/arena-warroom-stage.jpg"
          alt="Kollabrix 3D Arena War-Room"
          draggable={false}
          className="w-full h-full object-cover object-center select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(4,6,10,0.62)_100%)]"
        />
      </div>

      {/* Real 3D Three.js Interactive Prism Core & Orbiting Crystals */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-10"
      />

      {/* LEFT FLOOR PAD: Logged-in User's Own Avatar Hologram + Own Unique ID */}
      <button
        type="button"
        onClick={onClickYouPad}
        style={{
          left: `${leftPadX}px`,
          top: `${leftPadY}px`,
          width: `${padW}px`,
          height: `${padH}px`,
        }}
        title="Click to edit your Arena ID & Avatar"
        className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full cursor-pointer focus:outline-none transition-transform duration-200 hover:scale-105"
      >
        {/* User Hologram Avatar hovering cleanly over left holographic floor ring */}
        <div className="pointer-events-none absolute left-1/2 bottom-[42%] -translate-x-1/2 flex flex-col items-center">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-cyan-300/75 shadow-[0_0_24px_rgba(34,211,238,0.45)] bg-[#0b1018]">
            {youPad.avatarUrl ? (
              <img
                src={youPad.avatarUrl}
                alt={youPad.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="w-full h-full flex items-center justify-center font-mono text-base font-black text-cyan-200 uppercase">
                {youPad.name.slice(0, 2)}
              </span>
            )}
          </div>
          <span className="w-10 h-1.5 mt-1 rounded-full bg-cyan-300/50 blur-[3px]" />
        </div>
        <span className="block w-full h-full rounded-full border border-cyan-300/45 shadow-[0_0_20px_rgba(34,211,238,0.28)] group-hover:border-cyan-200/80 transition-all" />
      </button>

      <button
        type="button"
        onClick={onClickYouPad}
        style={{ left: `${leftPadX}px`, top: `${leftLabelY}px` }}
        className="absolute z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 cursor-pointer group"
      >
        <span className="font-heading text-[11px] sm:text-xs md:text-[13px] font-bold uppercase tracking-[0.07em] text-white group-hover:text-cyan-200 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] whitespace-nowrap">
          {youPad.name} (READY)
        </span>
        <span className="px-2 py-0.5 rounded bg-black/75 border border-cyan-300/35 font-mono text-[9.5px] font-bold text-cyan-200 whitespace-nowrap">
          {youPad.uidLabel}
        </span>
      </button>

      {/* RIGHT FLOOR PAD: + INVITE CHALLENGER or Joined Teammate Hologram & ID */}
      <button
        type="button"
        onClick={onClickChallengerPad}
        style={{
          left: `${rightPadX}px`,
          top: `${rightPadY}px`,
          width: `${padW}px`,
          height: `${padH}px`,
        }}
        title={challengerPad ? `Teammate: ${challengerPad.name}` : 'Invite Friend or Enter Room Code'}
        className="group absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full cursor-pointer focus:outline-none transition-transform duration-200 hover:scale-105"
      >
        {challengerPad && (
          <div className="pointer-events-none absolute left-1/2 bottom-[42%] -translate-x-1/2 flex flex-col items-center">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-emerald-300/80 shadow-[0_0_24px_rgba(52,211,153,0.45)] bg-[#0b1018]">
              {challengerPad.avatarUrl ? (
                <img
                  src={challengerPad.avatarUrl}
                  alt={challengerPad.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="w-full h-full flex items-center justify-center font-mono text-base font-black text-emerald-200 uppercase">
                  {challengerPad.name.slice(0, 2)}
                </span>
              )}
            </div>
            <span className="w-10 h-1.5 mt-1 rounded-full bg-emerald-300/50 blur-[3px]" />
          </div>
        )}
        <span
          className={`block w-full h-full rounded-full border transition-all ${
            challengerPad
              ? 'border-emerald-300/55 shadow-[0_0_24px_rgba(52,211,153,0.38)]'
              : 'border-amber-200/0 group-hover:border-amber-200/45 group-hover:shadow-[0_0_24px_rgba(253,224,71,0.3)]'
          }`}
        />
      </button>

      <button
        type="button"
        onClick={onClickChallengerPad}
        style={{ left: `${rightPadX}px`, top: `${rightLabelY}px` }}
        className="absolute z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 cursor-pointer group"
      >
        {challengerPad ? (
          <>
            <span className="font-heading text-[11px] sm:text-xs md:text-[13px] font-bold uppercase tracking-[0.07em] text-emerald-300 group-hover:text-emerald-200 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] whitespace-nowrap">
              {challengerPad.name} (JOINED)
            </span>
            <span className="px-2 py-0.5 rounded bg-black/75 border border-emerald-400/35 font-mono text-[9.5px] font-bold text-emerald-200 whitespace-nowrap">
              {challengerPad.uidLabel}
            </span>
          </>
        ) : (
          <span className="font-heading text-xs sm:text-sm md:text-[15px] font-bold uppercase tracking-[0.08em] text-zinc-200 group-hover:text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] whitespace-nowrap">
            + INVITE CHALLENGER
          </span>
        )}
      </button>
    </div>
  );
}
