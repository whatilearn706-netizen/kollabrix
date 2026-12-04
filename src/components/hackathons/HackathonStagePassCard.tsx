'use client';

import React from 'react';
import Link from 'next/link';
import { Hackathon } from '@/types/database';
import { extractSponsoredMeta } from '@/lib/hackathons/sponsoredMeta';
import { getHackathonTimelineEndDate } from '@/lib/hackathons/hackathonStatus';
import { ArrowUpRight, Bookmark, BookmarkCheck, CheckCircle2 } from 'lucide-react';
import {
  HackathonStageArt,
  splitPrizeHeadline,
  StageArtVariant,
} from './HackathonStageArt';

const PASS_VARIANTS: StageArtVariant[] = ['obsidian-wave', 'violet-contour', 'cobalt-sphere'];

export interface HackathonStagePassCardProps {
  hackathon: Hackathon;
  index?: number;
  isSaved?: boolean;
  isEnrolled?: boolean;
  onToggleSave?: (hackathonId: string) => void;
}

/**
 * Perforated Matte-Obsidian Competition Pass ticket card matching the approved v3 stage showcase.
 */
export function HackathonStagePassCard({
  hackathon,
  index = 0,
  isSaved = false,
  isEnrolled = false,
  onToggleSave,
}: HackathonStagePassCardProps) {
  const sponsoredMeta = extractSponsoredMeta(hackathon);
  const companyName = sponsoredMeta.companyName || hackathon.organizer;
  const variant = PASS_VARIANTS[index % PASS_VARIANTS.length];
  const { headline: prizeHeadline, subline: prizeSubline } = splitPrizeHeadline(
    hackathon.prize_pool
  );

  const deadlineDate = new Date(hackathon.registration_deadline);
  const now = new Date();
  const diffDays = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const isPast =
    hackathon.status === 'Archived' ||
    (hackathon.status as string) === 'Ended' ||
    (hackathon.status as string) === 'Completed' ||
    Boolean(hackathon.results_published);

  const statusTag = isPast
    ? 'CONCLUDED'
    : diffDays < 0
    ? 'CLOSED'
    : diffDays === 0
    ? 'TODAY'
    : diffDays <= 14
    ? `${diffDays}D LEFT`
    : 'OPEN';

  const startStr = new Date(hackathon.start_date).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  const endObj = getHackathonTimelineEndDate(hackathon);
  const endStr = endObj
    ? new Date(endObj).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : '';
  const dateRange = endStr ? `${startStr} – ${endStr}` : startStr;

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
    <div className="rounded-2xl bg-[#0B0D12] border border-white/[0.09] hover:border-white/[0.2] transition-all duration-200 flex flex-col justify-between overflow-hidden h-full group shadow-xl relative">
      <div>
        {/* Top Volumetric Art Header Strip */}
        <div className="h-32 relative overflow-hidden border-b border-white/[0.06]">
          <Link href={`/hackathons/${hackathon.id}`} className="block w-full h-full">
            <HackathonStageArt variant={variant} bannerUrl={hackathon.banner_url} />
          </Link>

          <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border backdrop-blur-md ${
                isPast || diffDays < 0
                  ? 'bg-[#050608]/80 border-white/[0.12] text-zinc-400'
                  : diffDays <= 7
                  ? 'bg-violet-500/20 border-violet-400/35 text-violet-200'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              }`}
            >
              {statusTag}
            </span>
            {isEnrolled && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 text-[10px] font-mono">
                <CheckCircle2 className="w-2.5 h-2.5" />
                <span>Enrolled</span>
              </span>
            )}
          </div>

          <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-[#050608]/80 border border-white/[0.12] text-[10px] font-mono uppercase text-zinc-300 backdrop-blur-md">
              {hackathon.mode}
            </span>
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(hackathon.id)}
                aria-label={isSaved ? 'Remove saved hackathon' : 'Save hackathon'}
                className={`p-1.5 rounded-full backdrop-blur-md border transition-colors cursor-pointer ${
                  isSaved
                    ? 'bg-[#FAFAFA] text-[#09090B] border-white'
                    : 'bg-[#050608]/80 text-zinc-300 hover:text-white border-white/[0.12]'
                }`}
              >
                {isSaved ? (
                  <BookmarkCheck className="w-3 h-3 fill-current" />
                ) : (
                  <Bookmark className="w-3 h-3" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Pass Body: Title, Organizer & Bold Prize Figure */}
        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <Link href={`/hackathons/${hackathon.id}`} className="block">
              <h3 className="text-base sm:text-lg font-semibold text-white group-hover:text-zinc-200 transition-colors line-clamp-1">
                {hackathon.title}
              </h3>
            </Link>
            <p className="text-xs text-zinc-400 mt-1 truncate">{companyName}</p>
          </div>

          <div className="flex items-baseline justify-between gap-3 pt-1">
            <div className="text-xl sm:text-2xl font-bold tracking-tight text-white tabular-nums">
              {prizeHeadline}
            </div>
            <div className="text-[11px] font-mono text-zinc-400 truncate text-right">
              {sponsoredMeta.hiringPackage || prizeSubline} · Team {hackathon.min_team_size}–{hackathon.max_team_size}
            </div>
          </div>
        </div>
      </div>

      {/* Perforated Competition Ticket Tear Divider */}
      <div className="relative px-5 sm:px-6 pb-4">
        <div className="relative border-t border-dashed border-white/[0.12] mb-3.5">
          <span
            aria-hidden="true"
            className="w-4 h-4 rounded-full bg-[#050608] border border-white/[0.09] absolute -left-7 -top-2"
          />
          <span
            aria-hidden="true"
            className="w-4 h-4 rounded-full bg-[#050608] border border-white/[0.09] absolute -right-7 -top-2"
          />
        </div>

        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="font-mono text-zinc-400">{dateRange}</span>

          {externalRegUrl && !isPast && diffDays >= 0 ? (
            <a
              href={externalRegUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-white hover:text-zinc-200 transition-colors"
            >
              <span>Register</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          ) : (
            <Link
              href={`/hackathons/${hackathon.id}`}
              className="inline-flex items-center gap-1 font-semibold text-zinc-200 hover:text-white transition-colors"
            >
              <span>{isPast ? 'View Results' : 'Enter Pass'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
