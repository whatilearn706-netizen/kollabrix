'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Hackathon } from '@/types/database';
import { extractSponsoredMeta } from '@/lib/hackathons/sponsoredMeta';
import { ArrowUpRight, Users } from 'lucide-react';
import {
  formatCountdownClock,
  HackathonStageArt,
  splitPrizeHeadline,
} from './HackathonStageArt';

export interface HackathonStageHeroProps {
  hackathon: Hackathon;
}

/**
 * Split cinematic hero spotlight for the flagship live hackathon with digital countdown and prize showcase.
 */
export function HackathonStageHero({ hackathon }: HackathonStageHeroProps) {
  const [countdownText, setCountdownText] = useState<string>('--d : --h : --m');

  useEffect(() => {
    setCountdownText(formatCountdownClock(hackathon.registration_deadline));
    const timer = setInterval(() => {
      setCountdownText(formatCountdownClock(hackathon.registration_deadline));
    }, 30000);
    return () => clearInterval(timer);
  }, [hackathon.registration_deadline]);

  const sponsoredMeta = extractSponsoredMeta(hackathon);
  const companyName = sponsoredMeta.companyName || hackathon.organizer;
  const { headline: prizeHeadline, subline: prizeSubline } = splitPrizeHeadline(
    hackathon.prize_pool
  );
  const diffDays = Math.ceil(
    (new Date(hackathon.registration_deadline).getTime() - Date.now()) /
      (1000 * 60 * 60 * 24)
  );
  const deadlineLabel =
    diffDays < 0
      ? 'REGISTRATION CLOSED'
      : diffDays === 0
      ? 'CLOSES TODAY'
      : `${diffDays} DAY${diffDays === 1 ? '' : 'S'} LEFT`;

  const externalRegUrl =
    (hackathon as any).registration_url ||
    (hackathon as any).external_registration_url ||
    sponsoredMeta.registrationUrl ||
    sponsoredMeta.externalRegistrationUrl ||
    ((hackathon as any).is_external_registration &&
    hackathon.website_url &&
    !hackathon.website_url.includes('/h/')
      ? hackathon.website_url
      : null);

  return (
    <section className="rounded-3xl bg-[#0B0D12]/90 border border-white/[0.1] p-6 sm:p-8 lg:p-10 relative overflow-hidden shadow-2xl">
      {/* Overhead Stage Beam Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[300px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(139, 92, 246, 0.22) 0%, rgba(59, 130, 246, 0.08) 48%, rgba(11, 13, 18, 0) 78%)',
        }}
      />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Stage Info */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-mono font-semibold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>LIVE STAGE · {deadlineLabel}</span>
            </span>
            <span className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.1] text-zinc-300 text-[11px] font-mono uppercase tracking-wider">
              {hackathon.mode} · {hackathon.location || 'Online'}
            </span>
          </div>

          <div className="space-y-2.5">
            <Link href={`/hackathons/${hackathon.id}`} className="group block">
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white group-hover:text-zinc-200 transition-colors leading-[1.12]">
                {hackathon.title}
              </h2>
            </Link>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-xl line-clamp-2">
              {sponsoredMeta.tagline ||
                `${companyName} — ${hackathon.description.replace(/<!--[\s\S]*?-->/g, '').replace(/#+\s*/g, '').slice(0, 160)}`}
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap pt-1">
            {externalRegUrl ? (
              <a
                href={externalRegUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors shadow-[0_1px_18px_rgba(255,255,255,0.14)]"
              >
                <span>Enter Hackathon</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            ) : (
              <Link
                href={`/hackathons/${hackathon.id}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors shadow-[0_1px_18px_rgba(255,255,255,0.14)]"
              >
                <span>Enter Hackathon</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            )}

            <Link
              href="/teammates"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 hover:text-white border border-white/[0.12] text-xs sm:text-sm font-medium transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-zinc-400" />
              <span>Find Teammates</span>
            </Link>

            <div className="px-4 py-2.5 rounded-xl bg-[#050608] border border-white/[0.1] text-xs sm:text-sm font-mono font-semibold text-zinc-200 tabular-nums">
              {countdownText}
            </div>
          </div>
        </div>

        {/* Right Volumetric Obsidian Prize Showcase Frame */}
        <Link
          href={`/hackathons/${hackathon.id}`}
          className="lg:col-span-5 block rounded-2xl bg-[#050608] border border-white/[0.12] overflow-hidden relative h-48 sm:h-56 group shadow-2xl"
        >
          <HackathonStageArt variant="obsidian-wave" bannerUrl={hackathon.banner_url} />

          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center">
            <div className="text-3xl sm:text-4xl font-bold tracking-tight text-white drop-shadow">
              {prizeHeadline}
            </div>
            <div className="text-xs font-mono uppercase tracking-[0.18em] text-zinc-300 mt-1.5">
              {prizeSubline}
            </div>
            <div className="mt-4 text-[11px] font-mono text-zinc-400 px-3 py-1 rounded-full bg-black/55 border border-white/[0.1]">
              {sponsoredMeta.hiringPackage
                ? `${sponsoredMeta.hiringPackage} · ${hackathon.min_team_size}–${hackathon.max_team_size} Builders`
                : `${companyName} · ${hackathon.min_team_size}–${hackathon.max_team_size} Builders`}
            </div>
          </div>
        </Link>
      </div>
    </section>
  );
}
