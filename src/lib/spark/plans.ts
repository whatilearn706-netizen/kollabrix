import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, DEFAULT_SUPABASE_URL } from '@/lib/supabase/isConfigured';
import { DEFAULT_SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/serviceKey';

export type KaPlanId =
  | 'free'
  | 'hackathon_pass'
  | 'pro_monthly'
  | 'pro_semester'
  | 'refill_10'
  | 'refill_25'
  | 'refill_60';
export type KaQuotaContext = 'general' | 'code' | 'dsa' | 'hackathon';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface KaPlanDefinition {
  id: KaPlanId;
  name: string;
  tagline: string;
  priceInr: number;
  durationDays: number | null;
  badge?: string;
  hackathonOnly?: boolean;
  fastPerDay: number;
  deepPerDay: number;
  explainPerDay: number;
  canJudgeAudit: boolean;
  canSquadMatch: boolean;
  canExportPassport: boolean;
  hasPriorityBoost: boolean;
  highlights: string[];
}

export const KA_PLANS: Record<KaPlanId, KaPlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free Builder',
    tagline: 'Start learning with fast KΛ-1 intelligence',
    priceInr: 0,
    durationDays: null,
    fastPerDay: 4,
    deepPerDay: 0,
    explainPerDay: 2,
    canJudgeAudit: false,
    canSquadMatch: false,
    canExportPassport: false,
    hasPriorityBoost: false,
    highlights: [
      '4 KΛ-1 Fast queries / day',
      'Practice IDE Bug Coach hints',
      'Campus Teammates & Hackathons',
    ],
  },
  hackathon_pass: {
    id: 'hackathon_pass',
    name: 'Hackathon Sprint',
    tagline: '7-day squad & judge war room with genuine Pro reasoning',
    priceInr: 149,
    durationDays: 7,
    badge: 'POPULAR',
    hackathonOnly: false,
    fastPerDay: 30,
    deepPerDay: 12,
    explainPerDay: 4,
    canJudgeAudit: true,
    canSquadMatch: true,
    canExportPassport: false,
    hasPriorityBoost: false,
    highlights: [
      '12 Genuine Gemini Pro Reasoning Audits',
      '30 KΛ-1 Fast queries / day',
      'Full 4,096-token un-truncated code responses',
      '1-Click PDF exports for project notes',
    ],
  },
  pro_monthly: {
    id: 'pro_monthly',
    name: 'KΛ Pro Builder',
    tagline: 'Sitewide Pro intelligence for placements & major projects',
    priceInr: 350,
    durationDays: 30,
    badge: 'FEATURED',
    hackathonOnly: false,
    fastPerDay: 50,
    deepPerDay: 40,
    explainPerDay: 999,
    canJudgeAudit: true,
    canSquadMatch: true,
    canExportPassport: true,
    hasPriorityBoost: true,
    highlights: [
      '40 Genuine Gemini Pro Reasoning Audits',
      '50 KΛ-1 Fast queries / day sitewide',
      'Full 4,096-token complete code responses',
      '1-Click PDF exports + Priority Teammate Boost',
    ],
  },
  pro_semester: {
    id: 'pro_semester',
    name: 'KΛ Pro Semester',
    tagline: '6 months of uninterrupted Pro intelligence (Save 57%)',
    priceInr: 899,
    durationDays: 180,
    badge: 'BEST VALUE',
    hackathonOnly: false,
    fastPerDay: 50,
    deepPerDay: 240,
    explainPerDay: 999,
    canJudgeAudit: true,
    canSquadMatch: true,
    canExportPassport: true,
    hasPriorityBoost: true,
    highlights: [
      '240 Genuine Gemini Pro Reasoning Audits',
      '50 KΛ-1 Fast queries / day across 6 months',
      'Full 4,096-token code responses & PDF exports',
      'Covers full semester hackathons + placement OAs',
    ],
  },
  refill_10: {
    id: 'refill_10',
    name: 'Quick Sprint (+10 KΛ-Pro)',
    tagline: '10 Real KΛ-Pro Deep Audits',
    priceInr: 49,
    durationDays: 30,
    fastPerDay: 0,
    deepPerDay: 10,
    explainPerDay: 0,
    canJudgeAudit: true,
    canSquadMatch: true,
    canExportPassport: false,
    hasPriorityBoost: false,
    highlights: ['+10 Real KΛ-Pro Deep Audits', 'Valid for 30 days', 'Instant activation via UPI'],
  },
  refill_25: {
    id: 'refill_25',
    name: 'War-Room Pack (+25 KΛ-Pro)',
    tagline: '25 Real KΛ-Pro Deep Audits',
    priceInr: 119,
    durationDays: 30,
    badge: 'BEST VALUE REFILL',
    fastPerDay: 0,
    deepPerDay: 25,
    explainPerDay: 0,
    canJudgeAudit: true,
    canSquadMatch: true,
    canExportPassport: false,
    hasPriorityBoost: false,
    highlights: ['+25 Real KΛ-Pro Deep Audits', 'Valid for 30 days', 'Instant activation via UPI'],
  },
  refill_60: {
    id: 'refill_60',
    name: 'Architect Beast (+60 KΛ-Pro)',
    tagline: '60 Real KΛ-Pro Deep Audits',
    priceInr: 249,
    durationDays: 30,
    fastPerDay: 0,
    deepPerDay: 60,
    explainPerDay: 0,
    canJudgeAudit: true,
    canSquadMatch: true,
    canExportPassport: false,
    hasPriorityBoost: false,
    highlights: ['+60 Real KΛ-Pro Deep Audits', 'Valid for 30 days', 'Instant activation via UPI'],
  },
};

export interface UserPlanRecord {
  planId: KaPlanId;
  activatedAt: string;
  expiresAt: string | null;
  utrNumber?: string;
  source?: 'upi' | 'sandbox_demo' | 'admin' | 'razorpay';
  userEmail?: string;
  userName?: string;
  paymentId?: string;
  orderId?: string;
  amount?: number;
  extraProTokens?: number;
  extraEnergyPercent?: number;
}

export interface DailyUsageCounter {
  date: string;
  windowKey?: string;
  windowStartAt?: number;
  fast: number;
  generalFast?: number;
  deep: number;
  explain: number;
  energyUsed?: number;
  dailyFastDate?: string;
  dailyFastCount?: number;
}

export interface KaEntitlementSummary {
  planId: KaPlanId;
  planName: string;
  activatedAt?: string | null;
  expiresAt: string | null;
  nextResetAt?: string | null;
  isAuthenticated: boolean;
  hackathonOnly: boolean;
  fastLimit: number;
  deepLimit: number;
  explainLimit: number;
  fastRemaining: number;
  generalFastRemaining: number;
  deepRemaining: number;
  explainRemaining: number;
  energyLimit: number;
  energyRemaining: number;
  canJudgeAudit: boolean;
  canSquadMatch: boolean;
  canExportPassport: boolean;
  hasPriorityBoost: boolean;
}

const PLANS_KEY = 'ka_user_plans_v1';
const USAGE_KEY = 'ka_daily_usage_v1';

// In-memory cache kept short so same-process rapid clicks see decrements even before replication
const memPlans = new Map<string, UserPlanRecord>();
const memUsage = new Map<string, DailyUsageCounter>();

function getServiceClient() {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || DEFAULT_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createSupabaseClient(url, key, { auth: { persistSession: false } });
}

async function readSettingsMap<T>(key: string): Promise<Record<string, T>> {
  const client = getServiceClient();
  if (!client) return {};
  try {
    const { data } = await client.from('platform_settings').select('value').eq('key', key).maybeSingle();
    if (data?.value && typeof data.value === 'object' && !Array.isArray(data.value)) {
      return data.value as Record<string, T>;
    }
  } catch {}
  return {};
}

async function writeSettingsMap<T>(key: string, mapObj: Record<string, T>): Promise<void> {
  const client = getServiceClient();
  if (!client) return;
  try {
    await client
      .from('platform_settings')
      .upsert({ key, value: mapObj, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  } catch {}
}

export async function getUserActivePlan(userId: string | null): Promise<UserPlanRecord> {
  if (!userId) {
    return { planId: 'free', activatedAt: new Date().toISOString(), expiresAt: null };
  }

  const allPlans = await readSettingsMap<UserPlanRecord>(PLANS_KEY);
  const rec = allPlans[userId] || memPlans.get(userId);
  if (!rec || rec.planId === 'free') {
    return { planId: 'free', activatedAt: rec?.activatedAt || new Date().toISOString(), expiresAt: null };
  }

  if (rec.expiresAt && new Date(rec.expiresAt).getTime() <= Date.now()) {
    return {
      planId: 'free',
      activatedAt: new Date().toISOString(),
      expiresAt: null,
      extraEnergyPercent: rec.extraEnergyPercent || 0,
    };
  }

  return rec;
}

async function saveUserPlanRecord(userId: string, rec: UserPlanRecord): Promise<void> {
  memPlans.set(userId, rec);
  const allPlans = await readSettingsMap<UserPlanRecord>(PLANS_KEY);
  allPlans[userId] = rec;
  await writeSettingsMap(PLANS_KEY, allPlans);
}

export async function activateUserPlan(
  userId: string,
  planId: KaPlanId,
  opts?: {
    utrNumber?: string;
    source?: 'upi' | 'sandbox_demo' | 'admin' | 'razorpay';
    userEmail?: string;
    userName?: string;
    paymentId?: string;
    orderId?: string;
    amount?: number;
    customDays?: number;
  }
): Promise<UserPlanRecord> {
  const def = KA_PLANS[planId] || KA_PLANS.free;
  const now = new Date();
  const isRefill = planId.startsWith('refill_');
  const currentActive = await getUserActivePlan(userId);
  const extraTokens = planId === 'refill_10' ? 10 : planId === 'refill_25' ? 25 : planId === 'refill_60' ? 60 : 0;
  const extraEnergy = planId === 'refill_10' ? 35 : planId === 'refill_25' ? 90 : planId === 'refill_60' ? 180 : 0;
  const duration = typeof opts?.customDays === 'number' && opts.customDays > 0 ? opts.customDays : def.durationDays;
  const expiresAt = duration ? new Date(now.getTime() + duration * DAY_MS).toISOString() : null;

  const hasPaidActive = currentActive && currentActive.planId !== 'free' && !currentActive.planId.startsWith('refill_');

  const rec: UserPlanRecord = {
    planId: isRefill && hasPaidActive ? currentActive.planId : def.id,
    activatedAt: isRefill && hasPaidActive ? currentActive.activatedAt : now.toISOString(),
    expiresAt: isRefill && hasPaidActive ? currentActive.expiresAt : isRefill ? null : expiresAt,
    extraProTokens: (currentActive?.extraProTokens || 0) + extraTokens,
    extraEnergyPercent: (currentActive?.extraEnergyPercent || 0) + extraEnergy,
    ...(opts?.utrNumber ? { utrNumber: opts.utrNumber } : {}),
    source: opts?.source || 'sandbox_demo',
    ...(opts?.userEmail ? { userEmail: opts.userEmail } : {}),
    ...(opts?.userName ? { userName: opts.userName } : {}),
    ...(opts?.paymentId ? { paymentId: opts.paymentId } : {}),
    ...(opts?.orderId ? { orderId: opts.orderId } : {}),
    ...(typeof opts?.amount === 'number' ? { amount: opts.amount } : {}),
  };

  await saveUserPlanRecord(userId, rec);
  return rec;
}

export async function revokeUserPlan(userId: string): Promise<UserPlanRecord> {
  const rec: UserPlanRecord = {
    planId: 'free',
    activatedAt: new Date().toISOString(),
    expiresAt: null,
    source: 'admin',
  };
  memPlans.set(userId, rec);
  const allPlans = await readSettingsMap<UserPlanRecord>(PLANS_KEY);
  allPlans[userId] = rec;
  await writeSettingsMap(PLANS_KEY, allPlans);
  return rec;
}

export async function extendUserPlan(userId: string, extraDays: number): Promise<UserPlanRecord> {
  const current = await getUserActivePlan(userId);
  const baseTime = current.expiresAt ? Math.max(Date.now(), new Date(current.expiresAt).getTime()) : Date.now();
  const newExpiresAt = new Date(baseTime + extraDays * DAY_MS).toISOString();
  const rec: UserPlanRecord = {
    ...current,
    expiresAt: newExpiresAt,
  };
  memPlans.set(userId, rec);
  const allPlans = await readSettingsMap<UserPlanRecord>(PLANS_KEY);
  allPlans[userId] = rec;
  await writeSettingsMap(PLANS_KEY, allPlans);
  return rec;
}

export async function getAllUserPlans(): Promise<Record<string, UserPlanRecord>> {
  return readSettingsMap<UserPlanRecord>(PLANS_KEY);
}

function getTodayStr() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Computes exact rolling quota cycle anchored to the user's purchase timestamp (`activatedAt`).
 *  - hackathon_pass: 7-day cycle (100% for the entire 7-day sprint)
 *  - pro_monthly / pro_semester: 15-day cycle (100% every 15 days = 200%/month)
 *  - free / refill_*: 24h daily cycle
 */
function resolveRollingWindow(planRec: UserPlanRecord, stored?: DailyUsageCounter): {
  windowKey: string;
  windowStartAt: number;
  nextResetAt: string;
} {
  const now = Date.now();

  if (planRec.planId !== 'free' && !planRec.planId.startsWith('refill_') && planRec.activatedAt) {
    const anchorMs = new Date(planRec.activatedAt).getTime();
    if (Number.isFinite(anchorMs)) {
      const cycleDays =
        planRec.planId === 'hackathon_pass'
          ? 7
          : planRec.planId === 'pro_monthly' || planRec.planId === 'pro_semester'
          ? 15
          : 1;
      const cycleMs = cycleDays * DAY_MS;
      const elapsed = Math.max(0, now - anchorMs);
      const cycleIdx = Math.floor(elapsed / cycleMs);
      const cycleStartMs = anchorMs + cycleIdx * cycleMs;
      return {
        windowKey: `${planRec.planId}:${planRec.activatedAt}:${cycleIdx}`,
        windowStartAt: cycleStartMs,
        nextResetAt: new Date(cycleStartMs + cycleMs).toISOString(),
      };
    }
  }

  // Free / guest rolling 24h anchor from first usage in current window
  const existingStart = stored?.windowStartAt && Number.isFinite(stored.windowStartAt) ? stored.windowStartAt : 0;
  if (existingStart && now - existingStart < DAY_MS && (!stored?.windowKey || stored.windowKey.startsWith('free:'))) {
    return {
      windowKey: stored?.windowKey || `free:${existingStart}`,
      windowStartAt: existingStart,
      nextResetAt: new Date(existingStart + DAY_MS).toISOString(),
    };
  }

  return {
    windowKey: `free:${now}`,
    windowStartAt: now,
    nextResetAt: new Date(now + DAY_MS).toISOString(),
  };
}

function formatResetMessage(nextResetAt: string): string {
  const msLeft = Math.max(60_000, new Date(nextResetAt).getTime() - Date.now());
  const hrs = Math.floor(msLeft / 3_600_000);
  const mins = Math.floor((msLeft % 3_600_000) / 60_000);
  let timeStr = '';
  try {
    timeStr = new Date(nextResetAt).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
  } catch {}
  return `Resets in ${hrs}h ${mins}m${timeStr ? ` (at ${timeStr} IST)` : ''}`;
}

async function getUsageCounter(actorKey: string, planRec: UserPlanRecord): Promise<{
  counter: DailyUsageCounter;
  nextResetAt: string;
}> {
  const today = getTodayStr();
  const allUsage = await readSettingsMap<DailyUsageCounter>(USAGE_KEY);
  const dbEntry = allUsage[actorKey];
  const memEntry = memUsage.get(actorKey);

  // Pick whichever entry belongs to the active rolling window
  const activeWin = resolveRollingWindow(planRec, dbEntry || memEntry);

  const dbMatches =
    dbEntry &&
    (dbEntry.windowKey ? dbEntry.windowKey === activeWin.windowKey : dbEntry.date === today && planRec.planId === 'free');
  const memMatches =
    memEntry &&
    (memEntry.windowKey ? memEntry.windowKey === activeWin.windowKey : memEntry.date === today && planRec.planId === 'free');

  const dbFast = dbMatches ? Number(dbEntry.fast || 0) : 0;
  const dbGenFast = dbMatches ? Number(dbEntry.generalFast || 0) : 0;
  const dbDeep = dbMatches ? Number(dbEntry.deep || 0) : 0;
  const dbExplain = dbMatches ? Number(dbEntry.explain || 0) : 0;
  const dbEnergy = dbMatches ? Number(dbEntry.energyUsed || 0) : 0;

  const mFast = memMatches ? Number(memEntry.fast || 0) : 0;
  const mGenFast = memMatches ? Number(memEntry.generalFast || 0) : 0;
  const mDeep = memMatches ? Number(memEntry.deep || 0) : 0;
  const mExplain = memMatches ? Number(memEntry.explain || 0) : 0;
  const mEnergy = memMatches ? Number(memEntry.energyUsed || 0) : 0;

  const dbDailyFast = dbEntry?.dailyFastDate === today ? Number(dbEntry.dailyFastCount || 0) : 0;
  const mDailyFast = memEntry?.dailyFastDate === today ? Number(memEntry.dailyFastCount || 0) : 0;

  return {
    counter: {
      date: today,
      windowKey: activeWin.windowKey,
      windowStartAt: activeWin.windowStartAt,
      fast: Math.max(dbFast, mFast),
      generalFast: Math.max(dbGenFast, mGenFast),
      deep: Math.max(dbDeep, mDeep),
      explain: Math.max(dbExplain, mExplain),
      energyUsed: Math.max(dbEnergy, mEnergy),
      dailyFastDate: today,
      dailyFastCount: Math.max(dbDailyFast, mDailyFast),
    },
    nextResetAt: activeWin.nextResetAt,
  };
}

async function saveUsageCounter(actorKey: string, counter: DailyUsageCounter): Promise<void> {
  memUsage.set(actorKey, counter);
  const now = Date.now();
  const today = getTodayStr();
  const allUsage = await readSettingsMap<DailyUsageCounter>(USAGE_KEY);
  const pruned: Record<string, DailyUsageCounter> = {};
  for (const [k, v] of Object.entries(allUsage)) {
    if (!v) continue;
    const stillValid = v.windowStartAt ? now - v.windowStartAt < DAY_MS * 2 : v.date === today;
    if (stillValid) pruned[k] = v;
  }
  pruned[actorKey] = counter;
  await writeSettingsMap(USAGE_KEY, pruned);
}

export async function getKaEntitlements(
  actorKey: string,
  userId: string | null,
  usageOverride?: { counter: DailyUsageCounter; nextResetAt: string }
): Promise<KaEntitlementSummary> {
  const isAuth = Boolean(userId);
  const planRec = await getUserActivePlan(userId);
  const def = KA_PLANS[planRec.planId] || KA_PLANS.free;
  const { counter: usage, nextResetAt } = usageOverride || (await getUsageCounter(actorKey, planRec));

  const fastLimit = isAuth ? def.fastPerDay : 1;
  const deepLimit = (isAuth ? def.deepPerDay : 0) + (planRec.extraProTokens || 0);
  const explainLimit = isAuth ? def.explainPerDay : 1;
  const generalFastLimit = def.hackathonOnly ? 4 : fastLimit;
  const energyLimit = 100;
  const energyUsed = Math.max(0, Number(usage.energyUsed || 0));
  const cycleEnergyRemaining =
    def.id.startsWith('refill_') ? 0 : Math.max(0, Math.min(100, energyLimit - energyUsed));
  const extraEnergy = Math.max(0, Number(planRec.extraEnergyPercent || 0));
  const energyRemaining = cycleEnergyRemaining + extraEnergy;

  return {
    planId: def.id,
    planName: isAuth ? def.name : 'Guest Preview',
    activatedAt: planRec.activatedAt || null,
    expiresAt: planRec.expiresAt,
    nextResetAt,
    isAuthenticated: isAuth,
    hackathonOnly: Boolean(def.hackathonOnly),
    fastLimit,
    deepLimit,
    explainLimit,
    fastRemaining: Math.max(0, fastLimit - usage.fast),
    generalFastRemaining: Math.max(0, generalFastLimit - (def.hackathonOnly ? (usage.generalFast || 0) : usage.fast)),
    deepRemaining: Math.max(0, deepLimit - usage.deep),
    explainRemaining: Math.max(0, explainLimit - usage.explain),
    energyLimit,
    energyRemaining,
    canJudgeAudit: isAuth && def.canJudgeAudit,
    canSquadMatch: isAuth && def.canSquadMatch,
    canExportPassport: isAuth && def.canExportPassport,
    hasPriorityBoost: isAuth && def.hasPriorityBoost,
  };
}

export async function consumeKaChatQuota(
  actorKey: string,
  requestedTier: 'fast' | 'deep',
  userId: string | null,
  contextMode: KaQuotaContext = 'general',
  tokenCost = 1
): Promise<{
  allowed: boolean;
  effectiveTier: 'fast' | 'deep';
  tokensUsed?: number;
  requireAuth?: boolean;
  upgradeRequired?: boolean;
  recommendedPlan?: 'pro_monthly' | 'hackathon_pass';
  error?: string;
  note?: string;
  entitlements: KaEntitlementSummary;
}> {
  const safeCost = Math.max(1, Math.min(2, Math.floor(tokenCost || 1)));
  const isAuth = Boolean(userId);
  const planRec = await getUserActivePlan(userId);
  const def = KA_PLANS[planRec.planId] || KA_PLANS.free;
  const usageState = await getUsageCounter(actorKey, planRec);
  const { counter: usage, nextResetAt } = usageState;
  const resetText = formatResetMessage(nextResetAt);

  // 1. Hackathon Pass (₹149 / 7 days) Isolation:
  //    - T1-Pro & 12 quota are focused in Hackathon Studio (`contextMode === 'hackathon'`)
  //    - Outside Hackathon Studio (General, Code Sandbox, DSA), T1-Pro is blocked and T1-Go is capped at 4/day!
  if (def.hackathonOnly && contextMode !== 'hackathon') {
    if (requestedTier === 'deep') {
      return {
        allowed: false,
        effectiveTier: 'fast',
        upgradeRequired: true,
        recommendedPlan: 'pro_monthly',
        error:
          '₹149 Hackathon Sprint Pass unlocks T1-Pro inside Hackathon Studio. Switch to T1-Go (4/day) here or upgrade to T1 Pro Builder (₹350/mo) for 40 Pro Audits everywhere!',
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }

    const generalFastLimit = 4;
    const usedGen = usage.generalFast || 0;
    if (usedGen >= generalFastLimit) {
      return {
        allowed: false,
        effectiveTier: 'fast',
        upgradeRequired: true,
        recommendedPlan: 'pro_monthly',
        error: `Daily T1-Go general limit reached (${generalFastLimit}/${generalFastLimit}). ${resetText} — or upgrade to T1 Pro Builder (₹249/mo) for 30 T1-Go + 10 T1-Pro/day everywhere!`,
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }

    usage.generalFast = usedGen + 1;
    await saveUsageCounter(actorKey, usage);
    return {
      allowed: true,
      effectiveTier: 'fast',
      entitlements: await getKaEntitlements(actorKey, userId, usageState),
    };
  }

  const fastLimit = isAuth ? def.fastPerDay : 1;
  const deepLimit = (isAuth ? def.deepPerDay : 0) + (planRec.extraProTokens || 0);

  // 2. T1-Pro (`deep`) — Strict Hard Stop when 0 left (NEVER silently downgrade to T1-Go!)
  if (requestedTier === 'deep') {
    if (!isAuth) {
      return {
        allowed: false,
        effectiveTier: 'deep',
        requireAuth: true,
        error: 'Sign in free for 4 daily T1-Go messages, or unlock T1-Pro with Hackathon Pass (₹149 / 7 days).',
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }

    if (def.id === 'free') {
      return {
        allowed: false,
        effectiveTier: 'deep',
        upgradeRequired: true,
        recommendedPlan: contextMode === 'hackathon' ? 'hackathon_pass' : 'pro_monthly',
        error:
          contextMode === 'hackathon'
            ? 'T1-Pro Hackathon Studio is unlocked with Hackathon Pass (₹149 / 7 days) or T1 Pro Builder (₹350/mo).'
            : 'T1-Pro in Code Sandbox, DSA & General Chat requires T1 Pro Builder (₹350/mo).',
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }

    const remainingDeep = Math.max(0, deepLimit - usage.deep);
    if (remainingDeep >= safeCost) {
      usage.deep += safeCost;
      await saveUsageCounter(actorKey, usage);
      return {
        allowed: true,
        effectiveTier: 'deep',
        tokensUsed: safeCost,
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }

    if (remainingDeep > 0 && remainingDeep < safeCost) {
      return {
        allowed: false,
        effectiveTier: 'deep',
        upgradeRequired: def.id === 'hackathon_pass',
        recommendedPlan: def.id === 'hackathon_pass' ? 'pro_monthly' : undefined,
        error: `This deep multi-link scan requires ${safeCost} T1-Pro tokens, and you have ${remainingDeep} remaining today. ${resetText} — remove external links for a 1-token run or upgrade to T1 Pro Builder.`,
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }

    // 0 T1-Pro left -> strictly return error with exact 24h reset countdown (+ Upgrade button if on Hackathon Pass)
    return {
      allowed: false,
      effectiveTier: 'deep',
      upgradeRequired: def.id === 'hackathon_pass',
      recommendedPlan: def.id === 'hackathon_pass' ? 'pro_monthly' : undefined,
      error:
        def.id === 'hackathon_pass'
          ? `Daily T1-Pro limit reached (${deepLimit}/${deepLimit} used). ${resetText} — or upgrade to T1 Pro Builder (₹249/mo) for fresh Pro access everywhere!`
          : `Daily T1-Pro limit reached (${deepLimit}/${deepLimit} used). ${resetText}. Switch to T1-Go if you still have fast messages remaining.`,
      entitlements: await getKaEntitlements(actorKey, userId, usageState),
    };
  }

  // 3. T1-Go (`fast`)
  if (usage.fast >= fastLimit) {
    if (!isAuth) {
      return {
        allowed: false,
        effectiveTier: 'fast',
        requireAuth: true,
        error: 'Free guest preview used (1/1). Sign in free for 4 daily T1-Go messages!',
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }
    return {
      allowed: false,
      effectiveTier: 'fast',
      upgradeRequired: def.id === 'free' || def.id === 'hackathon_pass',
      recommendedPlan: contextMode === 'hackathon' && def.id === 'free' ? 'hackathon_pass' : 'pro_monthly',
      error:
        def.id === 'free'
          ? `Daily Free T1-Go limit reached (4/4). ${resetText} — or upgrade to Hackathon Pass (₹149) / T1 Pro Builder (₹350/mo).`
          : `Daily T1-Go limit reached (${fastLimit}/${fastLimit}). ${resetText}.`,
      entitlements: await getKaEntitlements(actorKey, userId, usageState),
    };
  }

  usage.fast += 1;
  await saveUsageCounter(actorKey, usage);
  return {
    allowed: true,
    effectiveTier: 'fast',
    entitlements: await getKaEntitlements(actorKey, userId, usageState),
  };
}

/**
 * Unified 100% Neural Energy deduction for ALL T1 ΛI & Hackathon Studio features.
 *  - Instant AI Chat (T1-Go): 0% energy on paid plans (silent 60/day fair-use cap)
 *  - Deep Code Audit / Sketch-to-App: -4%
 *  - Live Web Search Chat / 7-Slide .pptx / 3-Judge Roast: -5%
 *  - Heavy Starter Repo / Deep Web Research / Multi-Link Scan: -9%
 * Deducts from the active cycle's 100% pool first, then from non-expiring Power Top-Up reserve (`extraEnergyPercent`).
 */
export async function consumeKaEnergyQuota(
  actorKey: string,
  baseEnergyCost: number,
  tier: 'fast' | 'deep',
  webSearch: boolean,
  userId: string | null,
  contextMode: KaQuotaContext = 'general'
): Promise<{
  allowed: boolean;
  effectiveTier: 'fast' | 'deep';
  energyCost: number;
  requireAuth?: boolean;
  upgradeRequired?: boolean;
  recommendedPlan?: 'pro_monthly' | 'hackathon_pass';
  error?: string;
  entitlements: KaEntitlementSummary;
}> {
  const isAuth = Boolean(userId);
  const planRec = await getUserActivePlan(userId);
  const def = KA_PLANS[planRec.planId] || KA_PLANS.free;
  const usageState = await getUsageCounter(actorKey, planRec);
  const { counter: usage, nextResetAt } = usageState;
  const resetText = formatResetMessage(nextResetAt);

  const currentUsed = Math.max(0, Number(usage.energyUsed || 0));
  const isRefillOnly = def.id.startsWith('refill_');
  const cycleRemaining = isRefillOnly ? 0 : Math.max(0, 100 - currentUsed);
  const extraReserve = Math.max(0, Number(planRec.extraEnergyPercent || 0));
  const totalRemaining = cycleRemaining + extraReserve;

  // 1. Guest preview: restricted strictly to 1 free general Instant chat message (never Deep or Hackathon Studio tools)
  if (!isAuth) {
    if (tier === 'deep' || contextMode === 'hackathon') {
      return {
        allowed: false,
        effectiveTier: tier,
        energyCost: 0,
        requireAuth: true,
        error: 'Please sign in to access deep audits and Hackathon Studio tools.',
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }
    if (cycleRemaining <= 0) {
      return {
        allowed: false,
        effectiveTier: tier,
        energyCost: 0,
        requireAuth: true,
        error: 'Guest preview used. Sign in free for daily T1 ΛI access!',
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }
    usage.energyUsed = 100;
    usage.fast += 1;
    await saveUsageCounter(actorKey, usage);
    return {
      allowed: true,
      effectiveTier: tier,
      energyCost: 100,
      entitlements: await getKaEntitlements(actorKey, userId, usageState),
    };
  }

  const hasPaidOrTopUp = def.id !== 'free' || extraReserve > 0;

  // 2. Free Builder (with no Power Top-Up):
  //    - Hackathon Studio is locked behind Sprint Pass / Pro Builder
  //    - Chat uses 25% Instant (4/day) or 50% Deep/Web (2/day)
  if (!hasPaidOrTopUp) {
    if (contextMode === 'hackathon' && tier === 'deep') {
      return {
        allowed: false,
        effectiveTier: 'deep',
        energyCost: 0,
        upgradeRequired: true,
        recommendedPlan: 'hackathon_pass',
        error: 'Hackathon Studio tools require Sprint Pass (₹149 / 7 days) or KΛ Pro Builder (₹350/mo).',
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }

    const freeCost = tier === 'deep' || webSearch ? 50 : 25;
    if (cycleRemaining < freeCost) {
      return {
        allowed: false,
        effectiveTier: tier,
        energyCost: 0,
        upgradeRequired: true,
        recommendedPlan: contextMode === 'hackathon' ? 'hackathon_pass' : 'pro_monthly',
        error: `Daily Free starter capacity reached. ${resetText} — or upgrade to Sprint Pass (₹149) / KΛ Pro Builder (₹350/mo).`,
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }

    usage.energyUsed = Math.min(100, currentUsed + freeCost);
    if (tier === 'deep') usage.deep += 1;
    else usage.fast += 1;
    await saveUsageCounter(actorKey, usage);

    return {
      allowed: true,
      effectiveTier: tier,
      energyCost: freeCost,
      entitlements: await getKaEntitlements(actorKey, userId, usageState),
    };
  }

  // 3. Paid Plans & Top-Up Users:
  //    - Instant Chat (cost === 0): 0% energy deducted, silent 60/day fair-use cap
  const safeCost = Math.max(0, Math.min(25, Math.round(baseEnergyCost)));
  if (safeCost === 0) {
    const todayCount = usage.dailyFastCount || 0;
    if (todayCount >= 60) {
      return {
        allowed: false,
        effectiveTier: 'fast',
        energyCost: 0,
        error: 'Daily fair-use chat limit reached (60/day). Resets at midnight UTC.',
        entitlements: await getKaEntitlements(actorKey, userId, usageState),
      };
    }
    usage.dailyFastDate = getTodayStr();
    usage.dailyFastCount = todayCount + 1;
    usage.fast += 1;
    await saveUsageCounter(actorKey, usage);
    return {
      allowed: true,
      effectiveTier: 'fast',
      energyCost: 0,
      entitlements: await getKaEntitlements(actorKey, userId, usageState),
    };
  }

  //    - Heavy / Deep / Web / Hackathon Studio: deduct from cycle pool first, then extraReserve
  if (totalRemaining < safeCost) {
    return {
      allowed: false,
      effectiveTier: tier,
      energyCost: 0,
      upgradeRequired: true,
      recommendedPlan: def.id === 'hackathon_pass' ? 'pro_monthly' : 'hackathon_pass',
      error:
        totalRemaining === 0
          ? `Your Pro capacity is depleted. Grab a Power Top-Up (from ₹49) or wait for your next cycle reset (${resetText}).`
          : `This action needs ${safeCost}% capacity and you have ${totalRemaining}% left. Grab a Power Top-Up (from ₹49) to continue.`,
      entitlements: await getKaEntitlements(actorKey, userId, usageState),
    };
  }

  const fromCycle = Math.min(cycleRemaining, safeCost);
  const fromReserve = safeCost - fromCycle;

  if (fromCycle > 0) {
    usage.energyUsed = Math.min(100, currentUsed + fromCycle);
  }
  if (tier === 'deep') usage.deep += 1;
  else usage.fast += 1;
  await saveUsageCounter(actorKey, usage);

  if (fromReserve > 0 && userId) {
    const nextPlanRec: UserPlanRecord = {
      ...planRec,
      extraEnergyPercent: Math.max(0, extraReserve - fromReserve),
    };
    await saveUserPlanRecord(userId, nextPlanRec);
  }

  return {
    allowed: true,
    effectiveTier: tier,
    energyCost: safeCost,
    entitlements: await getKaEntitlements(actorKey, userId, usageState),
  };
}

export async function consumeKaExplainQuota(
  actorKey: string,
  userId: string | null
): Promise<{ allowed: boolean; remaining: number; upgradeRequired?: boolean; error?: string }> {
  const ent = await getKaEntitlements(actorKey, userId);
  if (ent.explainRemaining <= 0) {
    const resetHint = ent.nextResetAt ? ` ${formatResetMessage(ent.nextResetAt)}.` : '';
    return {
      allowed: false,
      remaining: 0,
      upgradeRequired: true,
      error: ent.isAuthenticated
        ? `Bug Coach limit reached.${resetHint} Upgrade to KΛ Pro Builder (₹249/mo) for unlimited Practice IDE & Arena debugging hints!`
        : 'Sign in free for 2 daily Bug Coach hints, or go KΛ Pro Builder (₹249/mo) for unlimited debugging.',
    };
  }
  const planRec = await getUserActivePlan(userId);
  const { counter: usage } = await getUsageCounter(actorKey, planRec);
  usage.explain += 1;
  await saveUsageCounter(actorKey, usage);
  return {
    allowed: true,
    remaining: Math.max(0, ent.explainLimit - usage.explain),
  };
}
