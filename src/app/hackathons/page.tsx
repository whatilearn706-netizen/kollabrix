'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { useAuth } from '@/components/auth/AuthProvider';
import { useSiteTheme } from '@/components/theme/SiteThemeProvider';
import { Hackathon, HackathonMode } from '@/types/database';
import { CURATED_HACKATHONS } from '@/data/mockHackathons';
import { parseDeletedHackathons } from '@/lib/admin/hackathonSettings';
import { isHackathonClosed, isHackathonArchivedFromFeed } from '@/lib/hackathons/hackathonStatus';
import { CreateHackathonModal } from '@/components/hackathons/CreateHackathonModal';
import { HackathonCardSkeleton } from '@/components/ui/Skeleton';
import { HackathonStageHero } from '@/components/hackathons/HackathonStageHero';
import { HackathonStagePassCard } from '@/components/hackathons/HackathonStagePassCard';
import {
  Trophy,
  Search,
  Bookmark,
  PlusCircle,
  RefreshCw,
  Lock,
  Users,
  ArrowRight,
  Zap,
  GraduationCap,
} from 'lucide-react';
import { getPageCache, setPageCache } from '@/lib/cache/pageDataCache';
import { extractSponsoredMeta } from '@/lib/hackathons/sponsoredMeta';
import { isFacultyUser } from '@/lib/auth/faculty';

export default function HackathonsPage() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { theme, isDark } = useSiteTheme();
  const isTeacherOrAdmin = isFacultyUser(user, profile);

  const [hackathons, setHackathons] = useState<Hackathon[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [enrolledIds, setEnrolledIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'corporate' | 'private' | 'my-events' | 'saved'>('all');
  const [hasUserSelectedTab, setHasUserSelectedTab] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<'live' | 'past'>('live');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMode, setSelectedMode] = useState<string>('All');
  const [selectedTheme, setSelectedTheme] = useState<string>('All');
  const [onlyOpen, setOnlyOpen] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Load hackathons from server API and saved bookmarks
  const loadHackathons = async () => {
    // Only flash skeleton if no hackathons are currently displayed
    if (hackathons.length === 0) {
      setIsLoading(true);
    }
    try {
      let activeList: Hackathon[] = [];
      let deletedIdsList: string[] = [];
      let deletedTitlesList: string[] = [];

      // 1. Fetch authoritative active hackathons from server API
      try {
        const res = await fetch('/api/hackathons');
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.hackathons)) {
          activeList = data.hackathons;
          deletedIdsList = data.deletedIds || [];
          if (Array.isArray(data.deletedTitles)) {
            deletedTitlesList = data.deletedTitles;
          }
        }
      } catch (err) {
        console.warn('Could not load /api/hackathons:', err);
      }

      // 2. Dual-Layer direct query from platform_settings for instant fallback
      if (isSupabaseConfigured()) {
        try {
          const { data: settingRows } = await supabase
            .from('platform_settings')
            .select('key, value')
            .in('key', ['deleted_hackathons', 'site_master_control_config']);

          if (Array.isArray(settingRows)) {
            for (const row of settingRows) {
              if (row.key === 'deleted_hackathons' && row.value) {
                const parsed = parseDeletedHackathons(row.value);
                deletedIdsList.push(...parsed.deletedIds);
                if (parsed.deletedTitles) deletedTitlesList.push(...parsed.deletedTitles);
              } else if (row.key === 'site_master_control_config' && row.value?.deletedHackathons) {
                const parsed = parseDeletedHackathons(row.value.deletedHackathons);
                deletedIdsList.push(...parsed.deletedIds);
                if (parsed.deletedTitles) deletedTitlesList.push(...parsed.deletedTitles);
              }
            }
          }
        } catch (dbErr) {
          console.warn('Direct tombstone check notice:', dbErr);
        }
      }

      // 3. Merge browser localStorage deleted registry if any, cleaning up legacy unblocked titles
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('linkora_hackathons_list');
          localStorage.removeItem('linkora_cache_linkora_hackathons_list');
          sessionStorage.removeItem('linkora_cache_linkora_hackathons_list');
          const localDeleted: string[] = JSON.parse(localStorage.getItem('teamforge_deleted_hackathons') || '[]');
          const sanitizedDeleted = localDeleted.filter((item) => {
            const low = item.toLowerCase().trim();
            return (
              low !== 'november 26 sprint' &&
              low !== 'november 27 sprint' &&
              low !== 'november 27 campus innovation sprint' &&
              low !== 'sprint27'
            );
          });
          if (sanitizedDeleted.length !== localDeleted.length) {
            localStorage.setItem('teamforge_deleted_hackathons', JSON.stringify(sanitizedDeleted));
          }
          deletedIdsList.push(...sanitizedDeleted);
        } catch {}
      }

      const deletedSet = new Set(deletedIdsList.map((id) => id.toLowerCase().trim()));
      const deletedTitlesSet = new Set(deletedTitlesList.map((t) => t.toLowerCase().trim()));

      const isHackathonDeleted = (h: any) => {
        if (!h) return false;
        const id = (h.id || '').toLowerCase().trim();
        const joinCode = (h.join_code || '').toLowerCase().trim();
        const title = (h.title || '').toLowerCase().trim();
        const webCode = h.website_url ? h.website_url.split('/h/')[1]?.split(/[?#]/)[0]?.toLowerCase().trim() : '';

        // Direct ID or Join Code match is authoritative
        if (id && deletedSet.has(id)) return true;
        if (joinCode && deletedSet.has(joinCode)) return true;
        if (webCode && deletedSet.has(webCode)) return true;

        // Title-based deletion applies ONLY to mock/curated hackathons without a genuine database UUID
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(h.id);
        if (!isUUID && title && (deletedSet.has(title) || deletedTitlesSet.has(title))) {
          return true;
        }

        return false;
      };

      // 4. Load locally authored hackathons if any, and purge any that were deleted by admin
      let localHacks: Hackathon[] = [];
      if (typeof window !== 'undefined') {
        try {
          const rawLocal = JSON.parse(localStorage.getItem('teamforge_created_hackathons') || '[]');
          const survivingLocal = rawLocal.filter((h: any) => !isHackathonDeleted(h));

          if (survivingLocal.length !== rawLocal.length) {
            localStorage.setItem('teamforge_created_hackathons', JSON.stringify(survivingLocal));
          }

          localHacks = survivingLocal;
        } catch {}
      }

      // 5. Combine and deduplicate surviving hackathons (Server activeList is authoritative)
      const seenIds = new Set<string>();
      const deduped: Hackathon[] = [];

      const candidateList = activeList.length > 0 ? [...activeList, ...localHacks] : [...localHacks, ...CURATED_HACKATHONS];

      for (const item of candidateList) {
        if (item && item.id && !seenIds.has(item.id.toLowerCase())) {
          if (!isHackathonDeleted(item)) {
            seenIds.add(item.id.toLowerCase());
            if (item.join_code) seenIds.add(item.join_code.toLowerCase());
            deduped.push(item as Hackathon);
          }
        }
      }
      setHackathons(deduped);
      setPageCache('kollabrix_hackathons_v3', deduped);

      // 6. Load saved bookmarks and enrolled hackathons if logged in
      if (user && isSupabaseConfigured()) {
        const { data: saved } = await supabase
          .from('saved_hackathons')
          .select('hackathon_id')
          .eq('user_id', user.id);

        if (saved) {
          setSavedIds(saved.map((s) => s.hackathon_id));
        }

        const { data: joined } = await supabase
          .from('hackathon_participants')
          .select('hackathon_id')
          .eq('user_id', user.id);

        if (joined) {
          setEnrolledIds(joined.map((j) => j.hackathon_id));
        }
      } else if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('teamforge_saved_hackathons');
        if (stored) {
          setSavedIds(JSON.parse(stored));
        }
      }
    } catch (e) {
      console.warn('Error loading hackathons:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Hydrate cached hackathons post-mount to prevent SSR mismatches
  useEffect(() => {
    const cached = getPageCache<Hackathon[]>('kollabrix_hackathons_v3');
    if (Array.isArray(cached) && cached.length > 0) {
      setHackathons(cached);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHackathons();

    const handleDeletedEvent = () => {
      loadHackathons();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('teamforge_hackathon_deleted', handleDeletedEvent);
      window.addEventListener('teamforge_hackathon_restored', handleDeletedEvent);
      window.addEventListener('teamforge_hackathon_updated', handleDeletedEvent);
      window.addEventListener('storage', handleDeletedEvent);
      return () => {
        window.removeEventListener('teamforge_hackathon_deleted', handleDeletedEvent);
        window.removeEventListener('teamforge_hackathon_restored', handleDeletedEvent);
        window.removeEventListener('teamforge_hackathon_updated', handleDeletedEvent);
        window.removeEventListener('storage', handleDeletedEvent);
      };
    }
  }, [user]);

  // Toggle Save / Bookmark
  const handleToggleSave = async (hackathonId: string) => {
    const isCurrentlySaved = savedIds.includes(hackathonId);
    const updated = isCurrentlySaved
      ? savedIds.filter((id) => id !== hackathonId)
      : [...savedIds, hackathonId];

    setSavedIds(updated);

    if (isSupabaseConfigured() && user) {
      try {
        if (isCurrentlySaved) {
          await supabase
            .from('saved_hackathons')
            .delete()
            .eq('user_id', user.id)
            .eq('hackathon_id', hackathonId);
        } else {
          await supabase.from('saved_hackathons').insert({
            user_id: user.id,
            hackathon_id: hackathonId,
          });
        }
      } catch (e) {
        console.warn('Failed to sync saved hackathon:', e);
      }
    } else if (typeof window !== 'undefined') {
      localStorage.setItem('teamforge_saved_hackathons', JSON.stringify(updated));
    }
  };

  // Collect unique themes for filter dropdown
  const availableThemes = useMemo(() => {
    const set = new Set<string>();
    hackathons.forEach((h) => h.themes?.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [hackathons]);

  // Hackathons hosted by this user as Faculty / Organizer (Managed strictly in Faculty Desk)
  const myHostedHackathons = useMemo(() => {
    if (!user?.id) return [];
    return hackathons.filter((h) => h.creator_id === user.id);
  }, [hackathons, user?.id]);

  // Private hackathons list (Excludes user's hosted events)
  const privateHackathons = useMemo(() => {
    return hackathons.filter((h) => h.access_type === 'private' && (!user?.id || h.creator_id !== user.id));
  }, [hackathons, user?.id]);

  // Corporate / Sponsored hackathons list (Excludes user's hosted events)
  const corporateHackathons = useMemo(() => {
    return hackathons.filter((h) => extractSponsoredMeta(h).isSponsored && (!user?.id || h.creator_id !== user.id));
  }, [hackathons, user?.id]);

  // Free / Standard Collegiate Competitions list
  // Note: Faculty-hosted events are filtered out for the host so they manage them via Faculty Desk
  const competitionHackathons = useMemo(() => {
    return hackathons.filter(
      (h) => !extractSponsoredMeta(h).isSponsored && h.access_type !== 'private' && (!user?.id || h.creator_id !== user.id)
    );
  }, [hackathons, user?.id]);

  // Helper: check if a hackathon is concluded / past
  const isPastEvent = (h: Hackathon): boolean => {
    if (!h) return false;
    const status = (h.status || '').toLowerCase();
    if (status === 'archived' || status === 'ended' || status === 'completed' || status === 'closed') {
      return true;
    }

    // 1. If official results are published, it is automatically a PAST event!
    if (h.results_published) {
      return true;
    }

    // 2. Extract results_date from all available properties or embedded HACKATHON_META
    let resDate = h.results_date || (h as any).resultsDate || (h as any).result_date;
    if (!resDate && h.description && h.description.includes('HACKATHON_META:')) {
      try {
        const match = h.description.match(/<!-- HACKATHON_META:(.*?) -->/);
        if (match && match[1]) {
          const parsed = JSON.parse(match[1]);
          if (parsed.results_date) resDate = parsed.results_date;
          if (parsed.results_published) return true;
        }
      } catch {}
    }

    // 3. If result announcement date & time has arrived, it is automatically PAST!
    if (resDate) {
      const resTime = new Date(resDate).getTime();
      if (!isNaN(resTime) && Date.now() >= resTime) {
        return true;
      }
    }

    return isHackathonClosed(h) || isHackathonArchivedFromFeed(h);
  };

  // Tab-scoped hackathons for real-time live vs past counters
  const tabScopedHackathons = useMemo(() => {
    return hackathons.filter((h) => {
      // Never show user's own hosted hackathons in student feed tabs
      if (user?.id && h.creator_id === user.id) return false;

      const isSponsored = extractSponsoredMeta(h).isSponsored;
      const isPrivate = h.access_type === 'private';

      if (activeTab === 'all') {
        if (isSponsored) return false;
        if (isPrivate) return false;
      } else if (activeTab === 'corporate') {
        if (!isSponsored) return false;
      } else if (activeTab === 'private') {
        if (!isPrivate) return false;
      } else if (activeTab === 'my-events') {
        if (!enrolledIds.includes(h.id)) return false;
      } else if (activeTab === 'saved') {
        if (!savedIds.includes(h.id)) return false;
      }
      return true;
    });
  }, [hackathons, activeTab, enrolledIds, savedIds, user?.id]);

  const liveCount = useMemo(() => {
    return tabScopedHackathons.filter((h) => !isPastEvent(h) && !isHackathonArchivedFromFeed(h)).length;
  }, [tabScopedHackathons]);

  const pastCount = useMemo(() => {
    return tabScopedHackathons.filter((h) => isPastEvent(h)).length;
  }, [tabScopedHackathons]);


  // Filtered list based on active tab, timeline (live vs past), and search filters
  const filteredHackathons = useMemo(() => {
    const now = new Date();

    return hackathons
      .filter((h) => {
        // Faculty host exclusion: never display hosted hackathon in student browsing feed for the host
        if (user?.id && h.creator_id === user.id) return false;

        const isSponsored = extractSponsoredMeta(h).isSponsored;
        const isPrivate = h.access_type === 'private';

        // Tab filter: Strict segregation between Competition, Sponsored, and Private
        if (activeTab === 'all') {
          // "Competition" tab: ONLY normal free collegiate competitions (exclude sponsored & other private events)
          if (isSponsored) return false;
          if (isPrivate) return false;
        } else if (activeTab === 'corporate') {
          // "Sponsored" tab: ONLY company sponsored hackathons
          if (!isSponsored) return false;
        } else if (activeTab === 'private') {
          // "Private Campus Events" tab: ONLY private passcoded campus events
          if (!isPrivate) return false;
        } else if (activeTab === 'my-events') {
          if (!enrolledIds.includes(h.id)) return false;
        } else if (activeTab === 'saved') {
          if (!savedIds.includes(h.id)) return false;
        }

        // Timeline filter: Live & Upcoming vs Past Events
        const isPast = isPastEvent(h);
        if (timelineFilter === 'live') {
          if (isPast) return false;
          // Disappear from public college directory the day after results are announced
          if (activeTab !== 'my-events' && isHackathonArchivedFromFeed(h)) return false;
        } else if (timelineFilter === 'past') {
          if (!isPast) return false;
        }

        // Deadline filter (only applied in live view)
        if (onlyOpen && timelineFilter === 'live') {
          const deadline = new Date(h.registration_deadline);
          if (deadline < now) return false;
        }

        // Mode filter
        if (selectedMode !== 'All' && h.mode !== selectedMode) return false;

        // Theme filter
        if (selectedTheme !== 'All') {
          const hasTheme = h.themes?.some((t) => t.toLowerCase() === selectedTheme.toLowerCase());
          if (!hasTheme) return false;
        }

        // Keyword search
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const titleMatch = h.title.toLowerCase().includes(q);
          const orgMatch = h.organizer.toLowerCase().includes(q);
          const descMatch = h.description.toLowerCase().includes(q);
          const themeMatch = h.themes?.some((t) => t.toLowerCase().includes(q));
          if (!titleMatch && !orgMatch && !descMatch && !themeMatch) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Concluded events sort with newest finish first
        if (timelineFilter === 'past') {
          const dateA = new Date(a.end_date || a.registration_deadline || a.created_at).getTime();
          const dateB = new Date(b.end_date || b.registration_deadline || b.created_at).getTime();
          return dateB - dateA;
        }

        const metaA = extractSponsoredMeta(a);
        const metaB = extractSponsoredMeta(b);

        // Corporate/Sponsored challenges always appear at the top in All Competitions & Corporate view
        if (metaA.isSponsored && !metaB.isSponsored) return -1;
        if (!metaA.isSponsored && metaB.isSponsored) return 1;

        // If both sponsored, sort by priorityRank descending (10 down to 1)
        if (metaA.isSponsored && metaB.isSponsored) {
          if (metaA.priorityRank !== metaB.priorityRank) {
            return metaB.priorityRank - metaA.priorityRank;
          }
        }

        // Default sorting by start date / registration deadline
        return new Date(a.start_date).getTime() - new Date(b.start_date).getTime();
      });
  }, [hackathons, activeTab, timelineFilter, savedIds, enrolledIds, user, onlyOpen, selectedMode, selectedTheme, searchQuery]);

  const showStageSpotlight =
    timelineFilter === 'live' &&
    !searchQuery.trim() &&
    selectedMode === 'All' &&
    selectedTheme === 'All' &&
    filteredHackathons.length >= 2;

  const heroHackathon = showStageSpotlight ? filteredHackathons[0] : null;
  const passHackathons = showStageSpotlight
    ? filteredHackathons.slice(1)
    : filteredHackathons;

  return (
    <div className="min-h-screen bg-[#050608] text-zinc-100 relative overflow-x-clip selection:bg-violet-500/25 selection:text-violet-100">
      {/* Subtle Sapphire-Violet Competition Stage Dusk Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 inset-x-0 h-[480px] z-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 340px at 50% 0%, rgba(109, 92, 231, 0.20) 0%, rgba(56, 78, 148, 0.08) 46%, rgba(5, 6, 8, 0) 78%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 2xl:px-16 py-8 sm:py-10 space-y-6">
        {/* Compact Header Strip (shown softly above Stage Hero or full header when filtered/past) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {theme.hackathonsTitle || 'College Hackathons.'}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              {theme.hackathonsSubtitle || 'Compete in collegiate sprints, prize-backed challenges, and national hackathons.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={loadHackathons}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-zinc-400 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            {isTeacherOrAdmin && (
              <>
                <Link
                  href="/teacher/dashboard?tab=hackathons"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors"
                >
                  <GraduationCap className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Faculty Desk</span>
                </Link>
                <Link
                  href="/hackathons/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs font-semibold transition-colors"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Host Hackathon</span>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Faculty Organizer Desk Banner */}
        {myHostedHackathons.length > 0 && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0B0D12] border border-white/[0.1] flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-200 shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-semibold text-white">Faculty Organizer Desk</h4>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-zinc-300">
                    {myHostedHackathons.length} Hosted
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5 max-w-2xl">
                  Manage teams and grading for {myHostedHackathons.map((h) => `“${h.title}”`).join(', ')} in your Faculty Desk.
                </p>
              </div>
            </div>
            <Link
              href="/teacher/dashboard?tab=hackathons"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs font-semibold shrink-0"
            >
              <span>Open Faculty Desk</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Flagship Stage Spotlight Hero */}
        {heroHackathon && <HackathonStageHero hackathon={heroHackathon} />}

        {/* Single Inline Stage Bar: Event Tabs + Search + Mode Filter */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 flex-wrap pb-1 xl:pb-0">
            <button
              type="button"
              onClick={() => {
                setHasUserSelectedTab(true);
                setActiveTab('all');
                setTimelineFilter('live');
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                activeTab === 'all' && timelineFilter === 'live'
                  ? 'bg-[#FAFAFA] text-[#09090B] border-transparent font-semibold'
                  : 'bg-[#0B0D12] text-zinc-400 hover:text-white border-white/[0.08]'
              }`}
            >
              Live &amp; Open ({competitionHackathons.filter((h) => !isPastEvent(h)).length})
            </button>

            <button
              type="button"
              onClick={() => {
                setHasUserSelectedTab(true);
                setActiveTab('private');
                setTimelineFilter('live');
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border flex items-center gap-1.5 ${
                activeTab === 'private'
                  ? 'bg-[#FAFAFA] text-[#09090B] border-transparent font-semibold'
                  : 'bg-[#0B0D12] text-zinc-400 hover:text-white border-white/[0.08]'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>Private ({privateHackathons.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setHasUserSelectedTab(true);
                setActiveTab('my-events');
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border flex items-center gap-1.5 ${
                activeTab === 'my-events'
                  ? 'bg-[#FAFAFA] text-[#09090B] border-transparent font-semibold'
                  : 'bg-[#0B0D12] text-zinc-400 hover:text-white border-white/[0.08]'
              }`}
            >
              <Users className="w-3 h-3" />
              <span>Enrolled ({enrolledIds.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setHasUserSelectedTab(true);
                setActiveTab('saved');
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border flex items-center gap-1.5 ${
                activeTab === 'saved'
                  ? 'bg-[#FAFAFA] text-[#09090B] border-transparent font-semibold'
                  : 'bg-[#0B0D12] text-zinc-400 hover:text-white border-white/[0.08]'
              }`}
            >
              <Bookmark className="w-3 h-3" />
              <span>Saved ({savedIds.length})</span>
            </button>

            {corporateHackathons.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHasUserSelectedTab(true);
                  setActiveTab('corporate');
                  const hasLiveSponsored = corporateHackathons.some((h) => !isPastEvent(h));
                  setTimelineFilter(hasLiveSponsored ? 'live' : 'past');
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border flex items-center gap-1.5 ${
                  activeTab === 'corporate'
                    ? 'bg-[#FAFAFA] text-[#09090B] border-transparent font-semibold'
                    : 'bg-[#0B0D12] text-zinc-300 hover:text-white border-white/[0.12]'
                }`}
              >
                <Zap className="w-3 h-3 text-emerald-400" />
                <span>Sponsored ({corporateHackathons.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setHasUserSelectedTab(true);
                setTimelineFilter((prev) => (prev === 'past' ? 'live' : 'past'));
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                timelineFilter === 'past'
                  ? 'bg-[#FAFAFA] text-[#09090B] border-transparent font-semibold'
                  : 'bg-[#0B0D12] text-zinc-400 hover:text-white border-white/[0.08]'
              }`}
            >
              Past ({pastCount})
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search events..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/25"
              />
            </div>

            <select
              aria-label="Filter by format"
              value={selectedMode}
              onChange={(e) => setSelectedMode(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs text-zinc-300 focus:outline-none cursor-pointer"
            >
              <option value="All">Format: All</option>
              <option value="Online">Online</option>
              <option value="In-Person">In-Person</option>
              <option value="Hybrid">Hybrid</option>
            </select>

            {availableThemes.length > 0 && (
              <select
                aria-label="Filter by theme"
                value={selectedTheme}
                onChange={(e) => setSelectedTheme(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs text-zinc-300 focus:outline-none cursor-pointer max-w-[160px]"
              >
                <option value="All">Domain: All</option>
                {availableThemes.map((th) => (
                  <option key={th} value={th}>
                    {th}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Perforated Competition Passes Deck */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, n) => (
              <HackathonCardSkeleton key={n} />
            ))}
          </div>
        ) : filteredHackathons.length > 0 ? (
          passHackathons.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {passHackathons.map((hackathon, idx) => (
                <div
                  key={hackathon.id}
                  className="blur-to-focus-card h-full"
                  style={{ animationDelay: `${Math.min(idx * 35, 350)}ms` }}
                >
                  <HackathonStagePassCard
                    hackathon={hackathon}
                    index={idx}
                    isSaved={savedIds.includes(hackathon.id)}
                    isEnrolled={
                      enrolledIds.includes(hackathon.id) &&
                      hackathon.creator_id !== user?.id
                    }
                    onToggleSave={handleToggleSave}
                  />
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="p-12 rounded-3xl bg-[#0B0D12] border border-white/[0.08] text-center space-y-4 my-4 max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/[0.1] flex items-center justify-center mx-auto text-zinc-300">
              {myHostedHackathons.length > 0 && activeTab === 'all' ? (
                <GraduationCap className="w-6 h-6" />
              ) : activeTab === 'private' ? (
                <Lock className="w-6 h-6" />
              ) : (
                <Trophy className="w-6 h-6" />
              )}
            </div>
            <h3 className="text-base font-semibold text-white">
              {myHostedHackathons.length > 0 && activeTab === 'all'
                ? 'Your Hosted Hackathon is Live on Campus'
                : activeTab === 'corporate'
                ? 'No Sponsored Hackathons Found'
                : activeTab === 'private'
                ? 'No Private Campus Hackathons Found'
                : activeTab === 'my-events'
                ? "You Haven't Enrolled in Any Hackathons Yet"
                : 'No Matching Hackathons Found'}
            </h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
              {searchQuery || selectedMode !== 'All' || selectedTheme !== 'All' || onlyOpen
                ? 'Try clearing your search or format filters to see all available passes.'
                : activeTab === 'private'
                ? 'Use a private campus passcode link from your organizer to enter restricted events.'
                : 'Upcoming collegiate hackathons and corporate challenges will appear here.'}
            </p>
            {(searchQuery || selectedMode !== 'All' || selectedTheme !== 'All' || onlyOpen) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedMode('All');
                  setSelectedTheme('All');
                  setOnlyOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        )}

        {/* Create / Host Hackathon Modal */}
        <CreateHackathonModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={(newHack) => {
            setHackathons((prev) => [newHack, ...prev]);
          }}
        />
      </div>
    </div>
  );
}
