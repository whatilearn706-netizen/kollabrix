'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  ProjectCategory,
  ProjectDifficulty,
  ProjectFilterOptions,
  ProjectStatus,
} from '@/types/database';
import { Search, SlidersHorizontal, X } from 'lucide-react';

interface DockCategoryOption {
  label: string;
  value: ProjectCategory | 'All';
}

const DEFAULT_DOCK_CATEGORIES: DockCategoryOption[] = [
  { label: 'AI / ML', value: 'AI/ML' },
  { label: 'Web', value: 'Web Development' },
  { label: 'Robotics', value: 'IoT/Hardware' },
  { label: 'DevTools', value: 'Developer Tools' },
  { label: 'Mobile', value: 'Mobile Apps' },
  { label: 'Social', value: 'Social Impact' },
];

const DIFFICULTIES: (ProjectDifficulty | 'All')[] = ['All', 'Beginner', 'Intermediate', 'Advanced'];
const STATUSES: (ProjectStatus | 'All')[] = ['All', 'Recruiting', 'In Progress', 'Completed'];

export interface ExploreCommandDockProps {
  filters: ProjectFilterOptions;
  onChange: (next: ProjectFilterOptions) => void;
  onClear: () => void;
  availableSkills?: string[];
  availableCategories?: string[];
  totalResults: number;
}

/**
 * Unified Raycast/Linear-style command search dock with inline category switches and advanced drawer.
 */
export function ExploreCommandDock({
  filters,
  onChange,
  onClear,
  availableSkills = ['React', 'Python', 'TypeScript', 'PyTorch', 'UI/UX', 'Node.js', 'Next.js', 'Flutter'],
  availableCategories,
  totalResults,
}: ExploreCommandDockProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  const categories = React.useMemo<DockCategoryOption[]>(() => {
    if (!availableCategories || availableCategories.length === 0) {
      return DEFAULT_DOCK_CATEGORIES;
    }
    const shortLabels: Record<string, string> = {
      'AI/ML': 'AI / ML',
      'Web Development': 'Web',
      'IoT/Hardware': 'Robotics',
      'Developer Tools': 'DevTools',
      'Mobile Apps': 'Mobile',
      'Social Impact': 'Social',
    };
    return availableCategories
      .filter((c) => c !== 'All')
      .map((c) => ({ label: shortLabels[c] || c, value: c as ProjectCategory }));
  }, [availableCategories]);

  const extraFilterCount =
    (filters.difficulty && filters.difficulty !== 'All' ? 1 : 0) +
    (filters.skill ? 1 : 0) +
    (filters.technology ? 1 : 0);

  const isAllClean =
    (!filters.category || filters.category === 'All') &&
    (!filters.status || filters.status === 'All');

  return (
    <div className="space-y-3">
      {/* Main Unified Glass Command Dock */}
      <div className="rounded-2xl bg-[#0B0D12] border border-white/[0.08] p-1.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-2 shadow-xl">
        {/* Search Input Zone */}
        <div className="relative flex-1 flex items-center min-w-0">
          <Search className="w-4 h-4 text-zinc-500 ml-3 shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            value={filters.search || ''}
            onChange={(e) => onChange({ ...filters, search: e.target.value, page: 1 })}
            placeholder="Search stacks, open roles, colleges, or keywords..."
            className="w-full bg-transparent pl-3 pr-20 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none"
          />
          <div className="absolute right-2 flex items-center gap-1.5">
            {filters.search && (
              <button
                type="button"
                onClick={() => onChange({ ...filters, search: '', page: 1 })}
                className="p-1 text-zinc-500 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[10px] font-mono text-zinc-400">
              ⌘K
            </kbd>
          </div>
        </div>

        <div className="hidden lg:block w-px h-6 bg-white/[0.08]" />

        {/* Inline Category & Recruiting Chips + Advanced Filters Trigger */}
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-1 lg:px-0.5 py-0.5">
          <button
            type="button"
            onClick={() => onChange({ ...filters, category: 'All', status: 'All', page: 1 })}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              isAllClean
                ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <span>All</span>
            <span className={`text-[10px] font-mono tabular-nums ${isAllClean ? 'text-zinc-600' : 'text-zinc-500'}`}>
              {totalResults}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChange({
                ...filters,
                status: filters.status === 'Recruiting' ? 'All' : 'Recruiting',
                page: 1,
              })
            }
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              filters.status === 'Recruiting'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>Recruiting</span>
          </button>

          {categories.map((cat) => {
            const active = filters.category === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() =>
                  onChange({
                    ...filters,
                    category: active ? 'All' : cat.value,
                    page: 1,
                  })
                }
                className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-white/[0.12] text-white border border-white/[0.15]'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                {cat.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 border ${
              drawerOpen || extraFilterCount > 0
                ? 'bg-white/[0.1] text-white border-white/[0.18]'
                : 'bg-white/[0.03] text-zinc-400 hover:text-white border-white/[0.08]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {extraFilterCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#FAFAFA] text-[#09090B] text-[10px] font-bold">
                {extraFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Expandable Secondary Filters Drawer */}
      {drawerOpen && (
        <div className="rounded-2xl bg-[#0B0D12] border border-white/[0.08] p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Lifecycle Status */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 block">
                Build Stage
              </label>
              <div className="flex flex-wrap gap-1.5">
                {STATUSES.map((st) => {
                  const active = (filters.status || 'All') === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onChange({ ...filters, status: st, page: 1 })}
                      className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer transition-colors border ${
                        active
                          ? 'bg-[#FAFAFA] text-[#09090B] border-white font-semibold'
                          : 'bg-white/[0.03] text-zinc-400 hover:text-white border-white/[0.08]'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Difficulty */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 block">
                Complexity
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DIFFICULTIES.map((diff) => {
                  const active = (filters.difficulty || 'All') === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => onChange({ ...filters, difficulty: diff, page: 1 })}
                      className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer transition-colors border ${
                        active
                          ? 'bg-[#FAFAFA] text-[#09090B] border-white font-semibold'
                          : 'bg-white/[0.03] text-zinc-400 hover:text-white border-white/[0.08]'
                      }`}
                    >
                      {diff}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Popular Skills */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Skill Focus
                </label>
                {(extraFilterCount > 0 || filters.status !== 'All' || filters.category !== 'All' || filters.search) && (
                  <button
                    type="button"
                    onClick={onClear}
                    className="text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                  >
                    Reset all
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableSkills.slice(0, 8).map((skill) => {
                  const active = filters.skill === skill;
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() =>
                        onChange({ ...filters, skill: active ? undefined : skill, page: 1 })
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer transition-colors border ${
                        active
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                          : 'bg-white/[0.03] text-zinc-400 hover:text-white border-white/[0.08]'
                      }`}
                    >
                      {skill}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
