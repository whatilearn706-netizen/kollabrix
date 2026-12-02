'use client';

import React, { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';

interface KaAiCinematicIntroProps {
  onComplete: () => void;
}

/**
 * Choreographed Pure-Typographic Intro Morph (Tellver -> T ll -> T l -> T 1 -> T1 -> T1 ΛI):
 * 0 (0.00s): Full "Tellver" wordmark fades smoothly in, centered
 * 1 (0.85s): "e" and "ver" dim, blur, and fade downward away; "T" and "ll" stay crisp as "T  ll"
 * 2 (1.85s): Both "l" strokes slowly glide inward and merge into a single vertical stem "l" ("T  l")
 * 3 (2.75s): Top-left slant slowly grows outward from "l" to sculpt "1" ("T  1")
 * 4 (3.70s): "T" and "1" slowly slide smoothly inward to meet cleanly as "T1"
 * 5 (4.55s): "ΛI" hops smoothly in a weighted parabolic arc right beside "T1" -> centered "T1 ΛI"
 * 6 (6.20s -> 6.85s): Hold locked "T1 ΛI", then dissolve smoothly into the cosmic hero
 */
export function KaAiCinematicIntro({ onComplete }: KaAiCinematicIntroProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `tv-intro-stem-${uid}`;
  const clipId = `tv-intro-slant-${uid}`;

  const [phase, setPhase] = useState<0 | 1 | 2 | 3 | 4 | 5 | 6>(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 850),
      setTimeout(() => setPhase(2), 1850),
      setTimeout(() => setPhase(3), 2750),
      setTimeout(() => setPhase(4), 3700),
      setTimeout(() => setPhase(5), 4550),
      setTimeout(() => setPhase(6), 6200),
      setTimeout(() => onComplete(), 6850),
    ];
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [onComplete]);

  const isCleanOut = phase >= 1; // e & ver fade away leaving T + ll
  const isStemMerged = phase >= 2; // ll -> single vertical stem l
  const isSlantGrown = phase >= 3; // single l draws top-left slant into 1
  const isT1Joined = phase >= 4; // T & 1 slide slowly together into T1
  const isAiLocked = phase >= 5; // ΛI hops smoothly right next to T1 -> T1 ΛI
  const isDissolving = phase >= 6;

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
          opacity: isAiLocked ? 0.95 : isT1Joined ? 0.72 : 0.45,
          scale: isAiLocked ? 1.25 : 1,
        }}
        transition={{ duration: 0.95, ease: 'easeOut' }}
        className="pointer-events-none absolute w-[560px] h-[560px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(59,130,246,0.36) 0%, rgba(29,78,216,0.18) 45%, transparent 72%)',
        }}
      />

      {/* Luminous pulse on stem merge (phase 2), T1 meeting (phase 4), and T1 ΛI lock (phase 5) */}
      {(phase === 2 || phase === 4 || phase === 5) && (
        <motion.div
          key={`pulse-${phase}`}
          aria-hidden="true"
          initial={{ scale: 0.45, opacity: 0.7 }}
          animate={{ scale: 2.3, opacity: 0 }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
          className="pointer-events-none absolute w-36 h-36 rounded-full border border-sky-300/50 shadow-[0_0_32px_rgba(125,211,252,0.45)]"
        />
      )}

      {/* Horizontal cosmic horizon gleam */}
      <motion.div
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{
          scaleX: isAiLocked ? 1 : isT1Joined ? 0.65 : isStemMerged ? 0.35 : 0.12,
          opacity: isStemMerged && !isDissolving ? 0.72 : 0,
        }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute w-[88%] max-w-3xl h-px bg-gradient-to-r from-transparent via-sky-300/80 to-transparent"
      />

      {/* Dead-Centered Pure Typographic Stage: Tellver -> T ll -> T l -> T 1 -> T1 -> T1 ΛI */}
      <div className="relative z-10 flex items-baseline justify-center min-h-[150px] font-sans font-semibold tracking-tight text-5xl sm:text-7xl md:text-8xl leading-none">
        {/* T1 morph cluster */}
        <motion.div
          animate={
            isAiLocked
              ? { scale: [1, 0.99, 1.01, 1] }
              : { scale: 1 }
          }
          transition={{ duration: 0.72, times: [0, 0.4, 0.75, 1] }}
          className="inline-flex items-baseline justify-center"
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
              marginRight: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
              filter: { duration: 0.7 },
            }}
            className="inline-block bg-gradient-to-b from-white via-sky-100 to-blue-300 bg-clip-text text-transparent drop-shadow-[0_0_28px_rgba(96,165,250,0.5)]"
          >
            T
          </motion.span>

          {/* "e" dims, blurs, and drifts away cleanly */}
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
              opacity: { duration: 0.68, ease: 'easeInOut' },
              y: { duration: 0.7, ease: 'easeOut' },
              scale: { duration: 0.7, ease: 'easeOut' },
              color: { duration: 0.35, ease: 'easeOut' },
              filter: { duration: 0.68, ease: 'easeOut' },
              width: { duration: 0.68, delay: 0.22, ease: [0.22, 1, 0.36, 1] },
            }}
            className="inline-block overflow-hidden whitespace-nowrap"
          >
            e
          </motion.span>

          {/* Precision SVG Glyph: "ll" -> single stem "l" -> slow top-left slant -> "1" */}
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
                    transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                  />
                </clipPath>
              </defs>

              {/* Left "l" vertical bar -> slides smoothly onto center x=29 */}
              <motion.rect
                y={2}
                width={13}
                height={96}
                rx={1.5}
                fill={`url(#${gradId})`}
                initial={{ x: 10 }}
                animate={{ x: isStemMerged ? 29 : 10 }}
                transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
              />

              {/* Right "l" vertical bar -> slides smoothly onto center x=29 and merges into unified stem */}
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
                  x: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
                  opacity: { duration: 0.32, delay: 0.46 },
                }}
              />

              {/* Top-left angled flag of "1": emerges slowly outward from the upper-left corner of merged "l" */}
              <g clipPath={`url(#${clipId})`}>
                <path
                  d="M 32 2 L 5 20 L 11 31 L 34 16 Z"
                  fill={`url(#${gradId})`}
                />
              </g>
            </svg>
          </motion.span>

          {/* "ver" dims, blurs, and drifts away cleanly */}
          <motion.span
            initial={{ width: 'auto', opacity: 1 }}
            animate={{
              width: isCleanOut ? 0 : 'auto',
              opacity: isCleanOut ? 0 : 1,
            }}
            transition={{
              opacity: { duration: 0.68, ease: 'easeInOut' },
              width: { duration: 0.68, delay: 0.22, ease: [0.22, 1, 0.36, 1] },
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
                  duration: 0.68,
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

        {/* ΛI opens centered space beside T1 and lands with a clean weighted parabolic hop -> T1 ΛI */}
        <motion.div
          initial={{ width: 0, opacity: 0, marginLeft: '0em' }}
          animate={
            isAiLocked
              ? { width: 'auto', opacity: 1, marginLeft: '0.26em' }
              : { width: 0, opacity: 0, marginLeft: '0em' }
          }
          transition={{
            width: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
            marginLeft: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
            opacity: { duration: 0.32, ease: 'easeOut' },
          }}
          className="inline-flex items-baseline overflow-visible whitespace-nowrap"
        >
          <motion.span
            initial={{ x: -32, y: 18, scale: 0.9, opacity: 0, filter: 'blur(6px)' }}
            animate={
              isAiLocked
                ? {
                    x: 0,
                    y: [18, -28, -36, -24, 0, 3, 0],
                    scale: 1,
                    scaleX: [1, 0.96, 1, 0.96, 1.06, 0.99, 1],
                    scaleY: [1, 1.05, 1.02, 1.05, 0.92, 1.02, 1],
                    rotate: [0, -6, 2, 5, -1, 0, 0],
                    opacity: 1,
                    filter: 'blur(0px)',
                  }
                : { x: -32, y: 18, scale: 0.9, opacity: 0, filter: 'blur(6px)' }
            }
            transition={{
              x: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
              y: { duration: 0.72, times: [0, 0.24, 0.44, 0.64, 0.84, 0.92, 1], ease: 'linear' },
              scaleX: { duration: 0.72, times: [0, 0.24, 0.44, 0.64, 0.84, 0.92, 1] },
              scaleY: { duration: 0.72, times: [0, 0.24, 0.44, 0.64, 0.84, 0.92, 1] },
              rotate: { duration: 0.72, times: [0, 0.24, 0.44, 0.64, 0.84, 0.92, 1] },
              opacity: { duration: 0.3 },
              filter: { duration: 0.3 },
            }}
            className="inline-block bg-gradient-to-b from-white via-sky-200 to-blue-400 bg-clip-text text-transparent drop-shadow-[0_0_34px_rgba(59,130,246,0.68)]"
          >
            ΛI
          </motion.span>
        </motion.div>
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
