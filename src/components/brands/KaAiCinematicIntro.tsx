'use client';

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';

interface KaAiCinematicIntroProps {
  onComplete: () => void;
}

/**
 * Choreographed Cinematic Opener (Tellver -> T ll -> T l -> T 1 -> T1 -> ΛI T1 [Logo] -> [Logo] T1 ΛI):
 * 0 (0.00s): Full "Tellver" wordmark fades in
 * 1 (0.90s): "e" and "ver" blur-drift downward away; "T" and "ll" stay clearly highlighted as "T  ll"
 * 2 (1.95s): Both "l" strokes slowly slide inward and combine cleanly into a single stem "l" ("T  l")
 * 3 (2.85s): Top-left slant slowly emerges outward from "l" to form "1" ("T  1")
 * 4 (3.85s): "T" and "1" slowly slide smoothly together into "T1"
 * 5 (4.70s): Left "ΛI" and right Dialogue Prism logo appear cleanly beside "T1"
 * 6 (5.45s): Realistic weighted parabolic jump-swap locks cleanly into "[Dialogue Prism]   T1   ΛI"
 * 7 (7.10s -> 7.75s): Hold balanced final lockup, then smooth dissolve onto the hero stage
 */
export function KaAiCinematicIntro({ onComplete }: KaAiCinematicIntroProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `tv-intro-stem-${uid}`;
  const clipId = `tv-intro-slant-${uid}`;

  const [phase, setPhase] = useState<0 | 1 | 2 | 3 | 4 | 5 | 6 | 7>(0);
  const [swapDistance, setSwapDistance] = useState<number>(220);

  const leftSlotRef = useRef<HTMLDivElement>(null);
  const rightSlotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 900),
      setTimeout(() => setPhase(2), 1950),
      setTimeout(() => setPhase(3), 2850),
      setTimeout(() => setPhase(4), 3850),
      setTimeout(() => setPhase(5), 4700),
      setTimeout(() => setPhase(6), 5450),
      setTimeout(() => setPhase(7), 7100),
      setTimeout(() => onComplete(), 7750),
    ];
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [onComplete]);

  // Left and right symmetric containers keep Tellver dead-centered from t=0 so swapDistance is exact
  useLayoutEffect(() => {
    const measure = () => {
      const l = leftSlotRef.current?.getBoundingClientRect();
      const r = rightSlotRef.current?.getBoundingClientRect();
      if (l && r) {
        const lCenter = l.left + l.width / 2;
        const rCenter = r.left + r.width / 2;
        const dist = Math.round(rCenter - lCenter);
        if (dist > 40) setSwapDistance(dist);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [phase]);

  const isCleanOut = phase >= 1; // e & ver fade out leaving T + ll highlighted
  const isStemMerged = phase >= 2; // ll -> single vertical pillar l
  const isSlantGrown = phase >= 3; // single l -> slowly draws top-left slant into 1
  const isT1Joined = phase >= 4; // T & 1 slide gently together into T1
  const isTriadVisible = phase >= 5; // ΛI (left) & Dialogue Prism logo (right) appear
  const isJumped = phase >= 6; // parabolic real jump-swap locks [Logo]   T1   ΛI
  const isDissolving = phase >= 7;

  const verLetters = ['v', 'e', 'r'];

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={isDissolving ? { opacity: 0, scale: 1.03 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 bg-[#01030A] flex flex-col items-center justify-center px-4 overflow-hidden select-none"
    >
      {/* Volumetric cosmic blue-cyan radial aura */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0.25, scale: 0.85 }}
        animate={{
          opacity: isJumped ? 0.95 : isT1Joined ? 0.72 : 0.45,
          scale: isJumped ? 1.25 : 1,
        }}
        transition={{ duration: 0.95, ease: 'easeOut' }}
        className="pointer-events-none absolute w-[580px] h-[580px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(59,130,246,0.36) 0%, rgba(29,78,216,0.18) 45%, transparent 72%)',
        }}
      />

      {/* Luminous pulse on stem merge (phase 2), T1 meeting (phase 4), and landing (phase 6) */}
      {(phase === 2 || phase === 4 || phase === 6) && (
        <motion.div
          key={`pulse-${phase}`}
          aria-hidden="true"
          initial={{ scale: 0.45, opacity: 0.72 }}
          animate={{ scale: 2.35, opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className="pointer-events-none absolute w-36 h-36 rounded-full border border-sky-300/50 shadow-[0_0_32px_rgba(125,211,252,0.45)]"
        />
      )}

      {/* Horizontal cosmic horizon gleam */}
      <motion.div
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{
          scaleX: isJumped ? 1 : isT1Joined ? 0.65 : isStemMerged ? 0.35 : 0.12,
          opacity: isStemMerged && !isDissolving ? 0.72 : 0,
        }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute w-[90%] max-w-3xl h-px bg-gradient-to-r from-transparent via-sky-300/80 to-transparent"
      />

      {/* Centered Stage: Symmetric Wide Spacing Between Emblem, T1, and ΛI */}
      <div className="relative z-10 flex items-center justify-center gap-7 sm:gap-11 md:gap-14 min-h-[170px] font-sans font-semibold tracking-tight text-[42px] sm:text-7xl md:text-8xl leading-none">
        {/* LEFT SYMMETRIC SLOT: holds ΛI in phase 5, receives Dialogue Prism logo after jump in phase 6 */}
        <div
          ref={leftSlotRef}
          className="relative flex items-center justify-center shrink-0 min-w-[1.05em] h-[1.1em] overflow-visible"
        >
          <motion.span
            initial={{ opacity: 0, y: 18, scale: 0.88, filter: 'blur(6px)' }}
            animate={
              isJumped
                ? {
                    x: swapDistance,
                    y: [0, -64, -82, -58, 0, 4, 0],
                    scale: 1,
                    scaleX: [1, 0.96, 1, 0.96, 1.07, 0.99, 1],
                    scaleY: [1, 1.06, 1.02, 1.06, 0.91, 1.02, 1],
                    rotate: [0, -7, 2, 7, -1.5, 0, 0],
                    opacity: 1,
                    filter: 'blur(0px)',
                  }
                : isTriadVisible
                  ? {
                      x: 0,
                      y: 0,
                      scale: 1,
                      scaleX: 1,
                      scaleY: 1,
                      rotate: 0,
                      opacity: 1,
                      filter: 'blur(0px)',
                    }
                  : { opacity: 0, y: 18, scale: 0.88, filter: 'blur(6px)' }
            }
            transition={
              isJumped
                ? {
                    x: { duration: 0.86, ease: [0.32, 0.04, 0.24, 1] },
                    y: { duration: 0.86, times: [0, 0.24, 0.45, 0.65, 0.84, 0.92, 1], ease: 'linear' },
                    scaleX: { duration: 0.86, times: [0, 0.24, 0.45, 0.65, 0.84, 0.92, 1] },
                    scaleY: { duration: 0.86, times: [0, 0.24, 0.45, 0.65, 0.84, 0.92, 1] },
                    rotate: { duration: 0.86, times: [0, 0.24, 0.45, 0.65, 0.84, 0.92, 1] },
                    opacity: { duration: 0.3 },
                    filter: { duration: 0.3 },
                  }
                : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
            }
            className="inline-block whitespace-nowrap bg-gradient-to-b from-white via-sky-200 to-blue-400 bg-clip-text text-transparent drop-shadow-[0_0_32px_rgba(59,130,246,0.65)]"
          >
            ΛI
          </motion.span>
        </div>

        {/* CENTER WORDMORPH SLOT: Tellver -> T  ll -> T  l -> T  1 -> T1 */}
        <motion.div
          animate={
            isJumped
              ? { scale: [1, 1, 0.985, 1.012, 1] }
              : { scale: 1 }
          }
          transition={{ duration: 0.86, times: [0, 0.78, 0.86, 0.93, 1] }}
          className="inline-flex items-baseline justify-center shrink-0"
        >
          {/* T */}
          <motion.span
            initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
            animate={{
              opacity: 1,
              y: isCleanOut && !isT1Joined ? -6 : 0,
              marginRight: isT1Joined ? '0.03em' : isCleanOut ? '0.28em' : '0em',
              filter: 'blur(0px)',
            }}
            transition={{
              opacity: { duration: 0.7, ease: 'easeOut' },
              y: { duration: 0.8, ease: [0.22, 1, 0.36, 1] },
              marginRight: { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
              filter: { duration: 0.7 },
            }}
            className="inline-block bg-gradient-to-b from-white via-sky-100 to-blue-300 bg-clip-text text-transparent drop-shadow-[0_0_28px_rgba(96,165,250,0.5)]"
          >
            T
          </motion.span>

          {/* "e" blurs & fades away cleanly without crowding T and ll */}
          <motion.span
            initial={{ width: 'auto', opacity: 1 }}
            animate={{
              width: isCleanOut ? 0 : 'auto',
              opacity: isCleanOut ? 0 : 1,
              y: isCleanOut ? 22 : 0,
              scale: isCleanOut ? 0.75 : 1,
              color: isCleanOut ? '#64748B' : '#E2E8F0',
              filter: isCleanOut ? 'blur(8px)' : 'blur(0px)',
            }}
            transition={{
              opacity: { duration: 0.7, ease: 'easeInOut' },
              y: { duration: 0.72, ease: 'easeOut' },
              scale: { duration: 0.72, ease: 'easeOut' },
              color: { duration: 0.35, ease: 'easeOut' },
              filter: { duration: 0.7, ease: 'easeOut' },
              width: { duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] },
            }}
            className="inline-block overflow-hidden whitespace-nowrap"
          >
            e
          </motion.span>

          {/* Precision SVG Glyph: "ll" -> slides together into single stem "l" -> draws top-left slant -> "1" */}
          <motion.span
            initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
            animate={{
              opacity: 1,
              y: isCleanOut && !isT1Joined ? -6 : 0,
              filter: 'blur(0px)',
            }}
            transition={{
              opacity: { duration: 0.7, ease: 'easeOut' },
              y: { duration: 0.8, ease: [0.22, 1, 0.36, 1] },
              filter: { duration: 0.7 },
            }}
            className="inline-flex items-baseline"
          >
            <svg
              viewBox="0 0 74 100"
              fill="none"
              aria-hidden="true"
              style={{ height: '0.73em', width: isStemMerged ? '0.46em' : '0.60em' }}
              className="overflow-visible transition-[width] duration-700 ease-out drop-shadow-[0_0_26px_rgba(96,165,250,0.52)]"
            >
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="52%" stopColor="#E0F2FE" />
                  <stop offset="100%" stopColor="#93C5FD" />
                </linearGradient>
                <clipPath id={clipId}>
                  <motion.rect
                    y="0"
                    height="46"
                    initial={{ x: 34, width: 0 }}
                    animate={
                      isSlantGrown
                        ? { x: 0, width: 42 }
                        : { x: 34, width: 0 }
                    }
                    transition={{ duration: 0.78, ease: [0.16, 1, 0.3, 1] }}
                  />
                </clipPath>
              </defs>

              {/* Left "l" vertical pillar -> slides inward cleanly onto center x=29 */}
              <motion.rect
                y={2}
                width={13}
                height={96}
                rx={1.5}
                fill={`url(#${gradId})`}
                initial={{ x: 10 }}
                animate={{ x: isStemMerged ? 29 : 10 }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              />

              {/* Right "l" vertical pillar -> slides inward cleanly onto center x=29, fading seamlessly into unified stem */}
              <motion.rect
                y={2}
                width={13}
                height={96}
                rx={1.5}
                fill={`url(#${gradId})`}
                initial={{ x: 42, opacity: 1 }}
                animate={{
                  x: isStemMerged ? 29 : 42,
                  opacity: isStemMerged ? 0 : 1,
                }}
                transition={{
                  x: { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
                  opacity: { duration: 0.35, delay: 0.48 },
                }}
              />

              {/* Top-left angled flag of "1": slowly grows out from upper-left of the single stem "l" */}
              <g clipPath={`url(#${clipId})`}>
                <path
                  d="M 32 2 L 5 20 L 11 31 L 34 16 Z"
                  fill={`url(#${gradId})`}
                />
              </g>
            </svg>
          </motion.span>

          {/* "ver" fades & drifts downward smoothly, then collapses width cleanly */}
          <motion.span
            initial={{ width: 'auto', opacity: 1 }}
            animate={{
              width: isCleanOut ? 0 : 'auto',
              opacity: isCleanOut ? 0 : 1,
            }}
            transition={{
              opacity: { duration: 0.7, ease: 'easeInOut' },
              width: { duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] },
            }}
            className="inline-flex overflow-hidden whitespace-nowrap"
          >
            {verLetters.map((ch, idx) => (
              <motion.span
                key={`ver-${idx}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{
                  opacity: isCleanOut ? 0 : 1,
                  y: isCleanOut ? 24 : 0,
                  scale: isCleanOut ? 0.74 : 1,
                  color: isCleanOut ? '#64748B' : '#E2E8F0',
                  filter: isCleanOut ? 'blur(8px)' : 'blur(0px)',
                }}
                transition={{
                  duration: 0.7,
                  delay: isCleanOut ? idx * 0.08 : 0,
                  ease: 'easeOut',
                }}
                className="inline-block"
              >
                {ch}
              </motion.span>
            ))}
          </motion.span>
        </motion.div>

        {/* RIGHT SYMMETRIC SLOT: holds Dialogue Prism Logo in phase 5, jumps across -> Left Slot in phase 6 */}
        <div
          ref={rightSlotRef}
          className="relative flex items-center justify-center shrink-0 min-w-[1.05em] h-[1.1em] overflow-visible"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.75, filter: 'blur(6px)' }}
            animate={
              isJumped
                ? {
                    x: -swapDistance,
                    y: [0, 36, 46, 30, 0, 3, 0],
                    scale: 1,
                    scaleX: [1, 1.03, 1.02, 1.03, 1.06, 0.99, 1],
                    scaleY: [1, 0.97, 0.98, 0.97, 0.92, 1.02, 1],
                    rotate: [0, 14, -8, -4, 0, 0, 0],
                    opacity: 1,
                    filter: 'blur(0px)',
                  }
                : isTriadVisible
                  ? {
                      x: 0,
                      y: 0,
                      scale: 1,
                      scaleX: 1,
                      scaleY: 1,
                      rotate: 0,
                      opacity: 1,
                      filter: 'blur(0px)',
                    }
                  : { opacity: 0, y: 18, scale: 0.75, filter: 'blur(6px)' }
            }
            transition={
              isJumped
                ? {
                    x: { duration: 0.86, ease: [0.32, 0.04, 0.24, 1] },
                    y: { duration: 0.86, times: [0, 0.24, 0.45, 0.65, 0.84, 0.92, 1], ease: 'linear' },
                    scaleX: { duration: 0.86, times: [0, 0.24, 0.45, 0.65, 0.84, 0.92, 1] },
                    scaleY: { duration: 0.86, times: [0, 0.24, 0.45, 0.65, 0.84, 0.92, 1] },
                    rotate: { duration: 0.86, times: [0, 0.24, 0.45, 0.65, 0.84, 0.92, 1] },
                    opacity: { duration: 0.3 },
                    filter: { duration: 0.3 },
                  }
                : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
            }
            className="inline-flex items-center justify-center shrink-0"
          >
            <KaiBrandEmblem className="w-[0.92em] h-[0.92em] drop-shadow-[0_0_26px_rgba(96,165,250,0.5)]" />
          </motion.div>
        </div>
      </div>

      {/* Subtle status / skip control */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.82 }}
        transition={{ delay: 0.3 }}
        className="mt-10 flex items-center gap-4 text-[11px] font-mono tracking-[0.26em] uppercase text-slate-400"
      >
        <span>INITIALIZING TELLVER · T1 ΛI</span>
        <button
          type="button"
          onClick={onComplete}
          className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[10px] tracking-widest text-slate-200 cursor-pointer transition-colors"
        >
          Skip
        </button>
      </motion.div>
    </motion.div>
  );
}
