'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useScroll, useTransform } from 'motion/react';
import { Play, Users, Sparkles } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { StudioLightRig } from './StudioLightRig';
import { ArenaGateCanvas } from './ArenaGateCanvas';

/**
 * Centered Kollabrix Studio Hero preserving the overhead StudioLightRig,
 * monolithic headline, Start Battle / Find Squad actions, and showcasing
 * the larger Blender-sculpted 3D Monochrome Royal Gothic Gate.
 */
export function LandingHero() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();
  const wasLoggedOutRef = useRef(false);
  const heroRef = useRef<HTMLElement>(null);
  const navTimerRef = useRef<number | null>(null);

  const [triggerLightPowerOn, setTriggerLightPowerOn] = useState(false);
  const [heroEntranceKey, setHeroEntranceKey] = useState(0);
  const [isEnteringGate, setIsEnteringGate] = useState(false);

  useEffect(() => {
    try {
      router.prefetch('/arena');
      router.prefetch('/explore');
      if (typeof window !== 'undefined') {
        const bgImg = new window.Image();
        bgImg.src = '/images/arena-cosmic-fog-bg.webp';
        const colosseumImg = new window.Image();
        colosseumImg.src = '/images/arena-proving-grounds-colosseum.jpg';
      }
    } catch {}

    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, [router]);

  useEffect(() => {
    if (!isAuthLoading && !user) {
      wasLoggedOutRef.current = true;
    } else if (wasLoggedOutRef.current && user) {
      wasLoggedOutRef.current = false;
      setTriggerLightPowerOn(true);
      setHeroEntranceKey((prev) => prev + 1);
    }
  }, [user, isAuthLoading]);

  const handleEnterArenaThroughGate = (e?: React.SyntheticEvent | MouseEvent) => {
    if (e && 'preventDefault' in e) {
      e.preventDefault();
    }
    if (isEnteringGate) return;
    setIsEnteringGate(true);
    try {
      router.prefetch('/arena');
    } catch {}
    navTimerRef.current = window.setTimeout(() => {
      router.push('/arena');
    }, 1520);
  };

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const contentOpacity = useTransform(scrollYProgress, [0.85, 1], [1, 0.4]);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -20]);

  return (
    <section
      ref={heroRef}
      className="relative min-h-[92vh] lg:min-h-screen flex flex-col justify-center pt-16 sm:pt-20 pb-6 sm:pb-10 px-4 sm:px-8 lg:px-14 overflow-hidden bg-black text-white select-none"
    >
      <StudioLightRig triggerPowerOn={triggerLightPowerOn} />

      {/* Clean Dark Obsidian Studio Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 bg-black">
        <div className="absolute top-[5%] left-1/2 -translate-x-1/2 w-[720px] h-[340px] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.08),rgba(226,232,240,0.03),transparent_70%)] blur-[120px] pointer-events-none" />
        <div className="absolute top-[38%] left-1/2 -translate-x-1/2 w-[960px] h-[560px] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.05),rgba(148,163,184,0.025),transparent_70%)] blur-[140px] pointer-events-none" />
        <div className="absolute inset-0 bg-radial-gradient from-transparent via-black/30 to-black pointer-events-none" />
        <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-black via-black/90 to-transparent pointer-events-none" />
      </div>

      {/* Main Centered Hero Container */}
      <motion.div
        key={heroEntranceKey}
        style={{ opacity: contentOpacity, y: contentY }}
        className="relative z-10 w-full max-w-[1440px] mx-auto flex-1 flex flex-col items-center justify-start text-center my-auto"
      >
        {/* Monolithic Single-Row Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 1.15, ease: [0.16, 1, 0.3, 1] }}
          className="text-2xl sm:text-4xl md:text-5xl lg:text-[3.25rem] xl:text-[3.8rem] font-black tracking-tight leading-tight select-none text-center max-w-[1400px] px-2 will-change-transform"
        >
          <span className="inline lg:whitespace-nowrap bg-gradient-to-b from-white via-slate-100 to-slate-400 bg-clip-text text-transparent drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]">
            Where Reputations Are Proven{' '}
          </span>
          <span className="inline lg:whitespace-nowrap bg-gradient-to-b from-white via-slate-200 to-slate-400 bg-clip-text text-transparent drop-shadow-[0_0_35px_rgba(255,255,255,0.7)] font-black">
            In Seconds.
          </span>
        </motion.h1>

        {/* Action Buttons: Start Battle & Find Squad */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 1.5, ease: [0.16, 1, 0.3, 1] }}
          className="mt-5 sm:mt-7 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4 will-change-transform"
        >
          <button
            type="button"
            onClick={handleEnterArenaThroughGate}
            disabled={isEnteringGate}
            className="group relative inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-b from-white via-zinc-100 to-zinc-200 hover:from-white hover:to-white text-zinc-950 border border-white/70 font-extrabold text-sm sm:text-base transition-all duration-200 hover:scale-[1.03] active:scale-[0.96] shadow-[0_0_28px_rgba(255,255,255,0.3)] cursor-pointer disabled:opacity-70"
          >
            <Play className="w-3.5 h-3.5 fill-zinc-950 text-zinc-950" />
            <span>{isEnteringGate ? 'Opening Gate...' : 'Start Battle →'}</span>
          </button>

          <Link
            href="/explore"
            prefetch={true}
            onMouseEnter={() => { try { router.prefetch('/explore'); } catch {} }}
            onTouchStart={() => { try { router.prefetch('/explore'); } catch {} }}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/20 bg-white/[0.08] hover:bg-white/[0.16] text-white text-sm sm:text-base font-semibold backdrop-blur-md transition-all duration-200 hover:scale-[1.03] active:scale-[0.96] cursor-pointer shadow-[0_4px_20px_rgba(0,0,0,0.4)]"
          >
            <Users className="w-4 h-4 text-slate-300" />
            <span>Find Squad</span>
          </Link>
        </motion.div>

        {/* Larger Centered 3D Blender Monochrome Royal Obsidian Gate */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.1, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-20 w-full max-w-[1380px] -mt-1 sm:mt-0 mx-auto will-change-transform"
        >
          <ArenaGateCanvas
            isEntering={isEnteringGate}
            onGateClick={handleEnterArenaThroughGate}
          />
        </motion.div>
      </motion.div>

      {/* Bottom-right signature platinum 4-point sparkle accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden sm:flex absolute bottom-6 right-8 z-20 items-center justify-center text-zinc-400/60"
      >
        <Sparkles className="w-6 h-6" />
      </div>

      {/* Natural Dark-Cinema Corridor Fade when walking deep inside the open Gate */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[9999] bg-[radial-gradient(circle_at_center,rgba(15,18,26,0.92),rgba(0,0,0,0.99)_72%)] transition-opacity duration-500 ${
          isEnteringGate ? 'opacity-100 delay-[1120ms]' : 'opacity-0'
        }`}
      />
    </section>
  );
}
