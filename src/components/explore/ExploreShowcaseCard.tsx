'use client';

import React from 'react';
import Link from 'next/link';
import { Project } from '@/types/database';
import { Avatar } from '@/components/ui/Avatar';
import { ArrowRight } from 'lucide-react';
import { ProjectBlueprintPreview } from './ProjectBlueprintPreview';

/**
 * Computes seat status and highlights from a project record cleanly in one place.
 */
function getProjectSeatMeta(project: Project) {
  const current = Math.max(1, project.current_team_size || 1);
  const desired = Math.max(current, project.desired_team_size || 4);
  const remaining = Math.max(0, desired - current);
  const status = (project.status || 'Recruiting').trim();
  const isRecruiting = status.toLowerCase() === 'recruiting';
  const primaryNeed =
    project.desired_roles?.[0] ||
    project.required_skills?.[0] ||
    project.technologies?.[0] ||
    'Collaborator';
  const stackLine = (project.technologies || []).slice(0, 3).join(' · ');
  const creatorName = project.owner?.display_name || 'Student Builder';
  const creatorCollege = project.owner?.college || project.category;

  return {
    current,
    desired,
    remaining,
    status,
    isRecruiting,
    primaryNeed,
    stackLine,
    creatorName,
    creatorCollege,
  };
}

/**
 * Renders an overlapping builder avatar stack for visual squad presence.
 */
function SquadAvatarCluster({
  project,
  size = 'sm',
}: {
  project: Project;
  size?: 'sm' | 'md';
}) {
  const { current, creatorName } = getProjectSeatMeta(project);
  const avatarDim = size === 'sm' ? 'w-6 h-6 text-[10px]' : 'w-7 h-7 text-[11px]';

  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        <Avatar
          name={creatorName}
          src={project.owner?.avatar_url}
          size="sm"
          className={`${avatarDim} ring-2 ring-[#0B0D12]`}
        />
        {current > 1 && (
          <div
            className={`${avatarDim} rounded-full bg-[#161B26] border border-white/[0.14] ring-2 ring-[#0B0D12] flex items-center justify-center font-mono text-zinc-300`}
          >
            +{current - 1}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Top 65%-width featured project spotlight card pairing pitch + squad seats with an architectural preview.
 */
export function FeaturedSpotlightCard({ project }: { project: Project }) {
  const meta = getProjectSeatMeta(project);

  return (
    <div className="rounded-3xl bg-[#0B0D12] border border-white/[0.1] p-6 sm:p-7 relative overflow-hidden h-full flex flex-col justify-between shadow-2xl">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center h-full">
        {/* Left Info Side */}
        <div className="md:col-span-7 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 flex-wrap text-[11px] font-mono">
              <span className="uppercase tracking-wider text-zinc-400">
                Featured Build · {project.category}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border ${
                  meta.isRecruiting
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                    : 'bg-white/[0.05] border-white/[0.1] text-zinc-300'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    meta.isRecruiting ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-400'
                  }`}
                />
                <span>
                  {meta.isRecruiting && meta.remaining > 0
                    ? `Recruiting (${meta.remaining} left)`
                    : meta.status}
                </span>
              </span>
            </div>

            <Link href={`/projects/${project.id}`} className="block group">
              <h2 className="text-xl sm:text-2xl font-semibold text-white group-hover:text-zinc-200 transition-colors leading-snug">
                {project.title}
              </h2>
            </Link>

            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed line-clamp-2">
              {project.summary}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap pt-2">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <SquadAvatarCluster project={project} size="md" />
                <span className="text-xs text-zinc-400">
                  {meta.current}/{meta.desired} joined
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[11px] font-mono text-zinc-200">
                Open Seat: {meta.primaryNeed}
              </span>
            </div>

            <Link
              href={`/projects/${project.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs font-semibold transition-colors shrink-0"
            >
              <span>Join Squad</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Right Architectural Preview Side */}
        <Link
          href={`/projects/${project.id}`}
          className="md:col-span-5 h-44 md:h-full min-h-[170px] block group overflow-hidden rounded-2xl"
        >
          <ProjectBlueprintPreview
            title={project.title}
            category={project.category}
            variant="spotlight"
          />
        </Link>
      </div>
    </div>
  );
}

/**
 * Clean visual-first builder card eliminating pill clutter and replacing noisy tags with architectural identity.
 */
export function ExploreBuilderCard({ project }: { project: Project }) {
  const meta = getProjectSeatMeta(project);

  return (
    <div className="rounded-2xl bg-[#0B0D12] border border-white/[0.08] hover:border-white/[0.18] transition-all duration-200 overflow-hidden flex flex-col justify-between h-full group shadow-lg">
      <div>
        {/* Top Wireframe Preview Header Strip */}
        <Link href={`/projects/${project.id}`} className="relative block h-28 border-b border-white/[0.07]">
          <ProjectBlueprintPreview title={project.title} category={project.category} variant="card" />

          {/* Status Pill Top-Left */}
          <span
            className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono border backdrop-blur-md ${
              meta.isRecruiting
                ? 'bg-[#090B10]/85 border-emerald-500/30 text-emerald-400'
                : 'bg-[#090B10]/85 border-white/[0.12] text-zinc-300'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                meta.isRecruiting ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-400'
              }`}
            />
            <span>
              {meta.isRecruiting && meta.remaining > 0
                ? `Recruiting · ${meta.remaining} left`
                : meta.status}
            </span>
          </span>

          {/* Builder Avatars Bottom-Right */}
          <div className="absolute -bottom-3 right-3 z-20">
            <SquadAvatarCluster project={project} size="sm" />
          </div>
        </Link>

        {/* Card Body */}
        <div className="p-5 space-y-3">
          <div>
            <Link href={`/projects/${project.id}`} className="block">
              <h3 className="text-base font-semibold text-white group-hover:text-zinc-200 transition-colors line-clamp-1">
                {project.title}
              </h3>
            </Link>
            <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed line-clamp-2 min-h-[38px]">
              {project.summary}
            </p>
          </div>

          {/* Single Highlighted Role Strip + Muted Inline Stack */}
          <div className="flex items-center gap-2.5 flex-wrap pt-1">
            <span className="px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[11px] font-medium text-zinc-200 truncate max-w-[200px]">
              Seeking: {meta.primaryNeed}
            </span>
            {meta.stackLine && (
              <span className="text-[11px] font-mono text-zinc-500 truncate">
                {meta.stackLine}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-5 py-3.5 border-t border-white/[0.06] flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar
            name={meta.creatorName}
            src={project.owner?.avatar_url}
            size="sm"
            className="w-6 h-6 text-[10px] shrink-0"
          />
          <span className="text-zinc-400 truncate">
            <span className="text-zinc-200 font-medium">{meta.creatorName}</span>
            {meta.creatorCollege ? ` · ${meta.creatorCollege}` : ''}
          </span>
        </div>

        <Link
          href={`/projects/${project.id}`}
          className="inline-flex items-center gap-1 text-zinc-300 hover:text-white font-medium shrink-0 transition-colors"
        >
          <span>View</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
