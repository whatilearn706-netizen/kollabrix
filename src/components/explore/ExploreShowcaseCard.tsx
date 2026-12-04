'use client';

import React from 'react';
import Link from 'next/link';
import { Project } from '@/types/database';
import { Avatar } from '@/components/ui/Avatar';
import { ArrowRight } from 'lucide-react';
import { ProjectSculpturalArt } from './ProjectBlueprintPreview';

/**
 * Extracts seat availability, primary open role, and builder details cleanly in one place.
 */
function getBentoMeta(project: Project) {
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
  const creatorName = project.owner?.display_name || 'Student Builder';
  const creatorCollege = project.owner?.college || project.category;

  const seatLabel = isRecruiting
    ? remaining > 0
      ? `${remaining} SEAT${remaining === 1 ? '' : 'S'} LEFT`
      : 'OPEN SQUAD'
    : status.toUpperCase();

  return {
    current,
    desired,
    remaining,
    isRecruiting,
    primaryNeed,
    creatorName,
    creatorCollege,
    seatLabel,
  };
}

/**
 * Top-left 60% flagship bento showcase card with side-by-side 3D obsidian art.
 */
export function BentoFlagshipCard({ project }: { project: Project }) {
  const meta = getBentoMeta(project);

  return (
    <div className="rounded-3xl bg-[#0B0E14] border border-white/[0.11] hover:border-white/[0.2] transition-all duration-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 h-full shadow-2xl relative group">
      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none z-20" />

      <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 text-[11px] font-mono uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>
              {meta.seatLabel} · {project.category}
            </span>
          </div>

          <div>
            <Link href={`/projects/${project.id}`} className="block">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white group-hover:text-zinc-200 transition-colors leading-tight line-clamp-2">
                {project.title}
              </h2>
            </Link>
            <p className="text-xs sm:text-sm text-zinc-400 mt-2.5 leading-relaxed line-clamp-2">
              {project.summary}
            </p>
          </div>

          <div>
            <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-[#050608] border border-white/[0.09] text-xs font-medium text-zinc-200">
              Seeking: {meta.primaryNeed}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap pt-2">
          <div className="flex items-center gap-2.5">
            <div className="flex -space-x-2">
              <Avatar
                name={meta.creatorName}
                src={project.owner?.avatar_url}
                size="sm"
                className="w-8 h-8 ring-2 ring-[#0B0E14]"
              />
              {meta.current > 1 && (
                <span className="w-8 h-8 rounded-full bg-[#151A26] border border-white/[0.14] ring-2 ring-[#0B0E14] flex items-center justify-center text-[11px] font-mono text-zinc-300">
                  +{meta.current - 1}
                </span>
              )}
            </div>
            <span className="text-xs text-zinc-400 truncate max-w-[160px]">
              {meta.creatorName.split(' ')[0]}
              {meta.current > 1 ? ` + ${meta.current - 1}` : ''}
            </span>
          </div>

          <Link
            href={`/projects/${project.id}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors shadow-[0_1px_16px_rgba(255,255,255,0.12)]"
          >
            <span>Join Squad</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <Link
        href={`/projects/${project.id}`}
        className="md:col-span-5 min-h-[190px] md:min-h-full relative overflow-hidden border-t md:border-t-0 md:border-l border-white/[0.06]"
      >
        <ProjectSculpturalArt title={project.title} category={project.category} compact />
      </Link>
    </div>
  );
}

/**
 * Sculptural 3-column / secondary bento card with top 3D domain visual and zero badge soup.
 */
export function BentoGridCard({ project }: { project: Project }) {
  const meta = getBentoMeta(project);

  return (
    <div className="rounded-3xl bg-[#0B0E14] border border-white/[0.09] hover:border-white/[0.2] transition-all duration-200 overflow-hidden flex flex-col justify-between h-full shadow-xl group relative">
      <div>
        <Link href={`/projects/${project.id}`} className="relative block h-32 overflow-hidden">
          <ProjectSculpturalArt title={project.title} category={project.category} />

          <span className="absolute top-3.5 left-3.5 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#050608]/85 border border-white/[0.1] text-[10px] font-mono text-zinc-200 backdrop-blur-md">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                meta.isRecruiting ? 'bg-emerald-400' : 'bg-zinc-400'
              }`}
            />
            <span>{meta.seatLabel}</span>
          </span>

          <span className="absolute top-3.5 right-3.5 z-20 px-2.5 py-1 rounded-full bg-[#050608]/85 border border-white/[0.1] text-[10px] font-mono uppercase text-zinc-400 backdrop-blur-md">
            {project.category}
          </span>
        </Link>

        <div className="px-6 pb-4 pt-2 space-y-2.5">
          <Link href={`/projects/${project.id}`} className="block">
            <h3 className="text-lg font-semibold text-white group-hover:text-zinc-200 transition-colors line-clamp-1">
              {project.title}
            </h3>
          </Link>
          <p className="text-xs sm:text-[13px] text-zinc-400 leading-relaxed line-clamp-2 min-h-[40px]">
            {project.summary}
          </p>
        </div>
      </div>

      <div className="px-6 pb-6 pt-3 flex items-center justify-between gap-3">
        <span className="px-3 py-1.5 rounded-xl bg-[#050608] border border-white/[0.08] text-[11px] font-medium text-zinc-300 truncate max-w-[190px]">
          Need: {meta.primaryNeed}
        </span>

        <Link
          href={`/projects/${project.id}`}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-[#FAFAFA] text-zinc-200 hover:text-[#09090B] border border-white/[0.1] text-xs font-semibold transition-colors shrink-0"
        >
          <span>Apply</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
