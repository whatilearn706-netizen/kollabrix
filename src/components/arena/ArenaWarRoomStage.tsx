'use client';

import React, { useEffect, useRef, useState } from 'react';

interface StageRect {
  ox: number;
  oy: number;
  rw: number;
  rh: number;
}

interface ArenaWarRoomStageProps {
  playerReadyLabel: string;
  challengerLabel: string;
  hasChallenger: boolean;
  onClickYouPad: () => void;
  onClickChallengerPad: () => void;
}

const IMG_W = 1376;
const IMG_H = 768;

/**
 * Renders the clean dark-obsidian War-Room backdrop + live 60fps orbital/spark canvas,
 * locking interactive floor pad hotspots & labels sub-pixel-accurately across any display aspect ratio.
 */
export function ArenaWarRoomStage({
  playerReadyLabel,
  challengerLabel,
  hasChallenger,
  onClickYouPad,
  onClickChallengerPad,
}: ArenaWarRoomStageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rectRef = useRef<StageRect>({ ox: 0, oy: 0, rw: IMG_W, rh: IMG_H });
  const [stageRect, setStageRect] = useState<StageRect>({ ox: 0, oy: 0, rw: IMG_W, rh: IMG_H });

  useEffect(() => {
    const el = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;

    const updateLayout = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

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

    // Subtle rising dust sparks over central pedestal & both holographic floor pads
    const sparks = Array.from({ length: 42 }, (_, i) => ({
      anchorU: i % 3 === 0 ? 0.499 : i % 3 === 1 ? 0.323 : 0.676,
      spreadU: (Math.random() - 0.5) * 0.085,
      v: 0.72 + Math.random() * 0.15,
      speed: 0.00028 + Math.random() * 0.00038,
      size: 1.0 + Math.random() * 1.6,
      hue: i % 3 === 0 ? '255,248,225' : i % 3 === 1 ? '186,230,253' : '253,224,171',
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = el.clientWidth;
      const h = el.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const { ox, oy, rw, rh } = rectRef.current;
      const t = (now - start) * 0.001;

      // 1. Subtle breathing aura around the floating violet crystal core (u=0.499, v=0.456)
      const coreX = ox + 0.499 * rw;
      const coreY = oy + 0.456 * rh;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.1);
      const coreRadius = rw * (0.055 + pulse * 0.008);
      const coreGrad = ctx.createRadialGradient(coreX, coreY, 2, coreX, coreY, coreRadius);
      coreGrad.addColorStop(0, `rgba(196, 181, 253, ${0.14 + pulse * 0.1})`);
      coreGrad.addColorStop(0.55, `rgba(129, 140, 248, ${0.06 + pulse * 0.04})`);
      coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(coreX, coreY, coreRadius, 0, Math.PI * 2);
      ctx.fill();

      // 2. Two subtle orbiting energy motes gliding along the spectral prism ellipses
      for (let k = 0; k < 2; k++) {
        const angle = t * (k === 0 ? 0.85 : -0.72) + k * Math.PI;
        const tilt = k === 0 ? -0.42 : 0.44;
        const rx = rw * 0.125;
        const ry = rh * 0.065;
        const lx = Math.cos(angle) * rx;
        const ly = Math.sin(angle) * ry;
        const gx = coreX + lx * Math.cos(tilt) - ly * Math.sin(tilt);
        const gy = coreY + lx * Math.sin(tilt) + ly * Math.cos(tilt);
        const gGrad = ctx.createRadialGradient(gx, gy, 0, gx, gy, 10);
        gGrad.addColorStop(0, k === 0 ? 'rgba(165, 243, 252, 0.75)' : 'rgba(253, 224, 71, 0.7)');
        gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.arc(gx, gy, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Rising floor pad & pedestal dust motes
      for (const s of sparks) {
        s.v -= s.speed;
        if (s.v < 0.68) s.v = 0.865;
        const life = 1 - Math.abs((s.v - 0.77) / 0.095);
        const alpha = Math.max(0, Math.min(0.65, life * (0.45 + 0.25 * Math.sin(t * 3 + s.phase))));
        const sx = ox + (s.anchorU + s.spreadU + Math.sin(t + s.phase) * 0.003) * rw;
        const sy = oy + s.v * rh;
        ctx.fillStyle = `rgba(${s.hue}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const leftPadX = stageRect.ox + 0.3228 * stageRect.rw;
  const leftPadY = stageRect.oy + 0.8599 * stageRect.rh;
  const leftLabelY = stageRect.oy + 0.916 * stageRect.rh;

  const rightPadX = stageRect.ox + 0.6762 * stageRect.rw;
  const rightPadY = stageRect.oy + 0.8605 * stageRect.rh;
  const rightLabelY = stageRect.oy + 0.916 * stageRect.rh;

  const padW = Math.max(96, stageRect.rw * 0.125);
  const padH = Math.max(44, stageRect.rh * 0.072);

  return (
    <div ref={wrapperRef} className="relative w-full h-full overflow-hidden bg-[#080a0e]">
      {/* Clean 16:9 High-Res War-Room & 3D Prism Stage */}
      <img
        src="/images/arena-warroom-stage.jpg"
        alt="Kollabrix Arena War-Room Stage"
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
      />

      {/* Subtle edge vignette so HUD cards always pop cleanly on any monitor brightness */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_52%,rgba(4,6,10,0.58)_100%)]"
      />

      {/* Live 60fps Atmospheric Sparks & Core Pulse Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Left Floor Ring Interactive Hotspot + Locked "YOU (READY)" Label */}
      <button
        type="button"
        onClick={onClickYouPad}
        style={{
          left: `${leftPadX}px`,
          top: `${leftPadY}px`,
          width: `${padW}px`,
          height: `${padH}px`,
        }}
        title="Customize Callsign & Identity"
        className="group absolute -translate-x-1/2 -translate-y-1/2 rounded-full cursor-pointer focus:outline-none transition-transform duration-200 hover:scale-105"
      >
        <span className="block w-full h-full rounded-full border border-cyan-200/0 group-hover:border-cyan-200/45 group-hover:shadow-[0_0_24px_rgba(165,243,252,0.35)] transition-all" />
      </button>
      <button
        type="button"
        onClick={onClickYouPad}
        style={{ left: `${leftPadX}px`, top: `${leftLabelY}px` }}
        className="absolute -translate-x-1/2 -translate-y-1/2 font-heading text-xs sm:text-sm md:text-[15px] font-bold uppercase tracking-[0.08em] text-zinc-200 hover:text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] whitespace-nowrap cursor-pointer transition-colors"
      >
        {playerReadyLabel}
      </button>

      {/* Right Floor Ring Interactive Hotspot + Locked "+ INVITE CHALLENGER" Label */}
      <button
        type="button"
        onClick={onClickChallengerPad}
        style={{
          left: `${rightPadX}px`,
          top: `${rightPadY}px`,
          width: `${padW}px`,
          height: `${padH}px`,
        }}
        title="Invite Challenger or Enter Room Code"
        className="group absolute -translate-x-1/2 -translate-y-1/2 rounded-full cursor-pointer focus:outline-none transition-transform duration-200 hover:scale-105"
      >
        <span
          className={`block w-full h-full rounded-full border transition-all ${
            hasChallenger
              ? 'border-emerald-300/50 shadow-[0_0_24px_rgba(52,211,153,0.35)]'
              : 'border-amber-200/0 group-hover:border-amber-200/45 group-hover:shadow-[0_0_24px_rgba(253,224,71,0.3)]'
          }`}
        />
      </button>
      <button
        type="button"
        onClick={onClickChallengerPad}
        style={{ left: `${rightPadX}px`, top: `${rightLabelY}px` }}
        className={`absolute -translate-x-1/2 -translate-y-1/2 font-heading text-xs sm:text-sm md:text-[15px] font-bold uppercase tracking-[0.08em] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] whitespace-nowrap cursor-pointer transition-colors ${
          hasChallenger ? 'text-emerald-300 hover:text-emerald-200' : 'text-zinc-200 hover:text-white'
        }`}
      >
        {challengerLabel}
      </button>
    </div>
  );
}
