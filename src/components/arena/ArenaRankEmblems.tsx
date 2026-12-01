'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Crosshair, Play } from 'lucide-react';
import { getArenaDateKey } from '@/lib/arena/bountyCatalog';

export interface DivisionProgressInfo {
  divisionLabel: string;
  tierKey: 'bronze' | 'silver' | 'gold' | 'diamond' | 'master' | 'grandmaster';
  nextDivisionLabel: string | null;
  eloToNext: number;
  progressPct: number;
}

/**
 * Computes exact ranked division name, bracket boundaries, and progress toward next tier.
 */
export function getDivisionInfo(rawElo: number): DivisionProgressInfo {
  const elo = Math.max(0, Math.round(rawElo || 800));

  const brackets: Array<{
    min: number;
    max: number;
    label: string;
    tierKey: DivisionProgressInfo['tierKey'];
    nextLabel: string | null;
  }> = [
    { min: 0, max: 925, label: 'BRONZE I', tierKey: 'bronze', nextLabel: 'BRONZE II' },
    { min: 925, max: 1050, label: 'BRONZE II', tierKey: 'bronze', nextLabel: 'SILVER I' },
    { min: 1050, max: 1175, label: 'SILVER I', tierKey: 'silver', nextLabel: 'SILVER II' },
    { min: 1175, max: 1300, label: 'SILVER II', tierKey: 'silver', nextLabel: 'GOLD I' },
    { min: 1300, max: 1400, label: 'GOLD I', tierKey: 'gold', nextLabel: 'GOLD II' },
    { min: 1400, max: 1500, label: 'GOLD II', tierKey: 'gold', nextLabel: 'DIAMOND' },
    { min: 1500, max: 1800, label: 'DIAMOND', tierKey: 'diamond', nextLabel: 'MASTER' },
    { min: 1800, max: 2000, label: 'MASTER', tierKey: 'master', nextLabel: 'GRANDMASTER' },
    { min: 2000, max: 3000, label: 'GRANDMASTER', tierKey: 'grandmaster', nextLabel: null },
  ];

  const cur =
    brackets.find((b) => elo >= b.min && elo < b.max) || brackets[brackets.length - 1];
  const span = Math.max(1, cur.max - cur.min);
  const progressPct = cur.nextLabel
    ? Math.max(4, Math.min(100, Math.round(((elo - cur.min) / span) * 100)))
    : 100;
  const eloToNext = cur.nextLabel ? Math.max(1, cur.max - elo) : 0;

  return {
    divisionLabel: cur.label,
    tierKey: cur.tierKey,
    nextDivisionLabel: cur.nextLabel,
    eloToNext,
    progressPct,
  };
}

/**
 * Crafted metallic SVG rank shield emblem — zero Unicode emojis.
 */
export function RankShieldEmblem({
  tierKey,
  className = 'w-6 h-6',
}: {
  tierKey: DivisionProgressInfo['tierKey'];
  className?: string;
}) {
  const palette: Record<
    DivisionProgressInfo['tierKey'],
    { rim: string; mid: string; core: string; highlight: string }
  > = {
    bronze: { rim: '#9A633A', mid: '#C48352', core: '#241710', highlight: '#F3C79E' },
    silver: { rim: '#64748B', mid: '#CBD5E1', core: '#111827', highlight: '#F8FAFC' },
    gold: { rim: '#B45309', mid: '#F59E0B', core: '#1E1608', highlight: '#FEF08A' },
    diamond: { rim: '#0284C7', mid: '#38BDF8', core: '#081829', highlight: '#E0F2FE' },
    master: { rim: '#2563EB', mid: '#60A5FA', core: '#0B132B', highlight: '#DBEAFE' },
    grandmaster: { rim: '#0EA5E9', mid: '#7DD3FC', core: '#061121', highlight: '#FFFFFF' },
  };

  const p = palette[tierKey];
  const gradId = `shield-${tierKey}`;

  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.highlight} />
          <stop offset="45%" stopColor={p.mid} />
          <stop offset="100%" stopColor={p.rim} />
        </linearGradient>
      </defs>
      <path
        d="M16 2.5L27 6.5V15.2C27 21.8 22.3 26.8 16 29.5C9.7 26.8 5 21.8 5 15.2V6.5L16 2.5Z"
        fill={p.core}
        stroke={`url(#${gradId})`}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M16 6.2L23 8.8V14.9C23 19.6 19.9 23.1 16 25.1C12.1 23.1 9 19.6 9 14.9V8.8L16 6.2Z"
        stroke={p.mid}
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <path
        d="M16 9.5L19.6 15L16 20.5L12.4 15L16 9.5Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

/**
 * Custom sharp vector streak mark — replaces generic flame emojis.
 */
export function StreakVectorIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M11.5 2L4.5 11H10L8.5 18L15.5 9H10L11.5 2Z"
        fill="#38BDF8"
        stroke="#BAE6FD"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface CodeToken {
  text: string;
  color: string;
}

interface DailySnippet {
  id: string;
  file: string;
  language: string;
  title: string;
  hint: string;
  bugLine: number; // 1-based
  explanation: string;
  lines: CodeToken[][];
}

const DAILY_PUZZLE_ROTATION: DailySnippet[] = [
  {
    id: 'dp-sliding-window',
    file: 'max_window.py',
    language: 'PYTHON',
    title: 'Fix sliding window off-by-one eviction',
    hint: 'Click the line that leaks the old element',
    bugLine: 5,
    explanation: 'Line 5 reads nums[i - k + 1] instead of evicting nums[i - k].',
    lines: [
      [
        { text: 'def ', color: '#7DD3FC' },
        { text: 'max_window', color: '#F8FAFC' },
        { text: '(nums, k):', color: '#94A3B8' },
      ],
      [
        { text: '  win = ', color: '#E2E8F0' },
        { text: 'sum', color: '#38BDF8' },
        { text: '(nums[:k])', color: '#CBD5E1' },
      ],
      [
        { text: '  best = win', color: '#E2E8F0' },
      ],
      [
        { text: '  for ', color: '#7DD3FC' },
        { text: 'i ', color: '#E2E8F0' },
        { text: 'in ', color: '#7DD3FC' },
        { text: 'range', color: '#38BDF8' },
        { text: '(k, len(nums)):', color: '#CBD5E1' },
      ],
      [
        { text: '    win += nums[i] - nums[i - k + 1]', color: '#F8FAFC' },
      ],
      [
        { text: '    best = max(best, win)', color: '#94A3B8' },
      ],
    ],
  },
  {
    id: 'dp-bsearch-bound',
    file: 'binary_search.ts',
    language: 'TYPESCRIPT',
    title: 'Prevent infinite loop on 2-element midpoint',
    hint: 'Click the midpoint update line that stalls',
    bugLine: 5,
    explanation: 'Line 5 sets l = mid without + 1, stalling when r = l + 1.',
    lines: [
      [
        { text: 'function ', color: '#7DD3FC' },
        { text: 'lowerBound', color: '#F8FAFC' },
        { text: '(arr: number[], x: number) {', color: '#94A3B8' },
      ],
      [
        { text: '  let ', color: '#7DD3FC' },
        { text: 'l = ', color: '#E2E8F0' },
        { text: '0', color: '#38BDF8' },
        { text: ', r = arr.length - ', color: '#94A3B8' },
        { text: '1', color: '#38BDF8' },
        { text: ';', color: '#94A3B8' },
      ],
      [
        { text: '  while ', color: '#7DD3FC' },
        { text: '(l < r) {', color: '#CBD5E1' },
      ],
      [
        { text: '    const ', color: '#7DD3FC' },
        { text: 'mid = (l + r) >> ', color: '#E2E8F0' },
        { text: '1', color: '#38BDF8' },
        { text: ';', color: '#94A3B8' },
      ],
      [
        { text: '    if (arr[mid] < x) l = mid; else r = mid;', color: '#F8FAFC' },
      ],
      [
        { text: '  } return l;', color: '#94A3B8' },
      ],
    ],
  },
  {
    id: 'dp-mutable-default',
    file: 'batch_queue.py',
    language: 'PYTHON',
    title: 'Isolate shared mutable default state',
    hint: 'Click the signature sharing state across calls',
    bugLine: 1,
    explanation: 'Line 1 shares one `buf=[]` list instance across every call.',
    lines: [
      [
        { text: 'def ', color: '#7DD3FC' },
        { text: 'enqueue_job', color: '#F8FAFC' },
        { text: '(job_id, buf=[]):', color: '#38BDF8' },
      ],
      [
        { text: '  buf.append(job_id)', color: '#E2E8F0' },
      ],
      [
        { text: '  if ', color: '#7DD3FC' },
        { text: 'len(buf) > ', color: '#CBD5E1' },
        { text: '32', color: '#38BDF8' },
        { text: ':', color: '#94A3B8' },
      ],
      [
        { text: '    return ', color: '#7DD3FC' },
        { text: 'buf[-32:]', color: '#E2E8F0' },
      ],
      [
        { text: '  return ', color: '#7DD3FC' },
        { text: 'buf', color: '#CBD5E1' },
      ],
    ],
  },
  {
    id: 'dp-two-sum-self',
    file: 'two_sum.js',
    language: 'JAVASCRIPT',
    title: 'Fix duplicate self-index match bug',
    hint: 'Click the lookup line reusing the current index',
    bugLine: 4,
    explanation: 'Line 4 inserts i before checking complement, allowing self-reuse.',
    lines: [
      [
        { text: 'function ', color: '#7DD3FC' },
        { text: 'twoSum', color: '#F8FAFC' },
        { text: '(nums, target) {', color: '#94A3B8' },
      ],
      [
        { text: '  const ', color: '#7DD3FC' },
        { text: 'seen = ', color: '#E2E8F0' },
        { text: 'new ', color: '#7DD3FC' },
        { text: 'Map', color: '#38BDF8' },
        { text: '();', color: '#94A3B8' },
      ],
      [
        { text: '  for ', color: '#7DD3FC' },
        { text: '(let i = 0; i < nums.length; i++) {', color: '#CBD5E1' },
      ],
      [
        { text: '    seen.set(nums[i], i);', color: '#F8FAFC' },
      ],
      [
        { text: '    if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];', color: '#E2E8F0' },
      ],
      [
        { text: '  }', color: '#94A3B8' },
      ],
    ],
  },
];

function getTodayPuzzle(): DailySnippet {
  const key = getArenaDateKey();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return DAILY_PUZZLE_ROTATION[hash % DAILY_PUZZLE_ROTATION.length];
}

interface DailyCodePuzzleStageProps {
  selectedMins: number;
  onOpenChallenges: () => void;
  onLaunchBugHunt: () => void;
}

/**
 * Interactive Daily Code Puzzle micro-stage with Monaco-grade obsidian syntax tokens.
 */
export function DailyCodePuzzleStage({
  selectedMins,
  onOpenChallenges,
  onLaunchBugHunt,
}: DailyCodePuzzleStageProps) {
  const puzzle = useMemo(() => getTodayPuzzle(), []);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const solvedInline = selectedLine === puzzle.bugLine;

  return (
    <div className="lg:col-span-5 rounded-xl bg-[#0B0F18] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] p-5 min-[1400px]:p-6 flex flex-col justify-between gap-3.5 min-[1400px]:gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Crosshair className="w-4 h-4 text-[#38BDF8] shrink-0" />
          <h2
            className="text-sm font-bold text-white tracking-tight truncate"
            style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
          >
            Daily Code Trial
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0 font-mono text-[10px]">
          <span className="text-slate-400 tracking-wider">{puzzle.language}</span>
          <span className="text-slate-600">·</span>
          <span className="text-[#38BDF8] font-bold">+25 XP</span>
        </div>
      </div>

      {/* VS Code / Obsidian Micro-Stage */}
      <div className="flex-1 flex flex-col justify-between rounded-lg bg-[#070A10] border border-white/[0.08] overflow-hidden">
        <div className="px-3.5 py-2 border-b border-white/[0.06] bg-[#090D16] flex items-center justify-between font-mono text-[11px]">
          <span className="text-slate-300 font-semibold">{puzzle.file}</span>
          <span className="text-[10px] text-slate-500">
            {solvedInline ? 'FAULT ISOLATED' : 'CLICK BUG LINE'}
          </span>
        </div>

        <div className="py-2 font-mono text-[11.5px] leading-[1.65]">
          {puzzle.lines.map((tokens, idx) => {
            const lineNum = idx + 1;
            const isPicked = selectedLine === lineNum;
            const isCorrectPick = isPicked && lineNum === puzzle.bugLine;
            const isWrongPick = isPicked && lineNum !== puzzle.bugLine;

            return (
              <button
                key={lineNum}
                type="button"
                onClick={() => setSelectedLine(lineNum)}
                className={`w-full px-3.5 py-0.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  isCorrectPick
                    ? 'bg-[#38BDF8]/12 border-l-2 border-[#38BDF8]'
                    : isWrongPick
                      ? 'bg-rose-500/10 border-l-2 border-rose-400/70'
                      : 'hover:bg-white/[0.03] border-l-2 border-transparent'
                }`}
              >
                <span className="w-4 text-right text-slate-600 select-none shrink-0">
                  {lineNum}
                </span>
                <span className="truncate">
                  {tokens.map((tok, tIdx) => (
                    <span key={tIdx} style={{ color: tok.color }}>
                      {tok.text}
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 text-slate-300 truncate">
          {solvedInline ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
              <span className="text-[#BAE6FD] truncate">{puzzle.explanation}</span>
            </>
          ) : selectedLine !== null ? (
            <span className="text-slate-400 truncate">
              Line {selectedLine} looks safe — inspect the loop logic.
            </span>
          ) : (
            <span className="text-slate-400 truncate">{puzzle.title}</span>
          )}
        </span>
        <span className="inline-flex items-center gap-1 text-slate-400 font-mono text-[11px] shrink-0">
          <Clock className="w-3 h-3 text-[#38BDF8]" />
          <span>{selectedMins}m</span>
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onLaunchBugHunt}
          className="py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] border-b-[3px] border-[#1D4ED8] active:translate-y-[2px] active:border-b-0 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Enter Bug Hunt</span>
        </button>

        <button
          type="button"
          onClick={onOpenChallenges}
          className="py-2.5 rounded-lg bg-[#141A26] hover:bg-[#1A2233] border border-white/[0.1] border-b-[2px] border-b-black/60 active:translate-y-[1px] text-xs font-semibold text-slate-200 inline-flex items-center justify-center transition-all cursor-pointer"
        >
          <span>Daily Bounties</span>
        </button>
      </div>
    </div>
  );
}
