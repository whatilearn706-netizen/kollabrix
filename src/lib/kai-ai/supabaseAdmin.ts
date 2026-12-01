import { createClient } from '@supabase/supabase-js';
import { getMasterControlSubkey } from '@/lib/admin/masterConfigStorage';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { DEFAULT_SUPABASE_URL, isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { DEFAULT_SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/serviceKey';

export const DAILY_POINT_LIMIT = 60;
export const DAILY_IMAGE_LIMIT = 2;

export interface KaiMemoryFact {
  id: string;
  text: string;
  createdAt: string;
}

export interface KaiQuotaResult {
  allowed: boolean;
  pointsUsed: number;
  imagesUsed: number;
  dailyLimit: number;
  denialReason: 'QUOTA_EXCEEDED' | 'IMAGE_LIMIT' | null;
}

const fallbackUsageMap = new Map<string, { day: string; points: number; images: number }>();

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
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row) {
        return {
          allowed: Boolean(row.allowed),
          pointsUsed: Number(row.points_used ?? 0),
          imagesUsed: Number(row.images_used ?? 0),
          dailyLimit: Number(row.daily_limit ?? DAILY_POINT_LIMIT),
          denialReason:
            row.denial_reason === 'IMAGE_LIMIT' || row.denial_reason === 'QUOTA_EXCEEDED'
              ? row.denial_reason
              : null,
        };
      }
    } catch {}
  }

  // Fallback only if DB RPC is unreachable
  const today = new Date().toISOString().slice(0, 10);
  const prev = fallbackUsageMap.get(userId);
  const cur = !prev || prev.day !== today ? { day: today, points: 0, images: 0 } : prev;
  if (isImage && cur.images >= DAILY_IMAGE_LIMIT) {
    return {
      allowed: false,
      pointsUsed: cur.points,
      imagesUsed: cur.images,
      dailyLimit: DAILY_POINT_LIMIT,
      denialReason: 'IMAGE_LIMIT',
    };
  }
  if (cur.points + points > DAILY_POINT_LIMIT) {
    return {
      allowed: false,
      pointsUsed: cur.points,
      imagesUsed: cur.images,
      dailyLimit: DAILY_POINT_LIMIT,
      denialReason: 'QUOTA_EXCEEDED',
    };
  }
  cur.points += points;
  if (isImage) cur.images += 1;
  fallbackUsageMap.set(userId, cur);
  return {
    allowed: true,
    pointsUsed: cur.points,
    imagesUsed: cur.images,
    dailyLimit: DAILY_POINT_LIMIT,
    denialReason: null,
  };
}

/**
 * Fetches current daily point usage for the signed-in user without deducting points.
 */
export async function getKaiDailyUsage(userId: string): Promise<{
  pointsUsed: number;
  imagesUsed: number;
  dailyLimit: number;
}> {
  const admin = getKaiAdminClient();
  if (!admin) return { pointsUsed: 0, imagesUsed: 0, dailyLimit: DAILY_POINT_LIMIT };
  try {
    const istDate = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const { data } = await admin
      .from('kai_daily_usage')
      .select('points_used, images_used')
      .eq('user_id', userId)
      .eq('usage_date', istDate)
      .maybeSingle();
    return {
      pointsUsed: Number(data?.points_used ?? 0),
      imagesUsed: Number(data?.images_used ?? 0),
      dailyLimit: DAILY_POINT_LIMIT,
    };
  } catch {
    return { pointsUsed: 0, imagesUsed: 0, dailyLimit: DAILY_POINT_LIMIT };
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
