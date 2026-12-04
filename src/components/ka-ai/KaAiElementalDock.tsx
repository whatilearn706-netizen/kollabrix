'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Camera, FileEdit, Heart, MessageCircle } from 'lucide-react';
import type { EverydayMode } from '@/app/api/kai-ai/chat/route';
import {
  createInitialEngineState,
  seedAmbientHabitat,
  stepAndDrawEngine,
  triggerElementImpulse,
  type EngineState,
} from '@/components/ka-ai/elementalPhysicsEngine';

export interface ElementalDockOption {
  id: EverydayMode;
  shortLabel: string;
  desc: string;
}

interface KaAiElementalDockProps {
  mode: EverydayMode;
  options: ElementalDockOption[];
  isLight: boolean;
  onSelectMode: (m: EverydayMode) => void;
}

const ELEMENT_ACCENT_DOT: Record<EverydayMode, string> = {
  ask: 'bg-stone-400 shadow-[0_0_8px_rgba(168,162,158,0.85)]',
  dost: 'bg-rose-400 shadow-[0_0_9px_rgba(251,113,133,0.95)]',
  study: 'bg-amber-500 shadow-[0_0_9px_rgba(245,158,11,0.95)]',
  photo: 'bg-sky-400 shadow-[0_0_9px_rgba(56,189,248,0.95)]',
  write: 'bg-zinc-200 shadow-[0_0_8px_rgba(244,244,245,0.9)]',
};

const CANVAS_PAD = 8;

/**
 * Desktop-only Obsidian Precision Dock with high-DPI 2D Canvas Earth/Fire/Water/Sky physics.
 */
export function KaAiElementalDock({
  mode,
  options,
  isLight,
  onSelectMode,
}: KaAiElementalDockProps) {
  const dockRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const btnRefs = useRef<Partial<Record<EverydayMode, HTMLButtonElement | null>>>({});
  const engineRef = useRef<EngineState>(createInitialEngineState(mode, isLight, CANVAS_PAD));
  const prevModeRef = useRef<EverydayMode>(mode);
  const reducedMotionRef = useRef(false);

  const [burstMode, setBurstMode] = useState<EverydayMode | null>(null);
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncGeometry = () => {
    const dock = dockRef.current;
    const canvas = canvasRef.current;
    if (!dock || !canvas) return;
    const dw = dock.offsetWidth;
    const dh = dock.offsetHeight;
    if (dw <= 0 || dh <= 0) return;

    const dpr = typeof window !== 'undefined' ? Math.min(2.5, window.devicePixelRatio || 1) : 1;
    const cw = dw + CANVAS_PAD * 2;
    const ch = dh + CANVAS_PAD * 2;

    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }

    const state = engineRef.current;
    state.dockW = dw;
    state.dockH = dh;
    (['ask', 'dost', 'study', 'photo', 'write'] as EverydayMode[]).forEach((id) => {
      const btn = btnRefs.current[id];
      if (!btn) return;
      state.pills[id] = {
        id,
        x: btn.offsetLeft + CANVAS_PAD,
        y: btn.offsetTop + CANVAS_PAD,
        w: btn.offsetWidth,
        h: btn.offsetHeight,
      };
    });
  };

  useEffect(() => {
    engineRef.current.isLight = isLight;
  }, [isLight]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = Boolean(mq?.matches);

    syncGeometry();
    seedAmbientHabitat(engineRef.current, mode);

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => syncGeometry()) : null;
    if (ro && dockRef.current) ro.observe(dockRef.current);

    let rafId = 0;
    const renderLoop = (now: number) => {
      if (!document.hidden && !reducedMotionRef.current) {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
          const dpr = Math.min(2.5, window.devicePixelRatio || 1);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          stepAndDrawEngine(ctx, engineRef.current, now);
        }
      }
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    };
  }, []);

  const triggerTextMorph = (target: EverydayMode) => {
    syncGeometry();
    if (!reducedMotionRef.current) {
      triggerElementImpulse(engineRef.current, target);
      setBurstMode(target);
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
      burstTimerRef.current = setTimeout(() => setBurstMode(null), 260);
    } else {
      engineRef.current.activeMode = target;
    }
  };

  useEffect(() => {
    if (prevModeRef.current !== mode) {
      prevModeRef.current = mode;
      triggerTextMorph(mode);
    }
  }, [mode]);

  return (
    <nav
      ref={dockRef}
      aria-label="Tellver modes dock"
      onMouseMove={(e) => {
        const dock = dockRef.current;
        if (!dock) return;
        const rect = dock.getBoundingClientRect();
        engineRef.current.mouseX = e.clientX - rect.left + CANVAS_PAD;
        engineRef.current.mouseY = e.clientY - rect.top + CANVAS_PAD;
      }}
      onMouseLeave={() => {
        engineRef.current.hoveredMode = null;
        engineRef.current.mouseX = -999;
        engineRef.current.mouseY = -999;
      }}
      className={`hidden md:inline-flex md:absolute md:left-1/2 md:-translate-x-1/2 items-center gap-0.5 p-1 rounded-full border backdrop-blur-xl transition-colors ${
        isLight
          ? 'bg-white/95 border-zinc-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]'
          : 'bg-[#161619]/95 border-white/[0.08] shadow-[0_8px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.06)]'
      }`}
    >
      {/* Physics Simulation Canvas Layer (clips habitats inside active pill + allows micro spill) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[8px] w-[calc(100%+16px)] h-[calc(100%+16px)] z-20"
      />

      {options.map((m) => {
        const active = mode === m.id;
        const bursting = burstMode === m.id;
        const Icon =
          m.id === 'dost'
            ? Heart
            : m.id === 'study'
              ? BookOpen
              : m.id === 'photo'
                ? Camera
                : m.id === 'write'
                  ? FileEdit
                  : MessageCircle;

        const burstTransform = !bursting
          ? ''
          : m.id === 'ask'
            ? 'translate-y-[2px] scale-95 opacity-30 blur-[0.4px]'
            : m.id === 'study'
              ? '-translate-y-[2px] scale-105 opacity-35 brightness-125'
              : m.id === 'photo'
                ? 'translate-y-[2px] scale-95 opacity-30'
                : '-translate-x-2 -skew-x-12 opacity-25';

        return (
          <button
            key={m.id}
            ref={(el) => {
              btnRefs.current[m.id] = el;
            }}
            type="button"
            title={m.desc}
            onMouseEnter={() => {
              engineRef.current.hoveredMode = m.id;
            }}
            onClick={() => {
              if (m.id === mode) {
                triggerTextMorph(m.id);
              } else {
                prevModeRef.current = m.id;
                triggerTextMorph(m.id);
                onSelectMode(m.id);
              }
            }}
            className={`relative z-10 px-3.5 py-1.5 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap overflow-hidden ${
              active
                ? isLight
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'bg-[#26262B] text-white border border-white/[0.10] shadow-[0_2px_8px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]'
                : isLight
                  ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80 border border-transparent'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <span
              className={`relative z-30 inline-flex items-center gap-1.5 transition-all duration-300 ${burstTransform}`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 transition-opacity ${active ? 'opacity-100' : 'opacity-65'}`} />
              <span>{m.shortLabel}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${ELEMENT_ACCENT_DOT[m.id]}`}
                />
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
