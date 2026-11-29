export type BountyMetric =
  | 'matches'
  | 'wins'
  | 'fast_wins'
  | 'streak'
  | 'clean_sweeps'
  | 'bug_hunt'
  | 'web_clash'
  | 'blitz';

export interface ArenaBountyDef {
  id: string;
  title: string;
  metric: BountyMetric;
  target: number;
  reward: string;
  rewardKbits: number;
  rewardShards: number;
}

const TEMPLATES: Array<{
  titleFn: (n: number) => string;
  metric: BountyMetric;
  targets: number[];
  kbitsPerUnit: number;
  shardsOnTarget?: (n: number) => number;
}> = [
  {
    titleFn: (n) => `Play ${n} Arena Match${n > 1 ? 'es' : ''}`,
    metric: 'matches',
    targets: [1, 2, 3, 4, 5, 6, 7, 8, 10, 12],
    kbitsPerUnit: 60,
  },
  {
    titleFn: (n) => `Win ${n} Arena Duel${n > 1 ? 's' : ''}`,
    metric: 'wins',
    targets: [1, 2, 3, 4, 5, 6, 7, 8],
    kbitsPerUnit: 110,
    shardsOnTarget: (n) => (n >= 3 ? 1 : 0),
  },
  {
    titleFn: (n) => `Win ${n} Match${n > 1 ? 'es' : ''} Under 50% Time`,
    metric: 'fast_wins',
    targets: [1, 2, 3, 4, 5],
    kbitsPerUnit: 140,
    shardsOnTarget: (n) => (n >= 2 ? 1 : 0),
  },
  {
    titleFn: (n) => `Hold a ${n}-Win Streak`,
    metric: 'streak',
    targets: [2, 3, 4, 5, 6],
    kbitsPerUnit: 90,
    shardsOnTarget: (n) => Math.max(1, Math.floor(n / 2)),
  },
  {
    titleFn: (n) => `Get ${n} Clean Sweep${n > 1 ? 's' : ''} (All Tests)`,
    metric: 'clean_sweeps',
    targets: [1, 2, 3, 4, 5],
    kbitsPerUnit: 130,
  },
  {
    titleFn: (n) => `Play ${n} 1v1 Blitz Duel${n > 1 ? 's' : ''}`,
    metric: 'blitz',
    targets: [1, 2, 3, 4, 5, 6],
    kbitsPerUnit: 75,
  },
  {
    titleFn: (n) => `Play ${n} Bug Hunt Sprint${n > 1 ? 's' : ''}`,
    metric: 'bug_hunt',
    targets: [1, 2, 3, 4, 5],
    kbitsPerUnit: 85,
  },
  {
    titleFn: (n) => `Play ${n} Web Pixel Clash${n > 1 ? 'es' : ''}`,
    metric: 'web_clash',
    targets: [1, 2, 3, 4, 5],
    kbitsPerUnit: 90,
  },
];

const FLAVOR_PREFIXES = [
  'Daily Grind:',
  'Speedrun:',
  'Proving Grounds:',
  'Clutch:',
  'Rival Hunt:',
  'Arena Rush:',
  'Code Clash:',
  'Warrior Trial:',
  'Apex Push:',
  'Squad Warmup:',
];

function buildHundredBounties(): ArenaBountyDef[] {
  const list: ArenaBountyDef[] = [];
  let idx = 1;

  for (let round = 0; list.length < 100; round++) {
    for (const tpl of TEMPLATES) {
      for (const target of tpl.targets) {
        if (list.length >= 100) break;
        const prefix = round === 0 ? '' : `${FLAVOR_PREFIXES[(idx + round) % FLAVOR_PREFIXES.length]} `;
        const shards = tpl.shardsOnTarget ? tpl.shardsOnTarget(target) : 0;
        const kbits = Math.round(target * tpl.kbitsPerUnit + (round % 3) * 20);
        const reward =
          shards > 0 ? `+${shards} SHARD${shards > 1 ? 'S' : ''}` : `+${kbits} K-BITS`;
        list.push({
          id: `bounty-${String(idx).padStart(3, '0')}`,
          title: `${prefix}${tpl.titleFn(target)}`,
          metric: tpl.metric,
          target,
          reward,
          rewardKbits: shards > 0 ? 0 : kbits,
          rewardShards: shards,
        });
        idx += 1;
      }
    }
  }
  return list;
}

export const ARENA_BOUNTY_CATALOG: ArenaBountyDef[] = buildHundredBounties();

function hashDateString(dateStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Returns today's YYYY-MM-DD in IST/UTC consistently.
 */
export function getArenaDateKey(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return now.toISOString().slice(0, 10);
}

/**
 * Deterministically picks 1..5 bounties (e.g. 2, 4, 1, 5) for a given YYYY-MM-DD date
 * so EVERY user sees the exact same bounties on that day.
 * Admin overrides for that date take precedence (capped at 5).
 */
export function getBountiesForDate(
  dateStr: string,
  adminOverrides?: Record<string, string[]>
): { bounties: ArenaBountyDef[]; isOverridden: boolean } {
  const overrideIds = adminOverrides?.[dateStr];
  if (Array.isArray(overrideIds) && overrideIds.length > 0) {
    const picked = overrideIds
      .map((id) => ARENA_BOUNTY_CATALOG.find((b) => b.id === id))
      .filter((b): b is ArenaBountyDef => Boolean(b))
      .slice(0, 5);
    if (picked.length > 0) {
      return { bounties: picked, isOverridden: true };
    }
  }

  const seed = hashDateString(dateStr);
  // Daily count varies between 1 and 5 (never more than 5): e.g. 2, 4, 1, 5, 3
  const DAILY_COUNTS = [2, 4, 1, 5, 3];
  const count = DAILY_COUNTS[seed % DAILY_COUNTS.length] || 3;

  const picked: ArenaBountyDef[] = [];
  const usedIdx = new Set<number>();
  let cursor = seed;
  while (picked.length < count) {
    cursor = (Math.imul(cursor, 1664525) + 1013904223) >>> 0;
    const idx = cursor % ARENA_BOUNTY_CATALOG.length;
    if (!usedIdx.has(idx)) {
      usedIdx.add(idx);
      picked.push(ARENA_BOUNTY_CATALOG[idx]);
    }
  }

  return { bounties: picked, isOverridden: false };
}
