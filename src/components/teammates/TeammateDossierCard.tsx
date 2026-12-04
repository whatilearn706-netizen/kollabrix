'use client';

import React from 'react';
import Link from 'next/link';
import { TeammateMatch } from '@/types/database';
import { Avatar } from '@/components/ui/Avatar';
import { ArrowRight, Check, CheckCircle2 } from 'lucide-react';

export interface TeammateDossierCardProps {
  match: TeammateMatch;
  isCurrentUser?: boolean;
  isInvited?: boolean;
  isTopMatch?: boolean;
  isAuthenticated?: boolean;
  onInvite: (candidate: TeammateMatch) => void;
}

/**
 * Clean, spacious builder dossier card matching the high-readability v3 matte-obsidian layout.
 */
export function TeammateDossierCard({
  match,
  isCurrentUser = false,
  isInvited = false,
  isTopMatch = false,
  isAuthenticated = false,
  onInvite,
}: TeammateDossierCardProps) {
  const { profile, match_score } = match;
  const primaryRole = profile.preferred_roles?.[0] || 'Student Builder';
  const subline = [primaryRole, profile.college].filter(Boolean).join(' · ');
  const topSkills = (profile.skills || []).slice(0, 3);

  return (
    <div className="rounded-2xl bg-[#0B0D12] border border-white/[0.08] hover:border-white/[0.16] transition-all duration-200 p-6 sm:p-7 flex flex-col justify-between gap-5 h-full shadow-lg">
      <div className="space-y-4">
        {/* Top Row: Avatar, Name + Inline Verified Check, Single Match Pill */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <Link href={`/profile/${profile.username}`} className="shrink-0">
              <Avatar
                name={profile.display_name}
                src={profile.avatar_url}
                size="md"
                className="!w-11 !h-11 text-sm ring-1 ring-white/[0.12] hover:ring-white/30 transition-all"
              />
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Link
                  href={`/profile/${profile.username}`}
                  className="text-base font-semibold text-white hover:text-zinc-200 transition-colors truncate"
                >
                  {profile.display_name}
                </Link>
                {profile.college_verified && (
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-400 shrink-0"
                    aria-label="Verified campus student"
                  />
                )}
                {isCurrentUser && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.1] text-zinc-200">
                    You
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-[13px] text-zinc-400 truncate mt-0.5" title={subline}>
                {subline}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {isAuthenticated ? (
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 text-xs font-semibold tabular-nums">
                {match_score}% Match
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>Available</span>
              </span>
            )}
          </div>
        </div>

        {/* Comfortable Readable Bio */}
        <p className="text-sm text-zinc-300 leading-relaxed line-clamp-2 min-h-[44px]">
          {profile.bio ||
            `Student builder focusing on ${topSkills.join(', ') || 'full-stack engineering'} and campus collaboration.`}
        </p>

        {/* Up to 3 Clean Readable Skill Chips */}
        {topSkills.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {topSkills.map((skill) => (
              <span
                key={skill}
                className="px-3 py-1 rounded-full bg-[#050608] border border-white/[0.08] text-xs font-medium text-zinc-300"
              >
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Clean Footer: Plain View Profile + Crisp Invite CTA */}
      <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between gap-3">
        <Link
          href={`/profile/${profile.username}`}
          className="text-xs sm:text-sm font-medium text-zinc-400 hover:text-white transition-colors"
        >
          View Profile
        </Link>

        {isCurrentUser ? (
          <span className="text-xs font-mono text-zinc-500 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            Your Profile
          </span>
        ) : isInvited ? (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
            <Check className="w-3.5 h-3.5" />
            <span>Invited</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onInvite(match)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              isTopMatch
                ? 'bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B]'
                : 'bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] text-white'
            }`}
          >
            <span>Invite</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
