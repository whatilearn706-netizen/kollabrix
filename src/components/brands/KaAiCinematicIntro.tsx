'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';

interface KaAiCinematicIntroProps {
  onComplete: () => void;
}

/**
 * Choreographed Cinematic Opener (Tellver -> T1 -> [Tellver Logo] T1 ΛI):
 * 0 (0.00s): Tellver appears in crisp metallic gradient
 * 1 (0.55s): T and both l's elevate; "e" and "ver" blur-drift and fade away
 * 2 (1.35s): Both "l" strokes collide smoothly inward and fuse into "1" -> "T1"
 * 3 (2.15s): "ΛI" glides in left of "T1" and Dialogue Prism logo sits right of "T1"
 * 4 (2.55s): Fast parabolic jump-swap locks cleanly into "[Dialogue Prism] T1 ΛI"
 * 5 (3.85s -> 4.40s): Smooth dissolve into the main Tellver / T1 ΛI hero
 */
export function KaAiCinematicIntro({ onComplete }: KaAiCinematicIntroProps) {
  const [phase, setPhase] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 550);
    const t2 = setTimeout(() => setPhase(2), 1350);
    const t3 = setTimeout(() => setPhase(3), 2150);
    const t4 = setTimeout(() => setPhase(4), 2550);
    const t5 = setTimeout(() => setPhase(5), 3850);
    const t6 = setTimeout(() => onComplete(), 4400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
      clearTimeout(t6);
    };
  }, [onComplete]);

  const isElevated = phase >= 1 && phase < 2;
  const isFadingExtra = phase >= 1;
  const isMergedToT1 = phase >= 2;
  const isSetupTriad = phase >= 3;
  const isLockedFinal = phase >= 4;

  const verLetters = ['v', 'e', 'r'];

  const t1Node = (
    <motion.div
      key="token-t1"
      layout
      transition={{
        layout: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
      }}
      animate={{
        y: phase === 4 ? [0, 18, 0] : 0,
      }}
      className="inline-flex items-baseline justify-center"
    >
      {/* T elevates in phase 1, then anchors as the T of T1 */}
      <motion.span
        initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
        animate={{
          opacity: 1,
          y: isElevated ? -22 : 0,
          scale: isElevated ? 1.06 : 1,
          filter: 'blur(0px)',
        }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="inline-block bg-gradient-to-b from-white via-sky-100 to-blue-300 bg-clip-text text-transparent drop-shadow-[0_0_28px_rgba(96,165,250,0.5)]"
      >
        T
      </motion.span>

      {/* "e" blurs & drifts away in phase 1, collapses cleanly in phase 2 */}
      <motion.span
        initial={{ width: 'auto', opacity: 1 }}
        animate={{
          width: isMergedToT1 ? 0 : 'auto',
          opacity: isFadingExtra ? 0 : 1,
          y: isFadingExtra ? 22 : 0,
          scale: isFadingExtra ? 0.76 : 1,
          filter: isFadingExtra ? 'blur(8px)' : 'blur(0px)',
        }}
        transition={{
          opacity: { duration: 0.65, ease: 'easeInOut' },
          y: { duration: 0.7, ease: 'easeOut' },
          scale: { duration: 0.7, ease: 'easeOut' },
          filter: { duration: 0.65, ease: 'easeOut' },
          width: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
        }}
        className="inline-block overflow-hidden whitespace-nowrap text-slate-400"
      >
        e
      </motion.span>

      {/* Dual "l" stems slide together and fuse into a crisp "1" */}
      {!isMergedToT1 ? (
        <span className="inline-flex items-baseline">
          <motion.span
            initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
            animate={{
              opacity: 1,
              y: isElevated ? -22 : 0,
              x: isElevated ? 4 : 0,
              scale: isElevated ? 1.06 : 1,
              filter: 'blur(0px)',
            }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="inline-block bg-gradient-to-b from-white via-sky-100 to-blue-300 bg-clip-text text-transparent drop-shadow-[0_0_28px_rgba(96,165,250,0.5)]"
          >
            l
          </motion.span>
          <motion.span
            initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
            animate={{
              opacity: 1,
              y: isElevated ? -22 : 0,
              x: isElevated ? -4 : 0,
              scale: isElevated ? 1.06 : 1,
              filter: 'blur(0px)',
            }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="inline-block bg-gradient-to-b from-white via-sky-100 to-blue-300 bg-clip-text text-transparent drop-shadow-[0_0_28px_rgba(96,165,250,0.5)]"
          >
            l
          </motion.span>
        </span>
      ) : (
        <motion.span
          key="merged-one"
          initial={{ scaleX: 1.55, scaleY: 0.92, opacity: 0.55, filter: 'blur(4px)' }}
          animate={{ scaleX: 1, scaleY: 1, opacity: 1, filter: 'blur(0px)' }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="inline-block ml-[0.02em] bg-gradient-to-b from-white via-sky-100 to-blue-300 bg-clip-text text-transparent drop-shadow-[0_0_32px_rgba(96,165,250,0.65)]"
        >
          1
        </motion.span>
      )}

      {/* "ver" blurs & drifts downward away like OLL/BRIX, then closes */}
      <motion.span
        initial={{ width: 'auto', opacity: 1 }}
        animate={{
          width: isMergedToT1 ? 0 : 'auto',
          opacity: isFadingExtra ? 0 : 1,
        }}
        transition={{
          opacity: { duration: 0.65, ease: 'easeInOut' },
          width: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
        }}
        className="inline-flex overflow-hidden whitespace-nowrap"
      >
        {verLetters.map((ch, idx) => (
          <motion.span
            key={`ver-${idx}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{
              opacity: isFadingExtra ? 0 : 1,
              y: isFadingExtra ? 24 : 0,
              scale: isFadingExtra ? 0.74 : 1,
              filter: isFadingExtra ? 'blur(8px)' : 'blur(0px)',
            }}
            transition={{
              duration: 0.65,
              delay: isFadingExtra ? idx * 0.06 : 0,
              ease: 'easeOut',
            }}
            className="inline-block text-slate-500"
          >
            {ch}
          </motion.span>
        ))}
      </motion.span>
    </motion.div>
  );

  const aiNode = isSetupTriad ? (
    <motion.div
      key="token-ai"
      layout
      initial={{ x: -36, opacity: 0, scale: 0.88, filter: 'blur(8px)' }}
      animate={{
        x: 0,
        opacity: 1,
        scale: 1,
        y: phase === 4 ? [0, -34, 0] : 0,
        filter: 'blur(0px)',
      }}
      transition={{
        layout: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
        y: { duration: 0.38, times: [0, 0.5, 1], ease: 'easeInOut' },
        opacity: { duration: 0.3, ease: 'easeOut' },
        default: { duration: 0.35, ease: [0.16, 1, 0.3, 1] },
      }}
      className="inline-block bg-gradient-to-b from-white via-sky-200 to-blue-400 bg-clip-text text-transparent drop-shadow-[0_0_34px_rgba(59,130,246,0.7)]"
    >
      ΛI
    </motion.div>
  ) : null;

  const logoNode = isSetupTriad ? (
    <motion.div
      key="token-logo"
      layout
      initial={{ x: 32, opacity: 0, scale: 0.75, filter: 'blur(8px)' }}
      animate={{
        x: 0,
        opacity: 1,
        scale: 1,
        y: phase === 4 ? [0, -18, 0] : 0,
        filter: 'blur(0px)',
      }}
      transition={{
        layout: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
        y: { duration: 0.38, times: [0, 0.5, 1], ease: 'easeInOut' },
        opacity: { duration: 0.3, ease: 'easeOut' },
        default: { duration: 0.35, ease: [0.16, 1, 0.3, 1] },
      }}
      className="inline-flex items-center justify-center shrink-0"
    >
      <KaiBrandEmblem className="w-11 h-11 sm:w-14 sm:h-14 md:w-16 md:h-16 drop-shadow-[0_0_24px_rgba(96,165,250,0.5)]" />
    </motion.div>
  ) : null;

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={phase === 5 ? { opacity: 0, scale: 1.04 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 bg-[#01030A] flex flex-col items-center justify-center px-4 overflow-hidden select-none"
    >
      {/* Volumetric cosmic blue-cyan radial aura */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0.25, scale: 0.85 }}
        animate={{
          opacity: isLockedFinal ? 0.95 : isMergedToT1 ? 0.75 : 0.45,
          scale: isLockedFinal ? 1.25 : 1,
        }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="pointer-events-none absolute w-[540px] h-[540px] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, rgba(59,130,246,0.36) 0%, rgba(29,78,216,0.18) 45%, transparent 72%)',
        }}
      />

      {/* Luminous pulse when ll fuses into 1 & when jump-swap locks */}
      {(phase === 2 || phase === 4) && (
        <motion.div
          key={`pulse-${phase}`}
          aria-hidden="true"
          initial={{ scale: 0.4, opacity: 0.75 }}
          animate={{ scale: 2.3, opacity: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className="pointer-events-none absolute w-32 h-32 rounded-full border border-sky-300/55 shadow-[0_0_32px_rgba(125,211,252,0.5)]"
        />
      )}

      {/* Horizontal cosmic horizon gleam */}
      <motion.div
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{
          scaleX: isMergedToT1 ? 1 : 0.2,
          opacity: isMergedToT1 && phase < 5 ? 0.75 : 0,
        }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute w-[85%] max-w-3xl h-px bg-gradient-to-r from-transparent via-sky-300/80 to-transparent"
      />

      {/* Morphing Typography & Emblem Lockup */}
      <div className="relative z-10 flex items-center justify-center gap-3.5 sm:gap-5 min-h-[130px] font-sans font-semibold tracking-tight text-5xl sm:text-7xl md:text-8xl">
        {isLockedFinal ? (
          <>
            {logoNode}
            {t1Node}
            {aiNode}
          </>
        ) : (
          <>
            {aiNode}
            {t1Node}
            {logoNode}
          </>
        )}
      </div>

      {/* Subtle status / skip control */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.8 }}
        transition={{ delay: 0.25 }}
        className="mt-8 flex items-center gap-4 text-[11px] font-mono tracking-[0.26em] uppercase text-slate-400"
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
