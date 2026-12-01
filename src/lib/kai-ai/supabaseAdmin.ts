import { createClient } from '@supabase/supabase-js';
import { getMasterControlSubkey } from '@/lib/admin/masterConfigStorage';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { DEFAULT_SUPABASE_URL, isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { DEFAULT_SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/serviceKey';

export const DAILY_POINT_LIMIT = 30;
export const LIFETIME_FREE_IMAGE_LIMIT = 1;
export const GLOBAL_DAILY_POINT_LIMIT = 1000;
export const GLOBAL_DAILY_IMAGE_LIMIT = 25;

export type KaiPlanId = 'free' | 'go' | 'pro';
export type KaiDenialReason = 'QUOTA_EXCEEDED' | 'IMAGE_TRIAL_USED' | 'IMAGE_LIMIT' | 'GLOBAL_CAP';

export const KAI_SUBSCRIPTION_PLANS = {
  go: {
    id: 'go' as const,
    name: 'KAI Go',
    priceInr: 149,
    dailyLimit: 150,
    monthlyImages: 10,
  },
  pro: {
    id: 'pro' as const,
    name: 'KAI Pro',
    priceInr: 299,
    dailyLimit: 450,
    monthlyImages: 35,
  },
};

export interface KaiMemoryFact {
  id: string;
  text: string;
  createdAt: string;
}

export interface KaiQuotaResult {
  allowed: boolean;
  pointsUsed: number;
  imagesUsed: number;
  lifetimeImagesUsed: number;
  dailyLimit: number;
  activePlan: KaiPlanId;
  denialReason: KaiDenialReason | null;
}

const fallbackUsageMap = new Map<string, { day: string; points: number; images: number }>();
const fallbackLifetimeImages = new Map<string, number>();

/**
 * Returns a server-only Supabase admin client (bypasses RLS for atomic quota & cache).
 */
export function getKaiAdminClient() {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || DEFAULT_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Resolves authenticated Supabase user ID from SSR session cookies.
 */
export async function getAuthenticatedKaiUser() {
  try {
    const serverClient = createServerSupabaseClient();
    const {
      data: { user },
    } = await serverClient.auth.getUser();
    return user || null;
  } catch {
    return null;
  }
}

function isValidGeminiKey(key?: string): key is string {
  const k = (key || '').trim();
  return k.startsWith('AIza') || k.startsWith('AQ.');
}

/**
 * Resolves valid Gemini API keys from Admin Control config and env vars.
 */
export async function resolveGeminiKeys(): Promise<string[]> {
  let settingsKey = '';
  try {
    const settings = await getMasterControlSubkey<{ geminiApiKey?: string }>('sparkSettings', {});
    settingsKey = settings?.geminiApiKey || '';
  } catch {}
  return Array.from(
    new Set(
      [
        settingsKey,
        process.env.GEMINI_API_KEY || '',
        ...(process.env.GEMINI_API_KEYS || '').split(','),
        process.env.GOOGLE_API_KEY || '',
      ]
        .map((k) => k.trim())
        .filter((k) => isValidGeminiKey(k))
    )
  );
}

/**
 * Atomically consumes weighted daily points across all PM2 workers via Supabase RPC.
 */
export async function consumeWeightedKaiQuota(params: {
  userId: string;
  points: number;
  isImage?: boolean;
  isWeb?: boolean;
}): Promise<KaiQuotaResult> {
  const { userId, points, isImage = false, isWeb = false } = params;
  const admin = getKaiAdminClient();

  if (admin) {
    try {
      const { data, error } = await admin.rpc('consume_kai_points', {
        p_user_id: userId,
        p_points: points,
        p_daily_limit: DAILY_POINT_LIMIT,
        p_is_image: isImage,
        p_is_web: isWeb,
        p_lifetime_image_limit: LIFETIME_FREE_IMAGE_LIMIT,
        p_global_daily_limit: GLOBAL_DAILY_POINT_LIMIT,
        p_global_image_limit: GLOBAL_DAILY_IMAGE_LIMIT,
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row) {
        const reason =
          row.denial_reason === 'IMAGE_TRIAL_USED' ||
          row.denial_reason === 'IMAGE_LIMIT' ||
          row.denial_reason === 'QUOTA_EXCEEDED' ||
          row.denial_reason === 'GLOBAL_CAP'
            ? (row.denial_reason as KaiDenialReason)
            : null;
        const plan: KaiPlanId =
          row.active_plan === 'pro' || row.active_plan === 'go' ? row.active_plan : 'free';
        return {
          allowed: Boolean(row.allowed),
          pointsUsed: Number(row.points_used ?? 0),
          imagesUsed: Number(row.images_used ?? 0),
          lifetimeImagesUsed: Number(row.lifetime_images_used ?? 0),
          dailyLimit: Number(row.daily_limit ?? DAILY_POINT_LIMIT),
          activePlan: plan,
          denialReason: reason,
        };
      }
    } catch {}
  }

  // Fallback only if DB RPC is unreachable
  const today = new Date().toISOString().slice(0, 10);
  const prev = fallbackUsageMap.get(userId);
  const cur = !prev || prev.day !== today ? { day: today, points: 0, images: 0 } : prev;
  const lifetimeImgs = fallbackLifetimeImages.get(userId) || 0;
  if (isImage && lifetimeImgs >= LIFETIME_FREE_IMAGE_LIMIT) {
    return {
      allowed: false,
      pointsUsed: cur.points,
      imagesUsed: cur.images,
      lifetimeImagesUsed: lifetimeImgs,
      dailyLimit: DAILY_POINT_LIMIT,
      activePlan: 'free',
      denialReason: 'IMAGE_TRIAL_USED',
    };
  }
  if (cur.points + points > DAILY_POINT_LIMIT) {
    return {
      allowed: false,
      pointsUsed: cur.points,
      imagesUsed: cur.images,
      lifetimeImagesUsed: lifetimeImgs,
      dailyLimit: DAILY_POINT_LIMIT,
      activePlan: 'free',
      denialReason: 'QUOTA_EXCEEDED',
    };
  }
  cur.points += points;
  if (isImage) {
    cur.images += 1;
    fallbackLifetimeImages.set(userId, lifetimeImgs + 1);
  }
  fallbackUsageMap.set(userId, cur);
  return {
    allowed: true,
    pointsUsed: cur.points,
    imagesUsed: cur.images,
    lifetimeImagesUsed: fallbackLifetimeImages.get(userId) || 0,
    dailyLimit: DAILY_POINT_LIMIT,
    activePlan: 'free',
    denialReason: null,
  };
}

/**
 * Fetches current active KAI AI subscription plan for a user.
 */
export async function getKaiUserSubscription(userId: string): Promise<{
  plan: KaiPlanId;
  expiresAt: string | null;
}> {
  const admin = getKaiAdminClient();
  if (!admin) return { plan: 'free', expiresAt: null };
  try {
    const { data } = await admin
      .from('kai_subscriptions')
      .select('plan, status, expires_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (
      data &&
      data.status === 'active' &&
      (data.plan === 'go' || data.plan === 'pro') &&
      (!data.expires_at || new Date(data.expires_at).getTime() > Date.now())
    ) {
      return { plan: data.plan, expiresAt: data.expires_at || null };
    }
  } catch {}
  return { plan: 'free', expiresAt: null };
}

/**
 * Fetches current daily point, subscription plan, and lifetime trial image usage without deducting points.
 */
export async function getKaiDailyUsage(userId: string): Promise<{
  pointsUsed: number;
  imagesUsed: number;
  lifetimeImagesUsed: number;
  dailyLimit: number;
  activePlan: KaiPlanId;
  expiresAt: string | null;
}> {
  const admin = getKaiAdminClient();
  if (!admin) {
    return {
      pointsUsed: 0,
      imagesUsed: 0,
      lifetimeImagesUsed: 0,
      dailyLimit: DAILY_POINT_LIMIT,
      activePlan: 'free',
      expiresAt: null,
    };
  }
  try {
    const istDate = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [{ data }, { data: allRows }, sub] = await Promise.all([
      admin
        .from('kai_daily_usage')
        .select('points_used, images_used')
        .eq('user_id', userId)
        .eq('usage_date', istDate)
        .maybeSingle(),
      admin.from('kai_daily_usage').select('images_used').eq('user_id', userId),
      getKaiUserSubscription(userId),
    ]);
    const lifetimeImagesUsed = (allRows || []).reduce(
      (sum, row) => sum + Number(row?.images_used ?? 0),
      0
    );
    const effectiveLimit =
      sub.plan === 'pro'
        ? KAI_SUBSCRIPTION_PLANS.pro.dailyLimit
        : sub.plan === 'go'
          ? KAI_SUBSCRIPTION_PLANS.go.dailyLimit
          : DAILY_POINT_LIMIT;
    return {
      pointsUsed: Number(data?.points_used ?? 0),
      imagesUsed: Number(data?.images_used ?? 0),
      lifetimeImagesUsed,
      dailyLimit: effectiveLimit,
      activePlan: sub.plan,
      expiresAt: sub.expiresAt,
    };
  } catch {
    return {
      pointsUsed: 0,
      imagesUsed: 0,
      lifetimeImagesUsed: 0,
      dailyLimit: DAILY_POINT_LIMIT,
      activePlan: 'free',
      expiresAt: null,
    };
  }
}

/**
 * Cluster-shared exact response cache stored in Supabase Postgres.
 */
export async function getSharedCachedReply(
  cacheKey: string
): Promise<{ text: string; sources: Array<{ title: string; uri: string }> } | null> {
  const admin = getKaiAdminClient();
  if (!admin) return null;
  try {
    const { data } = await admin
      .from('kai_response_cache')
      .select('response_text, sources, expires_at')
      .eq('cache_key', cacheKey)
      .maybeSingle();
    if (!data?.response_text) return null;
    if (new Date(data.expires_at).getTime() < Date.now()) {
      void admin.from('kai_response_cache').delete().eq('cache_key', cacheKey);
      return null;
    }
    return {
      text: String(data.response_text),
      sources: Array.isArray(data.sources) ? data.sources : [],
    };
  } catch {
    return null;
  }
}

export async function setSharedCachedReply(
  cacheKey: string,
  text: string,
  sources: Array<{ title: string; uri: string }>,
  ttlMs = 6 * 60 * 60 * 1000
) {
  const admin = getKaiAdminClient();
  if (!admin || !text.trim()) return;
  try {
    await admin.from('kai_response_cache').upsert(
      {
        cache_key: cacheKey,
        response_text: text,
        sources,
        expires_at: new Date(Date.now() + ttlMs).toISOString(),
      },
      { onConflict: 'cache_key' }
    );
  } catch {}
}

export async function loadUserMemoryFacts(userId: string): Promise<{
  enabled: boolean;
  facts: KaiMemoryFact[];
}> {
  const admin = getKaiAdminClient();
  if (!admin) return { enabled: true, facts: [] };
  try {
    const { data } = await admin
      .from('kai_user_memory')
      .select('enabled, facts')
      .eq('user_id', userId)
      .maybeSingle();
    if (!data) return { enabled: true, facts: [] };
    return {
      enabled: data.enabled !== false,
      facts: Array.isArray(data.facts) ? (data.facts as KaiMemoryFact[]).slice(0, 25) : [],
    };
  } catch {
    return { enabled: true, facts: [] };
  }
}
