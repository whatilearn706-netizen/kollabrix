'use client';

import React from 'react';
import { Project } from '@/types/database';
import { Search, X } from 'lucide-react';

export interface RoleBucket {
  id: string;
  label: string;
  count: number;
}

export interface TeammatesMatchRailProps {
  selectedProjectId: string;
  userProjects: Project[];
  onSelectProject: (projectId: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  roleBuckets: RoleBucket[];
  selectedRoleGroup: string;
  onSelectRoleGroup: (group: string) => void;
  verifiedOnly: boolean;
  onToggleVerifiedOnly: () => void;
}

/**
 * Simplified 3-section sticky Match Controls rail replacing cluttered dual top boxes.
 */
export function TeammatesMatchRail({
  selectedProjectId,
  userProjects,
  onSelectProject,
  searchQuery,
  onSearchChange,
  roleBuckets,
  selectedRoleGroup,
  onSelectRoleGroup,
  verifiedOnly,
  onToggleVerifiedOnly,
}: TeammatesMatchRailProps) {
  return (
    <aside className="rounded-3xl bg-[#0B0D12] border border-white/[0.08] p-5 sm:p-6 space-y-6 lg:sticky lg:top-24 shadow-2xl">
      {/* Section 1: Single Clean Target Selector */}
      <div className="space-y-2.5">
        <label
          htmlFor="teammates-target-project"
          className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 block"
        >
          Matching For
        </label>
        <select
          id="teammates-target-project"
          value={selectedProjectId}
          onChange={(e) => onSelectProject(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#050608] border border-white/[0.1] text-xs sm:text-sm font-medium text-white focus:outline-none focus:border-white/30 cursor-pointer"
        >
          <option value="peer">Anyone on Campus</option>
          {userProjects.map((proj) => (
            <option key={proj.id} value={proj.id}>
              {proj.title}
            </option>
          ))}
        </select>
      </div>

      {/* Roomy Search Box */}
      <div className="relative pt-1 border-t border-white/[0.06]">
        <div className="relative mt-5">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, skill, or college..."
            className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-[#050608] border border-white/[0.09] text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white p-1 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Section 2: Spacious Role List */}
      <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
        <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 pt-2">
          Role
        </div>
        <div className="space-y-1">
          {roleBuckets.map((bucket) => {
            const active = selectedRoleGroup === bucket.id;
            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => onSelectRoleGroup(bucket.id)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm flex items-center justify-between transition-all cursor-pointer ${
                  active
                    ? 'bg-[#FAFAFA] text-[#09090B] font-semibold'
                    : 'text-zinc-300 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <span>{bucket.label}</span>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    active ? 'text-zinc-600' : 'text-zinc-500'
                  }`}
                >
                  {bucket.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 3: Clean Verified Campus Only Toggle */}
      <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between gap-3">
        <span className="text-xs sm:text-sm text-zinc-300 font-medium">
          Verified Campus Only
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={verifiedOnly}
          onClick={onToggleVerifiedOnly}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
            verifiedOnly ? 'bg-emerald-400/90' : 'bg-white/[0.12]'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-[#09090B] transition-transform ${
              verifiedOnly ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </aside>
  );
}
