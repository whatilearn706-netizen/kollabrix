'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { useAuth } from '@/components/auth/AuthProvider';
import { ProblemStatement, ProjectCategory, ProjectDifficulty } from '@/types/database';
import { Button } from '@/components/ui/Button';
import {
  PlusCircle,
  Search,
  Sparkles,
  GraduationCap,
  Lock,
} from 'lucide-react';
import { ProblemBriefWorkbench } from '@/components/problems/ProblemBriefWorkbench';

import { DEMO_PROBLEMS } from '@/data/mockProblems';
import { isFacultyUser } from '@/lib/auth/faculty';
import { getPageCache, setPageCache } from '@/lib/cache/pageDataCache';

const CATEGORIES: (ProjectCategory | 'All')[] = [
  'All',
  'Web Development',
  'AI/ML',
  'Mobile Apps',
  'Developer Tools',
  'Social Impact',
  'IoT/Hardware',
  'Other',
];

const DIFFICULTIES: (ProjectDifficulty | 'All')[] = ['All', 'Beginner', 'Intermediate', 'Advanced'];

export default function ProblemStatementsPage() {
  const { user, profile, isLoading: isAuthLoading, openAuthModal } = useAuth();
  const [problems, setProblems] = useState<ProblemStatement[]>(() => DEMO_PROBLEMS);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProjectCategory | 'All'>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<ProjectDifficulty | 'All'>('All');
  const [selectedCollege, setSelectedCollege] = useState<string>('All Colleges');
  const [userApplications, setUserApplications] = useState<any[]>([]);
  const [userSolutions, setUserSolutions] = useState<any[]>([]);

  const isTeacher = isFacultyUser(user, profile);

  const loadProblems = useCallback(async () => {
    // Only show loader if no problem statements are currently cached or displayed
    if (problems.length === 0) {
      setIsLoading(true);
    }
    if (!isSupabaseConfigured()) {
      setProblems(DEMO_PROBLEMS);
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('problem_statements')
        .select(`
          *,
          author:profiles!problem_statements_author_id_fkey(
            user_id,
            display_name,
            username,
            avatar_url,
            college,
            course,
            role
          )
        `)
        .order('created_at', { ascending: false });

      let list: ProblemStatement[] = [];
      if (!error && data && data.length > 0) {
        list = data as unknown as ProblemStatement[];
      }

      // Also merge community and faculty problem statements stored in platform_settings
      try {
        const { data: commRow } = await supabase
          .from('platform_settings')
          .select('value')
          .eq('key', 'community_problem_statements')
          .maybeSingle();

        if (commRow?.value && Array.isArray(commRow.value)) {
          const commList = commRow.value as ProblemStatement[];
          const existingDbIds = new Set(list.map((p) => p.id));
          for (const commProb of commList) {
            if (commProb && commProb.id && !existingDbIds.has(commProb.id)) {
              list.unshift(commProb);
            }
          }
        }
      } catch {}

      // Check deleted problems tombstone
      let deletedIdsSet = new Set<string>();
      let deletedTitlesSet = new Set<string>();
      try {
        const { data: sRow } = await supabase
          .from('platform_settings')
          .select('value')
          .eq('key', 'deleted_problems')
          .maybeSingle();

        if (sRow?.value) {
          const raw = sRow.value;
          const ids: string[] = Array.isArray(raw.deletedIds) ? raw.deletedIds : [];
          const titles: string[] = Array.isArray(raw.deletedTitles) ? raw.deletedTitles : [];
          deletedIdsSet = new Set(ids.map((s: string) => s.trim().toLowerCase()));
          deletedTitlesSet = new Set(titles.map((s: string) => s.trim().toLowerCase()));
        }
      } catch {}

      // Real database & community problems are ONLY filtered if their exact ID was deleted.
      // They must NEVER be filtered by title tombstone so active faculty problems are always visible.
      list = list.filter((p) => !deletedIdsSet.has((p.id || '').toLowerCase()));

      // Add DEMO_PROBLEMS only if not already in list and not tombstoned
      const existingIds = new Set(list.map((p) => p.id));
      for (const demo of DEMO_PROBLEMS) {
        const isIdDeleted = deletedIdsSet.has(demo.id.toLowerCase());
        const isTitleDeleted = deletedTitlesSet.has(demo.title.trim().toLowerCase());
        if (!existingIds.has(demo.id) && !isIdDeleted && !isTitleDeleted) {
          list.push(demo);
        }
      }

      // Enrich metadata (team size, custom ranges)
      list = list.map((p) => {
        if (p.description?.includes('<!-- PROBLEM_META:')) {
          try {
            const metaStr = p.description.split('<!-- PROBLEM_META:')[1].split('-->')[0];
            const meta = JSON.parse(metaStr);
            return {
              ...p,
              team_size: meta.team_size || p.team_size,
              min_team_size: meta.min_team_size || p.min_team_size,
              max_team_size: meta.max_team_size || p.max_team_size,
              description: p.description.replace(/\n\n<!-- PROBLEM_META:[\s\S]*?-->/g, '').trim(),
            };
          } catch {}
        }
        return p;
      });

      setProblems(list);
      setPageCache('linkora_problems_list', list);
    } catch {
      setProblems(DEMO_PROBLEMS);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Hydrate cached problems cleanly after mount to prevent SSR mismatches
  useEffect(() => {
    const cached = getPageCache<ProblemStatement[]>('linkora_problems_list');
    if (Array.isArray(cached) && cached.length > 0) {
      setProblems(cached);
    }
  }, []);

  useEffect(() => {
    loadProblems();
  }, [loadProblems]);

  useEffect(() => {
    async function loadUserAppsAndSolutions() {
      if (!user?.id) {
        setUserApplications([]);
        setUserSolutions([]);
        return;
      }
      try {
        const [appRes, solRes] = await Promise.allSettled([
          fetch(`/api/problems/applications?applicant_id=${user.id}`).then((r) => r.json()),
          fetch(`/api/problems/solutions?author_id=${user.id}`).then((r) => r.json()),
        ]);

        if (appRes.status === 'fulfilled' && appRes.value?.success && Array.isArray(appRes.value.applications)) {
          setUserApplications(appRes.value.applications);
        }

        if (solRes.status === 'fulfilled' && solRes.value?.success && Array.isArray(solRes.value.solutions)) {
          setUserSolutions(solRes.value.solutions);
        }
      } catch (e) {
        console.warn('Could not fetch user applications or solutions:', e);
      }
    }
    loadUserAppsAndSolutions();
  }, [user?.id]);

  // Dynamically compute unique college names from active faculty problems
  const availableColleges = useMemo(() => {
    const colleges = new Set<string>();
    problems.forEach((p) => {
      const col = p.author?.college || (p as any).college;
      if (col && typeof col === 'string' && col.trim()) {
        colleges.add(col.trim());
      }
    });
    return ['All Colleges', ...Array.from(colleges).sort()];
  }, [problems]);

  const filteredProblems = useMemo(() => {
    return problems.filter((p) => {
      // Filter out drafts if not author (case-resilient check for Published / published)
      const isPublished = !p.status || p.status.toLowerCase() === 'published';
      if (!isPublished && p.author_id !== user?.id) {
        return false;
      }

      const collegeName = (p.author?.college || (p as any).college || '').trim();

      const matchesSearch =
        !searchTerm.trim() ||
        p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        collegeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.required_skills?.some((s) => s.toLowerCase().includes(searchTerm.toLowerCase())) ||
        p.author?.display_name?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesDifficulty = selectedDifficulty === 'All' || p.difficulty === selectedDifficulty;
      const matchesCollege =
        selectedCollege === 'All Colleges' ||
        collegeName.toLowerCase() === selectedCollege.trim().toLowerCase();

      return matchesSearch && matchesCategory && matchesDifficulty && matchesCollege;
    });
  }, [problems, searchTerm, selectedCategory, selectedDifficulty, selectedCollege, user?.id]);

  // Loading skeleton while checking session
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#050608] text-zinc-100">
        <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 2xl:px-16 py-14 space-y-6 animate-pulse">
          <div className="h-28 rounded-2xl bg-[#0B0D12] border border-white/[0.08]" />
          <div className="h-80 rounded-2xl bg-[#0B0D12] border border-white/[0.08]" />
        </div>
      </div>
    );
  }

  // Members-only preview gate styled in Matte Obsidian
  if (!user) {
    return (
      <div className="min-h-[82vh] bg-[#050608] text-zinc-100 flex flex-col items-center justify-center px-4 py-16 text-center">
        <div className="max-w-lg mx-auto flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-[#0B0D12] border border-white/[0.1] flex items-center justify-center mb-6 text-emerald-400 shadow-2xl">
            <Lock className="w-6 h-6" />
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.1] text-xs font-mono text-zinc-300 uppercase tracking-wider mb-3">
            <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
            <span>Members Exclusive</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3 tracking-tight">
            Faculty Problem Statements.
          </h1>
          <p className="text-sm text-zinc-400 mb-8 leading-relaxed">
            Solve curated academic research and engineering briefs under verified campus mentors. Sign in to inspect rubrics and submit your solution.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Sign In to View Briefs</span>
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-zinc-200 border border-white/[0.12] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              Create Student Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
    selectedCategory !== 'All' ||
    selectedDifficulty !== 'All' ||
    selectedCollege !== 'All Colleges'
  );

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedCategory('All');
    setSelectedDifficulty('All');
    setSelectedCollege('All Colleges');
  };

  const hasAppliedToProblem = (problemId: string) => {
    return Boolean(
      user &&
        (userApplications.some(
          (a) => (a.problem_statement_id || '').toLowerCase() === (problemId || '').toLowerCase()
        ) ||
          userSolutions.some(
            (s) => (s.problem_id || '').toLowerCase() === (problemId || '').toLowerCase()
          ) ||
          (typeof window !== 'undefined' &&
            (localStorage.getItem(`tf_user_applied_${problemId}_${user.id}`) === 'true' ||
              localStorage.getItem(`linkora_problem_app_${problemId}_${user.id}`) !== null ||
              localStorage.getItem(`linkora_applied_solution_${problemId}_${user.id}`) !== null)))
    );
  };

  return (
    <div className="min-h-screen bg-[#050608] text-zinc-100 relative overflow-x-clip selection:bg-white/20 selection:text-white">
      {/* Subtle Academic Pearl-Slate Studio Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 inset-x-0 h-[440px] z-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 320px at 50% 0%, rgba(180, 198, 214, 0.12) 0%, rgba(110, 130, 148, 0.05) 45%, rgba(5, 6, 8, 0) 78%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 2xl:px-16 py-8 sm:py-10 space-y-7">
        {/* Editorial Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-5 border-b border-white/[0.07]">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.1] text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Faculty Requests for Solutions</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.08]">
              Faculty Problem Statements.
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
              {isTeacher
                ? 'Author, supervise, and evaluate collegiate problem statements and institutional research challenges.'
                : 'Solve real research and engineering briefs curated by campus faculty — ship code directly under mentor review.'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isTeacher && (
              <Link
                href="/problems/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors shadow-[0_1px_16px_rgba(255,255,255,0.12)]"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Post Problem Statement</span>
              </Link>
            )}
          </div>
        </header>

        {/* Track Tabs + Search/College Filter Bar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <nav
            aria-label="Research tracks"
            className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-1 xl:pb-0"
          >
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              const label = cat === 'All' ? 'All Briefs' : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                    active
                      ? 'bg-[#FAFAFA] text-[#09090B] border-transparent font-semibold'
                      : 'bg-[#0B0D12] text-zinc-400 hover:text-white border-white/[0.08]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search brief, mentor, skills..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/25"
              />
            </div>

            <select
              aria-label="Filter by difficulty"
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value as ProjectDifficulty | 'All')}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs text-zinc-300 focus:outline-none cursor-pointer"
            >
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'Difficulty: All' : d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by college"
              value={selectedCollege}
              onChange={(e) => setSelectedCollege(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs text-zinc-300 focus:outline-none cursor-pointer max-w-[210px]"
            >
              {availableColleges.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Main Master-Detail Interactive Research Workbench */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 animate-pulse">
            <div className="md:col-span-5 h-[420px] rounded-2xl bg-[#0B0D12] border border-white/[0.08]" />
            <div className="md:col-span-7 h-[420px] rounded-2xl bg-[#0B0D12] border border-white/[0.08]" />
          </div>
        ) : (
          <ProblemBriefWorkbench
            problems={filteredProblems}
            currentUserId={user?.id}
            isTeacher={isTeacher}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={handleResetFilters}
            hasAppliedToProblem={hasAppliedToProblem}
          />
        )}
      </div>
    </div>
  );
}
