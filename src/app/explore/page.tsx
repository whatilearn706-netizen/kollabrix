'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Project, ProjectFilterOptions, ExploreConfig } from '@/types/database';
import { ProjectCardSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { DEMO_PROJECTS } from '@/data/mockProjects';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  PlusCircle,
  FolderSearch,
  ChevronLeft,
  ChevronRight,
  Users,
  ChevronsLeft,
  ChevronsRight,
  Search,
  X,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import {
  BentoFlagshipCard,
  BentoGridCard,
} from '@/components/explore/ExploreShowcaseCard';

import { getPageCache, setPageCache } from '@/lib/cache/pageDataCache';
import { isFacultyUser } from '@/lib/auth/faculty';

const DEFAULT_PAGE_SIZE = 12;

export default function ExploreProjectsPage() {
  const { user, profile, openAuthModal } = useAuth();
  const isFaculty = isFacultyUser(user, profile);

  // Dynamic Explore configuration (hydrated post-mount to prevent SSR mismatch on mobile reloads)
  const [exploreConfig, setExploreConfig] = useState<ExploreConfig | null>(null);

  const [projects, setProjects] = useState<Project[]>(() => DEMO_PROJECTS.slice(0, 12));

  const [totalCount, setTotalCount] = useState<number>(DEMO_PROJECTS.length);

  const [isLoading, setIsLoading] = useState<boolean>(false);

  const [fetchError, setFetchError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const [filters, setFilters] = useState<ProjectFilterOptions>({
    search: '',
    category: 'All',
    difficulty: 'All',
    status: 'All',
    skill: undefined,
    technology: undefined,
    sort: 'newest',
    page: 1,
  });

  const pageSize = exploreConfig?.default_page_size || DEFAULT_PAGE_SIZE;

  // 1. Hydrate localStorage cache + load dynamic Explore configuration safely after mount
  useEffect(() => {
    const cachedCfg = getPageCache<ExploreConfig>('linkora_explore_config');
    if (cachedCfg) setExploreConfig(cachedCfg);

    const raw = getPageCache<Project[]>('linkora_explore_projects_v8');
    if (Array.isArray(raw) && raw.length > 0) {
      const cleaned = raw.filter((p) => {
        if (!p) return false;
        const cat = (p.category || '').toLowerCase();
        const sum = (p.summary || '').toLowerCase();
        const desc = (p.description || '').toLowerCase();
        return !(
          p.problem_statement_id ||
          (p as any).problem_statement ||
          cat === 'hackathon sprint' ||
          cat === 'faculty industry problem' ||
          cat.includes('hackathon') ||
          sum.includes('hackathon team sprint') ||
          sum.includes('faculty challenge') ||
          sum.includes('tackling faculty') ||
          desc.includes('squad mission & approach') ||
          desc.includes('### looking for team members')
        );
      });
      if (cleaned.length > 0) setProjects(cleaned);
    }

    const cachedCount = getPageCache<number>('linkora_explore_count_v8');
    if (typeof cachedCount === 'number' && cachedCount > 0) setTotalCount(cachedCount);

    async function loadConfig() {
      try {
        const res = await fetch('/api/explore/config');
        const data = await res.json();
        if (data?.config) {
          setExploreConfig(data.config);
          setPageCache('linkora_explore_config', data.config);
        }
      } catch (err) {
        console.warn('Failed to load explore config:', err);
      }
    }
    loadConfig();

    // Auto-evict stale cache from previous releases
    try {
      localStorage.removeItem('linkora_cache_linkora_explore_projects_p1');
      localStorage.removeItem('linkora_cache_linkora_explore_count_p1');
      localStorage.removeItem('linkora_cache_linkora_explore_projects_v4');
      localStorage.removeItem('linkora_cache_linkora_explore_count_v4');
      localStorage.removeItem('linkora_cache_linkora_explore_projects_v5');
      localStorage.removeItem('linkora_cache_linkora_explore_count_v5');
      localStorage.removeItem('linkora_cache_linkora_explore_projects_v6');
      localStorage.removeItem('linkora_cache_linkora_explore_count_v6');
      localStorage.removeItem('linkora_cache_linkora_explore_projects_v7');
      localStorage.removeItem('linkora_cache_linkora_explore_count_v7');
      sessionStorage.removeItem('linkora_cache_linkora_explore_projects_p1');
      sessionStorage.removeItem('linkora_cache_linkora_explore_count_p1');
      sessionStorage.removeItem('linkora_cache_linkora_explore_projects_v4');
      sessionStorage.removeItem('linkora_cache_linkora_explore_count_v4');
      sessionStorage.removeItem('linkora_cache_linkora_explore_projects_v5');
      sessionStorage.removeItem('linkora_cache_linkora_explore_count_v5');
      sessionStorage.removeItem('linkora_cache_linkora_explore_projects_v6');
      sessionStorage.removeItem('linkora_cache_linkora_explore_count_v6');
      sessionStorage.removeItem('linkora_cache_linkora_explore_projects_v7');
      sessionStorage.removeItem('linkora_cache_linkora_explore_count_v7');
    } catch {}
  }, []);

  const isDefaultView =
    (!filters.search || !filters.search.trim()) &&
    (!filters.category || filters.category === 'All') &&
    (!filters.difficulty || filters.difficulty === 'All') &&
    (!filters.status || filters.status === 'All') &&
    !filters.skill &&
    !filters.technology &&
    (!filters.page || filters.page === 1);

  // 2. Scalable database-backed pagination query
  const fetchProjects = useCallback(async () => {
    // Only flash skeleton on initial load if we don't have projects, or when user is actively filtering
    if (!hasLoadedRef.current || !isDefaultView) {
      setIsLoading(true);
    }
    setFetchError(null);

    const currentPage = filters.page || 1;

    if (!isSupabaseConfigured()) {
      // Offline / Demo Fallback Mode
      let list = DEMO_PROJECTS.filter(
        (p) =>
          !p.problem_statement_id &&
          p.category !== ('Hackathon Sprint' as any) &&
          p.category !== ('Faculty Industry Problem' as any) &&
          !p.category?.toLowerCase().includes('hackathon') &&
          !p.category?.toLowerCase().includes('faculty') &&
          !p.summary?.toLowerCase().includes('hackathon') &&
          !p.summary?.toLowerCase().includes('faculty challenge') &&
          !p.summary?.toLowerCase().includes('tackling faculty') &&
          !p.title?.toLowerCase().includes('hackathon')
      );

      if (filters.search && filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        list = list.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.summary.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.technologies?.some((t) => t.toLowerCase().includes(q)) ||
            p.required_skills?.some((s) => s.toLowerCase().includes(q))
        );
      }
      if (filters.category && filters.category !== 'All') {
        list = list.filter((p) => p.category === filters.category);
      }
      if (filters.difficulty && filters.difficulty !== 'All') {
        list = list.filter((p) => p.difficulty === filters.difficulty);
      }
      if (filters.status && filters.status !== 'All') {
        list = list.filter((p) => p.status === filters.status);
      }
      if (filters.skill) {
        const sLower = filters.skill.toLowerCase();
        list = list.filter((p) => p.required_skills?.some((s) => s.toLowerCase() === sLower));
      }
      if (filters.technology) {
        const tLower = filters.technology.toLowerCase();
        list = list.filter((p) => p.technologies?.some((t) => t.toLowerCase() === tLower));
      }

      if (filters.sort === 'alphabetical') {
        list.sort((a, b) => a.title.localeCompare(b.title));
      } else {
        list.sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }

      const total = list.length;
      const start = (currentPage - 1) * pageSize;
      const paginated = list.slice(start, start + pageSize);

      setTotalCount(total);
      setProjects(paginated);
      if (isDefaultView) {
        setPageCache('linkora_explore_projects_v8', paginated);
        setPageCache('linkora_explore_count_v8', total);
      }
      setIsLoading(false);
      return;
    }

    try {
      // Build dynamic database query with exact count
      // Strictly exclude hackathon sprints and faculty challenges so Explore ONLY displays open independent student projects
      let query = supabase
        .from('projects')
        .select(
          `
          *,
          project_members(user_id),
          owner:profiles!projects_owner_id_fkey(
            user_id,
            display_name,
            username,
            avatar_url,
            college,
            course
          )
        `,
          { count: 'exact' }
        )
        .is('problem_statement_id', null)
        .neq('category', 'Hackathon Sprint')
        .neq('category', 'Faculty Industry Problem')
        .not('category', 'ilike', '%hackathon%')
        .not('summary', 'ilike', 'Hackathon%')
        .not('summary', 'ilike', '%faculty challenge%')
        .not('summary', 'ilike', '%tackling faculty%');

      // Filters
      if (filters.category && filters.category !== 'All') {
        query = query.eq('category', filters.category);
      }
      if (filters.difficulty && filters.difficulty !== 'All') {
        query = query.eq('difficulty', filters.difficulty);
      }
      if (filters.status && filters.status !== 'All') {
        query = query.eq('status', filters.status);
      }
      if (filters.skill) {
        query = query.contains('required_skills', [filters.skill]);
      }
      if (filters.technology) {
        query = query.contains('technologies', [filters.technology]);
      }
      if (filters.search && filters.search.trim()) {
        const q = filters.search.trim();
        query = query.or(`title.ilike.%${q}%,summary.ilike.%${q}%,description.ilike.%${q}%`);
      }

      // Stable sorting: Featured projects prioritized, then user sort
      try {
        if (filters.sort === 'alphabetical') {
          query = query.order('is_featured', { ascending: false }).order('title', { ascending: true });
        } else {
          query = query.order('is_featured', { ascending: false }).order('created_at', { ascending: false });
        }
      } catch {
        query = query.order('created_at', { ascending: false });
      }

      // Range Pagination: range(from, to)
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const settingsPromise = supabase
        .from('platform_settings')
        .select('key, value')
        .in('key', ['deleted_projects', 'linkedin_college_verifications', 'site_master_control_config']);

      const [{ data, count, error }, sRes] = await Promise.all([
        query,
        settingsPromise,
      ]);
      const sRows = (sRes as any)?.data;

      // Check deleted projects tombstone and verified users registry
      let deletedSet = new Set<string>();
      const verifiedUserSet = new Set<string>();
      try {
        if (Array.isArray(sRows)) {
          for (const row of sRows) {
            if (row.key === 'deleted_projects' && row.value) {
              const raw = row.value;
              const ids: string[] = Array.isArray(raw.deletedIds) ? raw.deletedIds : [];
              const titles: string[] = Array.isArray(raw.deletedTitles) ? raw.deletedTitles : [];
              [...ids, ...titles].forEach((s: string) => {
                if (s) deletedSet.add(s.trim().toLowerCase());
              });
            } else if (row.key === 'site_master_control_config' && row.value?.deletedProjects) {
              const raw = row.value.deletedProjects;
              const ids: string[] = Array.isArray(raw.deletedIds) ? raw.deletedIds : [];
              const titles: string[] = Array.isArray(raw.deletedTitles) ? raw.deletedTitles : [];
              [...ids, ...titles].forEach((s: string) => {
                if (s) deletedSet.add(s.trim().toLowerCase());
              });
            } else if (row.key === 'student_id_verifications' && Array.isArray(row.value)) {
              row.value.forEach((v: any) => {
                if (v.status === 'approved') {
                  if (v.userId) verifiedUserSet.add(v.userId);
                  if (v.username) verifiedUserSet.add(v.username.toLowerCase().trim());
                }
              });
            } else if (row.key === 'linkedin_college_verifications' && Array.isArray(row.value)) {
              row.value.forEach((v: any) => {
                const isApproved = v.status === 'approved' || v.collegeVerified === true || v.facultyVerified === true;
                if (isApproved && v.status !== 'pending' && v.status !== 'rejected') {
                  if (v.userId) verifiedUserSet.add(v.userId);
                  if (v.username) verifiedUserSet.add(v.username.toLowerCase().trim());
                }
              });
            }
          }
        }
      } catch {}

      const filterDeleted = (arr: Project[]) => {
        return arr.filter((p) => {
          if (deletedSet.size > 0) {
            if (
              deletedSet.has((p.id || '').toLowerCase()) ||
              deletedSet.has((p.title || '').trim().toLowerCase())
            ) {
              return false;
            }
          }
          // Strictly exclude any hackathon sprint or in-progress faculty challenge squads from Explore
          const cat = (p.category || '').toLowerCase();
          const sum = (p.summary || '').toLowerCase();
          const tit = (p.title || '').toLowerCase();
          const desc = (p.description || '').toLowerCase();
          if (
            p.problem_statement_id ||
            (p as any).problem_statement ||
            cat === 'hackathon sprint' ||
            cat === 'faculty industry problem' ||
            cat.includes('hackathon') ||
            cat.includes('faculty') ||
            sum.includes('hackathon') ||
            sum.includes('faculty challenge') ||
            sum.includes('tackling faculty') ||
            tit.includes('hackathon') ||
            tit.includes('faculty') ||
            desc.includes('squad mission & approach') ||
            desc.includes('### looking for team members')
          ) {
            return false;
          }
          return true;
        });
      };

      if (error) {
        console.warn('Supabase projects query issue, falling back seamlessly:', error.message);
        setFetchError(null);
        const cleanDemo = filterDeleted(DEMO_PROJECTS);
        setProjects(cleanDemo.slice(0, pageSize));
        setTotalCount(cleanDemo.length);
      } else if (data) {
        const cleanData = filterDeleted(data as Project[]);
        if (cleanData.length === 0 && !filters.search && filters.category === 'All') {
          // If remote DB is freshly initialized or only has deleted test rows, fall back gracefully to curated demo projects
          const cleanDemo = filterDeleted(DEMO_PROJECTS);
          setProjects(cleanDemo.slice(0, pageSize));
          setTotalCount(cleanDemo.length);
          if (isDefaultView) {
            setPageCache('linkora_explore_projects_v8', cleanDemo.slice(0, pageSize));
            setPageCache('linkora_explore_count_v8', cleanDemo.length);
          }
        } else {
          const verifiedProjects = cleanData.map((proj) => {
            const memberIds = new Set<string>(
              Array.isArray((proj as any).project_members)
                ? (proj as any).project_members.map((m: any) => m?.user_id).filter(Boolean)
                : []
            );
            if (proj.owner_id) memberIds.add(proj.owner_id);
            const liveTeamSize =
              memberIds.size > 0 ? memberIds.size : Math.max(1, proj.current_team_size || 1);

            const isOwnerVerified =
              (proj.owner?.user_id && verifiedUserSet.has(proj.owner.user_id)) ||
              (proj.owner?.username && verifiedUserSet.has(proj.owner.username.toLowerCase().trim())) ||
              (proj.owner_id && verifiedUserSet.has(proj.owner_id)) ||
              Boolean(proj.owner?.college && proj.owner.college.trim().length > 0);

            return {
              ...proj,
              current_team_size: liveTeamSize,
              owner: proj.owner
                ? { ...proj.owner, college_verified: Boolean(isOwnerVerified) }
                : proj.owner,
            };
          });
          setProjects(verifiedProjects);
          setTotalCount(cleanData.length);
          if (isDefaultView) {
            setPageCache('linkora_explore_projects_v8', verifiedProjects);
            setPageCache('linkora_explore_count_v8', cleanData.length);
          }
        }
      }
    } catch (err: unknown) {
      console.warn('Fetch error:', err);
      setFetchError(null);
      const fallback = DEMO_PROJECTS.slice(0, pageSize);
      setProjects(fallback);
      setTotalCount(DEMO_PROJECTS.length);
      if (isDefaultView) {
        setPageCache('linkora_explore_projects_v8', fallback);
        setPageCache('linkora_explore_count_v8', DEMO_PROJECTS.length);
      }
    } finally {
      hasLoadedRef.current = true;
      setIsLoading(false);
    }
  }, [filters, pageSize, isDefaultView]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Live sync whenever members join/leave or projects update
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        fetchProjects();
      }, 300);
    };

    const channel = supabase
      .channel('explore-projects-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'project_members' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, scheduleRefresh)
      .subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [fetchProjects]);

  // Total pages calculation
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(filters.page || 1, totalPages);

  // Auto-adjust page if current page exceeds total pages after filtering
  useEffect(() => {
    if (filters.page && filters.page > totalPages && totalPages > 0) {
      setFilters((prev) => ({ ...prev, page: 1 }));
    }
  }, [totalPages, filters.page]);

  const handleClearFilters = () => {
    setFilters({
      search: '',
      category: 'All',
      difficulty: 'All',
      status: 'All',
      skill: undefined,
      technology: undefined,
      sort: 'newest',
      page: 1,
    });
  };

  const handleCreateProjectClick = () => {
    if (!user) {
      openAuthModal('login');
    }
  };

  // Active categories from dynamic Explore config
  const dynamicCategories = useMemo(() => {
    if (!exploreConfig?.categories) return undefined;
    return exploreConfig.categories
      .filter((c) => c.isActive)
      .map((c) => c.name);
  }, [exploreConfig]);

  const [activeStage, setActiveStage] = useState<'Recruiting' | 'In Progress' | 'Completed'>('Recruiting');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Group fetched projects into lifecycle stages for instant segmented switching
  const { recruiting, inProgress, completed } = useMemo(() => {
    const normalizeStatus = (status?: string): 'Recruiting' | 'In Progress' | 'Completed' => {
      const s = (status || '').toLowerCase().trim();
      if (s === 'completed' || s === 'finished' || s === 'archived') return 'Completed';
      if (s === 'in progress' || s === 'in_progress' || s === 'building') return 'In Progress';
      return 'Recruiting';
    };

    const rec: Project[] = [];
    const prog: Project[] = [];
    const comp: Project[] = [];

    projects.forEach((p) => {
      const st = normalizeStatus(p.status);
      if (st === 'Recruiting') rec.push(p);
      else if (st === 'In Progress') prog.push(p);
      else comp.push(p);
    });

    const promoteFeatured = (arr: Project[]) => {
      const featIdx = arr.findIndex((p) => p.is_featured);
      if (featIdx > 0) {
        const copy = [...arr];
        const [feat] = copy.splice(featIdx, 1);
        copy.unshift(feat);
        return copy;
      }
      return arr;
    };

    return {
      recruiting: promoteFeatured(rec),
      inProgress: promoteFeatured(prog),
      completed: promoteFeatured(comp),
    };
  }, [projects]);

  const activeItems =
    activeStage === 'Recruiting'
      ? recruiting
      : activeStage === 'In Progress'
      ? inProgress
      : completed;

  const categoryChips = useMemo(() => {
    const base =
      dynamicCategories && dynamicCategories.length > 0
        ? dynamicCategories
        : ['AI/ML', 'Web Development', 'Developer Tools', 'IoT/Hardware', 'Mobile Apps', 'Social Impact'];
    return ['All', ...base.slice(0, 6)];
  }, [dynamicCategories]);

  const startRecord = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, totalCount);

  return (
    <div className="min-h-screen bg-[#050608] text-zinc-100 relative overflow-x-clip selection:bg-white/20 selection:text-white">
      {/* Diagonal Platinum-Emerald Volumetric Studio Light Beams */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 inset-x-0 h-[520px] z-0 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 72% 320px at 42% 0%, rgba(16, 185, 129, 0.11) 0%, rgba(148, 163, 184, 0.08) 38%, rgba(5, 6, 8, 0) 76%)',
          }}
        />
        <div
          className="absolute -top-24 left-[18%] w-[460px] h-[560px] rotate-[24deg] opacity-35 blur-3xl"
          style={{
            background:
              'linear-gradient(180deg, rgba(226, 232, 240, 0.16) 0%, rgba(16, 185, 129, 0.08) 45%, transparent 100%)',
          }}
        />
        <div
          className="absolute -top-32 right-[16%] w-[360px] h-[480px] -rotate-[18deg] opacity-25 blur-3xl"
          style={{
            background:
              'linear-gradient(180deg, rgba(16, 185, 129, 0.14) 0%, rgba(148, 163, 184, 0.06) 50%, transparent 100%)',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 py-8 sm:py-10 space-y-7">
        {/* Editorial v5 Header */}
        <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 pt-1">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.03] border border-white/[0.1] text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>LIVE CAMPUS BUILDERS</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-tight text-white leading-[1.05]">
              Where Squads Ship.
            </h1>

            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
              Back ambitious campus teams, claim open engineering seats, and ship production software.
            </p>
          </div>

          {/* Right Header Controls: Dark Glass Search Pill + Launch Build CTA + Quick Match */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="relative flex items-center w-full sm:w-[270px] lg:w-[310px]">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={filters.search || ''}
                onChange={(e) =>
                  setFilters({ ...filters, search: e.target.value, page: 1 })
                }
                placeholder="Search builds, stacks..."
                className="w-full pl-9 pr-14 py-2.5 rounded-xl bg-[#0B0D12]/90 border border-white/[0.1] focus:border-white/[0.26] text-xs sm:text-sm text-white placeholder:text-zinc-500 outline-none transition-colors shadow-inner"
              />
              {filters.search ? (
                <button
                  type="button"
                  onClick={() => setFilters({ ...filters, search: '', page: 1 })}
                  aria-label="Clear search"
                  className="absolute right-2.5 p-1 rounded-md text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-zinc-400 absolute right-3 pointer-events-none">
                  ⌘K
                </kbd>
              )}
            </div>

            {!isFaculty &&
              (user ? (
                <Link
                  href="/projects/new"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors shadow-[0_1px_18px_rgba(255,255,255,0.14)]"
                >
                  <span className="text-base leading-none font-bold">+</span>
                  <span>Launch Build</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleCreateProjectClick}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs sm:text-sm font-semibold transition-colors shadow-[0_1px_18px_rgba(255,255,255,0.14)] cursor-pointer"
                >
                  <span className="text-base leading-none font-bold">+</span>
                  <span>Launch Build</span>
                </button>
              ))}

            <Link
              href="/teammates"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-zinc-200 hover:text-white border border-white/[0.1] text-xs sm:text-sm font-medium transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-zinc-400" />
              <span>Quick Match</span>
            </Link>
          </div>
        </header>

        {/* Segmented Lifecycle Stage Switcher & Category Chips */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-white/[0.07]">
          {/* Stage Switcher */}
          <div className="inline-flex items-center p-1 rounded-2xl bg-[#0B0D12] border border-white/[0.08] self-start overflow-x-auto max-w-full">
            {(
              [
                { key: 'Recruiting' as const, label: 'Recruiting', count: recruiting.length },
                { key: 'In Progress' as const, label: 'In Progress', count: inProgress.length },
                { key: 'Completed' as const, label: 'Completed', count: completed.length },
              ]
            ).map((stage) => {
              const isActive = activeStage === stage.key;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => setActiveStage(stage.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#FAFAFA] text-[#09090B] font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {stage.key === 'Recruiting' && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isActive ? 'bg-emerald-600' : 'bg-emerald-400'
                      }`}
                    />
                  )}
                  {stage.key === 'In Progress' && (
                    <Zap className={`w-3.5 h-3.5 ${isActive ? 'text-[#09090B]' : 'text-amber-400'}`} />
                  )}
                  {stage.key === 'Completed' && (
                    <CheckCircle2 className={`w-3.5 h-3.5 ${isActive ? 'text-[#09090B]' : 'text-zinc-400'}`} />
                  )}
                  <span>{stage.label}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                      isActive
                        ? 'bg-zinc-900/10 text-[#09090B]'
                        : 'bg-white/[0.06] text-zinc-400'
                    }`}
                  >
                    {stage.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Clean Category Filter Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {categoryChips.map((cat) => {
              const selected = (filters.category || 'All') === cat;
              const shortLabel =
                cat === 'Web Development'
                  ? 'Web'
                  : cat === 'Developer Tools'
                  ? 'DevTools'
                  : cat === 'IoT/Hardware'
                  ? 'Robotics & IoT'
                  : cat === 'Mobile Apps'
                  ? 'Mobile'
                  : cat === 'Social Impact'
                  ? 'Social'
                  : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilters({ ...filters, category: cat as ProjectFilterOptions['category'], page: 1 })}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-white/[0.14] text-white border-white/[0.24]'
                      : 'bg-[#0B0D12]/80 text-zinc-400 hover:text-zinc-200 border-white/[0.07] hover:border-white/[0.16]'
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Error notice if fallback active */}
        {fetchError && (
          <div className="p-3.5 rounded-xl bg-[#0B0D12] border border-white/[0.1] text-zinc-200 text-xs flex items-center justify-between font-medium">
            <span>{fetchError}</span>
            <Button variant="ghost" size="sm" onClick={() => fetchProjects()} className="text-white text-xs font-bold hover:bg-white/10">
              Retry
            </Button>
          </div>
        )}

        {/* Dark-Glass Bento Showcase Mosaic */}
        <section className="space-y-6">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <ProjectCardSkeleton key={i} />
              ))}
            </div>
          ) : activeItems.length === 0 ? (
            <div className="rounded-3xl bg-[#0B0D12] border border-white/[0.08] p-12 text-center max-w-lg mx-auto space-y-4 shadow-xl my-6">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.12] text-zinc-200 flex items-center justify-center mx-auto">
                <FolderSearch className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  No {activeStage.toLowerCase()} builds match
                </h3>
                <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                  Switch lifecycle stage, clear your active filters, or launch a new project squad of your own.
                </p>
              </div>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-zinc-200 cursor-pointer"
                >
                  Reset Filters
                </button>
                {activeStage !== 'Recruiting' && recruiting.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveStage('Recruiting')}
                    className="px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-medium text-emerald-300 cursor-pointer"
                  >
                    View Recruiting ({recruiting.length})
                  </button>
                )}
                {user && !isFaculty && (
                  <Link
                    href="/projects/new"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs font-semibold"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Launch Build</span>
                  </Link>
                )}
              </div>
            </div>
          ) : activeItems.length === 1 ? (
            <div className="blur-to-focus-card">
              <BentoFlagshipCard project={activeItems[0]} />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Row 1: 60/40 Asymmetric Bento Showcase */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-7 blur-to-focus-card">
                  <BentoFlagshipCard project={activeItems[0]} />
                </div>
                <div
                  className="lg:col-span-5 blur-to-focus-card"
                  style={{ animationDelay: '45ms' }}
                >
                  <BentoGridCard project={activeItems[1]} />
                </div>
              </div>

              {/* Row 2+: Balanced 3-Column Dark-Glass Bento Grid */}
              {activeItems.length > 2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                  {activeItems.slice(2).map((project, idx) => (
                    <div
                      key={project.id}
                      className="blur-to-focus-card h-full"
                      style={{ animationDelay: `${Math.min((idx + 2) * 35, 320)}ms` }}
                    >
                      <BentoGridCard project={project} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Matte Obsidian Pagination Controls */}
        {totalPages > 1 && (
          <div className="pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-zinc-400">
              Showing <strong className="text-white">{startRecord}</strong> to <strong className="text-white">{endRecord}</strong> of{' '}
              <strong className="text-white">{totalCount}</strong> total projects
            </div>

            <div className="flex items-center gap-1.5 font-mono text-xs">
              <button
                type="button"
                onClick={() => setFilters({ ...filters, page: 1 })}
                disabled={currentPage <= 1}
                className="p-2 rounded-lg bg-[#0B0D12] border border-white/[0.08] text-zinc-300 hover:text-white disabled:opacity-40 cursor-pointer"
                title="First Page"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setFilters({ ...filters, page: Math.max(currentPage - 1, 1) })}
                disabled={currentPage <= 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B0D12] border border-white/[0.08] text-zinc-300 hover:text-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              {Array.from({ length: Math.min(5, totalPages) }, (_, idx) => {
                let pageNum = idx + 1;
                if (totalPages > 5 && currentPage > 3) {
                  pageNum = Math.min(currentPage - 2 + idx, totalPages - (4 - idx));
                }
                const isCurrent = pageNum === currentPage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setFilters({ ...filters, page: pageNum })}
                    className={`w-8 h-8 rounded-lg font-mono text-xs transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                        : 'bg-[#0B0D12] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.08]'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setFilters({ ...filters, page: Math.min(currentPage + 1, totalPages) })}
                disabled={currentPage >= totalPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B0D12] border border-white/[0.08] text-zinc-300 hover:text-white disabled:opacity-40 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setFilters({ ...filters, page: totalPages })}
                disabled={currentPage >= totalPages}
                className="p-2 rounded-lg bg-[#0B0D12] border border-white/[0.08] text-zinc-300 hover:text-white disabled:opacity-40 cursor-pointer"
                title="Last Page"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
