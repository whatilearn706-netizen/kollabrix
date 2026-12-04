'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ProblemStatement } from '@/types/database';
import { Avatar } from '@/components/ui/Avatar';
import {
  ArrowLeft,
  ArrowRight,
  Building,
  Calendar,
  CheckCircle2,
  FileCode2,
  PlusCircle,
  Users,
} from 'lucide-react';

export interface ProblemBriefWorkbenchProps {
  problems: ProblemStatement[];
  currentUserId?: string;
  isTeacher?: boolean;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  hasAppliedToProblem: (problemId: string) => boolean;
}

/**
 * Extracts crisp summary prose and up to 3 deliverable/objective checklist items from markdown brief descriptions.
 */
function parseProblemBrief(description: string): { summary: string; rubric: string[] } {
  const cleanText = (description || '').replace(/\r/g, '');
  const lines = cleanText.split('\n');
  const rubric: string[] = [];
  const proseParts: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('<!--') || line.startsWith('###')) continue;
    const bulletMatch = line.match(/^(?:[-*]|\d+\.)\s+(.*)$/);
    if (bulletMatch) {
      const cleanedBullet = bulletMatch[1].replace(/\*\*/g, '').trim();
      if (cleanedBullet && rubric.length < 3) {
        rubric.push(cleanedBullet);
      }
    } else {
      proseParts.push(line.replace(/\*\*/g, ''));
    }
  }

  return {
    summary: proseParts[0] || cleanText.slice(0, 220),
    rubric,
  };
}

/**
 * Master-Detail YC RFS-inspired research brief index + active mentor dossier panel.
 */
export function ProblemBriefWorkbench({
  problems,
  currentUserId,
  isTeacher = false,
  hasActiveFilters,
  onResetFilters,
  hasAppliedToProblem,
}: ProblemBriefWorkbenchProps) {
  const [selectedId, setSelectedId] = useState<string>(() => problems[0]?.id || '');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  useEffect(() => {
    if (problems.length > 0 && !problems.some((p) => p.id === selectedId)) {
      setSelectedId(problems[0].id);
      setMobileDetailOpen(false);
    }
  }, [problems, selectedId]);

  // Empty state with interactive 3-Step Lab Protocol
  if (problems.length === 0) {
    return (
      <div className="rounded-2xl bg-[#0B0D12] border border-white/[0.08] p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.07]">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.1] flex items-center justify-center text-zinc-300 shrink-0">
              <FileCode2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                No Matching Faculty Briefs
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                {hasActiveFilters
                  ? 'No research briefs matched your active domain, college, or keyword filters.'
                  : 'Faculty mentors have not published problem briefs yet. Here is how challenges work once live.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white cursor-pointer"
              >
                Reset Filters
              </button>
            )}
            {isTeacher && (
              <Link
                href="/problems/new"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs font-semibold"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Post First Brief</span>
              </Link>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              step: 'STEP 01',
              title: 'Pick a Research Brief',
              desc: 'Inspect evaluation rubrics, deliverables, and dataset constraints scoped by verified faculty mentors.',
            },
            {
              step: 'STEP 02',
              title: 'Assemble Your Squad',
              desc: 'Claim the challenge solo or invite 2–4 complementary builders directly from the Teammates roster.',
            },
            {
              step: 'STEP 03',
              title: 'Ship for Credit & Grants',
              desc: 'Submit your repository and live demo for direct faculty review, lab grants, and verified transcript credit.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="p-4 rounded-xl bg-[#050608] border border-white/[0.07] space-y-2"
            >
              <div className="text-[11px] font-mono text-zinc-500">{item.step}</div>
              <h3 className="text-sm font-semibold text-white">{item.title}</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const active = problems.find((p) => p.id === selectedId) || problems[0];
  const { summary, rubric } = parseProblemBrief(active.description);
  const authorName = active.author?.display_name || 'Faculty Mentor';
  const collegeName = active.author?.college || (active as any).college || 'Collegiate Faculty';
  const isAuthor = Boolean(currentUserId && currentUserId === active.author_id);
  const hasApplied = hasAppliedToProblem(active.id);

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      {/* Left: Numbered Editorial Research Index */}
      <section
        className={`${
          mobileDetailOpen ? 'hidden md:block' : 'block'
        } md:col-span-5 rounded-2xl bg-[#0B0D12] border border-white/[0.08] overflow-hidden divide-y divide-white/[0.07] shadow-2xl`}
      >
        {problems.map((prob, idx) => {
          const isSelected = prob.id === active.id;
          const numStr = String(idx + 1).padStart(2, '0');
          const mentorName = prob.author?.display_name || 'Faculty Mentor';
          const mentorCollege = prob.author?.college || (prob as any).college || 'Campus Lab';
          const probApplied = hasAppliedToProblem(prob.id);

          return (
            <button
              key={prob.id}
              type="button"
              onClick={() => {
                setSelectedId(prob.id);
                setMobileDetailOpen(true);
              }}
              className={`w-full text-left p-4 sm:p-5 transition-colors cursor-pointer flex items-start gap-4 ${
                isSelected ? 'bg-[#121622]' : 'hover:bg-white/[0.03]'
              }`}
            >
              <span
                className={`text-2xl font-mono font-bold tabular-nums leading-none pt-0.5 shrink-0 ${
                  isSelected ? 'text-white' : 'text-zinc-600'
                }`}
              >
                {numStr}
              </span>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                  <span className="truncate">
                    {prob.category} · {prob.difficulty}
                  </span>
                  {probApplied ? (
                    <span className="text-emerald-400 shrink-0">Applied ✓</span>
                  ) : typeof prob.projects_count === 'number' ? (
                    <span className="shrink-0">{prob.projects_count} teams</span>
                  ) : null}
                </div>

                <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2">
                  {prob.title}
                </h3>

                <p className="text-xs text-zinc-400 truncate">
                  {mentorName} · {mentorCollege}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Right: Sticky Live Research Dossier Stage */}
      <section
        className={`${
          mobileDetailOpen ? 'block' : 'hidden md:block'
        } md:col-span-7 md:sticky md:top-24 rounded-2xl bg-[#0B0D12] border border-white/[0.08] p-6 sm:p-7 space-y-6 shadow-2xl`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#050608] border border-white/[0.1] text-xs font-medium text-zinc-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Briefs</span>
              </button>

              <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-[#050608] border border-white/[0.09] text-zinc-300">
                {active.category} · {active.difficulty}
              </span>
            </div>

            {hasApplied ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Applied</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{active.status === 'Published' ? 'Accepting Teams' : active.status}</span>
              </span>
            )}
          </div>

          <div>
            <Link href={`/problems/${active.id}`} className="group block">
              <h2 className="text-xl sm:text-2xl font-bold text-white group-hover:text-zinc-200 transition-colors leading-snug">
                {active.title}
              </h2>
            </Link>
            <p className="text-xs sm:text-sm text-zinc-300 mt-2 leading-relaxed">
              {summary}
            </p>
          </div>

          {/* Faculty Mentor Card */}
          <div className="p-4 rounded-xl bg-[#050608] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={authorName} src={active.author?.avatar_url} size="md" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">{authorName}</div>
                <div className="text-xs text-zinc-400 truncate flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 shrink-0 text-zinc-500" />
                  <span className="truncate">{collegeName}</span>
                </div>
              </div>
            </div>

            {active.team_size && (
              <span className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-lg bg-[#0B0D12] border border-white/[0.08] text-zinc-300 shrink-0">
                <Users className="w-3.5 h-3.5 text-zinc-400" />
                <span>Squad: {active.team_size}</span>
              </span>
            )}
          </div>

          {/* Objectives / Evaluation Deliverables */}
          {rubric.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                Key Objectives &amp; Deliverables
              </div>
              <ul className="space-y-2">
                {rubric.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-zinc-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Required Skills Chips */}
          {active.required_skills && active.required_skills.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {active.required_skills.slice(0, 6).map((skill) => (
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

        {/* Bottom Actions */}
        <div className="pt-5 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-zinc-400">
            {active.deadline ? (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                <span>
                  Deadline: <strong className="text-zinc-200">{active.deadline}</strong>
                </span>
              </span>
            ) : (
              <span>Rolling mentor review</span>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              href={`/problems/${active.id}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#050608] hover:bg-white/[0.05] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors"
            >
              <span>Full Brief</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            {isAuthor ? (
              <Link
                href={`/problems/${active.id}/edit`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-xs font-semibold text-white"
              >
                <span>Edit Brief</span>
              </Link>
            ) : hasApplied ? (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Submitted</span>
              </span>
            ) : (
              <Link
                href={`/problems/${active.id}?apply=true`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors"
              >
                <span>Accept Challenge</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
