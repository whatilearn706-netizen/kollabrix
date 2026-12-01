import { createClient } from '@supabase/supabase-js';
import { getMasterControlSubkey } from '@/lib/admin/masterConfigStorage';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { DEFAULT_SUPABASE_URL, isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { DEFAULT_SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/serviceKey';

export const FREE_FAST_DAILY_MESSAGES = 20;
export const FREE_TOTAL_DAILY_MESSAGES = 60;
export const FREE_DAILY_ATTACHMENTS = 3;
export const FREE_THREAD_TURN_LIMIT = 7;
export const LIFETIME_FREE_IMAGE_LIMIT = 1;

export type KaiPlanId = 'free' | 'go' | 'pro';
export type KaiTierMode = 'fast' | 'lean';
export type KaiDenialReason =
  | 'QUOTA_EXCEEDED'
  | 'IMAGE_TRIAL_USED'
  | 'IMAGE_LIMIT'
  | 'ATTACHMENT_LIMIT'
  | 'GLOBAL_CAP';

export const KAI_SUBSCRIPTION_PLANS = {
  go: {
    id: 'go' as const,
    name: 'KΛI Go',
    priceInr: 229,
    dailyMessages: 300,
    dailyAttachments: 30,
    monthlyImages: 20,
    monthlySearches: 60,
  },
  pro: {
    id: 'pro' as const,
    name: 'KΛI Pro',
    priceInr: 899,
    dailyMessages: 600,
    dailyAttachments: 100,
    monthlyImages: 80,
    monthlySearches: 200,
  },
};

export interface KaiMemoryFact {
  id: string;
  text: string;
  createdAt: string;
}

export interface KaiUsageResult {
  allowed: boolean;
  webAllowed: boolean;
  tierMode: KaiTierMode;
  activePlan: KaiPlanId;
  messagesUsed: number;
  attachmentsUsed: number;
  imagesUsed: number;
  lifetimeImagesUsed: number;
  denialReason: KaiDenialReason | null;
}

const fallbackUsageMap = new Map<
  string,
  { day: string; msgs: number; attachments: number; web: number; images: number }
>();
const fallbackLifetimeImages = new Map<string, number>();

/**
 * Returns a server-only Supabase admin client (bypasses RLS for atomic usage & cache).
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
 * Atomically checks and updates usage across all PM2 workers without prematurely blocking text chats.
 */
export async function consumeSmartKaiUsage(params: {
  userId: string;
  isImage?: boolean;
  isWeb?: boolean;
  hasAttachment?: boolean;
}): Promise<KaiUsageResult> {
  const { userId, isImage = false, isWeb = false, hasAttachment = false } = params;
  const admin = getKaiAdminClient();

  if (admin) {
    try {
      const { data, error } = await admin.rpc('consume_kai_usage', {
        p_user_id: userId,
        p_is_image: isImage,
        p_is_web: isWeb,
        p_has_attachment: hasAttachment,
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row) {
        const reason: KaiDenialReason | null =
          row.denial_reason === 'IMAGE_TRIAL_USED' ||
          row.denial_reason === 'IMAGE_LIMIT' ||
          row.denial_reason === 'ATTACHMENT_LIMIT' ||
          row.denial_reason === 'QUOTA_EXCEEDED' ||
          row.denial_reason === 'GLOBAL_CAP'
            ? row.denial_reason
            : null;
        const plan: KaiPlanId =
          row.active_plan === 'pro' || row.active_plan === 'go' ? row.active_plan : 'free';
        return {
          allowed: Boolean(row.allowed),
          webAllowed: Boolean(row.web_allowed),
          tierMode: row.tier_mode === 'lean' ? 'lean' : 'fast',
          activePlan: plan,
          messagesUsed: Number(row.messages_used ?? 0),
          attachmentsUsed: Number(row.attachments_used ?? 0),
          imagesUsed: Number(row.images_used ?? 0),
          lifetimeImagesUsed: Number(row.lifetime_images_used ?? 0),
          denialReason: reason,
        };
      }
    } catch {}
  }

  // Fallback only if DB RPC is unreachable
  const today = new Date().toISOString().slice(0, 10);
  const prev = fallbackUsageMap.get(userId);
  const cur =
    !prev || prev.day !== today ? { day: today, msgs: 0, attachments: 0, web: 0, images: 0 } : prev;
  const lifetimeImgs = fallbackLifetimeImages.get(userId) || 0;

  if (isImage && lifetimeImgs >= LIFETIME_FREE_IMAGE_LIMIT) {
    return {
      allowed: false,
      webAllowed: false,
      tierMode: 'fast',
      activePlan: 'free',
      messagesUsed: cur.msgs,
      attachmentsUsed: cur.attachments,
      imagesUsed: cur.images,
      lifetimeImagesUsed: lifetimeImgs,
      denialReason: 'IMAGE_TRIAL_USED',
    };
  }
  if (hasAttachment && cur.attachments >= FREE_DAILY_ATTACHMENTS) {
    return {
      allowed: false,
      webAllowed: false,
      tierMode: 'fast',
      activePlan: 'free',
      messagesUsed: cur.msgs,
      attachmentsUsed: cur.attachments,
      imagesUsed: cur.images,
      lifetimeImagesUsed: lifetimeImgs,
      denialReason: 'ATTACHMENT_LIMIT',
    };
  }
  if (cur.msgs >= FREE_TOTAL_DAILY_MESSAGES) {
    return {
      allowed: false,
      webAllowed: false,
      tierMode: 'lean',
      activePlan: 'free',
      messagesUsed: cur.msgs,
      attachmentsUsed: cur.attachments,
      imagesUsed: cur.images,
      lifetimeImagesUsed: lifetimeImgs,
      denialReason: 'QUOTA_EXCEEDED',
    };
  }

  const tierMode: KaiTierMode = cur.msgs >= FREE_FAST_DAILY_MESSAGES ? 'lean' : 'fast';
  const webAllowed = isWeb && cur.web < 2;
  cur.msgs += 1;
  if (hasAttachment) cur.attachments += 1;
  if (webAllowed) cur.web += 1;
  if (isImage) {
    cur.images += 1;
    fallbackLifetimeImages.set(userId, lifetimeImgs + 1);
  }
  fallbackUsageMap.set(userId, cur);

  return {
    allowed: true,
    webAllowed,
    tierMode,
    activePlan: 'free',
    messagesUsed: cur.msgs,
    attachmentsUsed: cur.attachments,
    imagesUsed: cur.images,
    lifetimeImagesUsed: fallbackLifetimeImages.get(userId) || 0,
    denialReason: null,
  };
}

/**
 * Fetches current active KΛI AI subscription plan for a user.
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
 * Fetches current user subscription plan & daily counts without deducting quota.
 */
export async function getKaiDailyUsage(userId: string): Promise<{
  messagesUsed: number;
  attachmentsUsed: number;
  imagesUsed: number;
  lifetimeImagesUsed: number;
  activePlan: KaiPlanId;
  expiresAt: string | null;
}> {
  const admin = getKaiAdminClient();
  if (!admin) {
    return {
      messagesUsed: 0,
      attachmentsUsed: 0,
      imagesUsed: 0,
      lifetimeImagesUsed: 0,
      activePlan: 'free',
      expiresAt: null,
    };
  }
  try {
    const istDate = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [{ data }, { data: allRows }, sub] = await Promise.all([
      admin
        .from('kai_daily_usage')
        .select('messages_count, attachments_used, images_used')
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
    return {
      messagesUsed: Number(data?.messages_count ?? 0),
      attachmentsUsed: Number(data?.attachments_used ?? 0),
      imagesUsed: Number(data?.images_used ?? 0),
      lifetimeImagesUsed,
      activePlan: sub.plan,
      expiresAt: sub.expiresAt,
    };
  } catch {
    return {
      messagesUsed: 0,
      attachmentsUsed: 0,
      imagesUsed: 0,
      lifetimeImagesUsed: 0,
      activePlan: 'free',
      expiresAt: null,
    };
  }
}

/**
 * Builds a punctuation/whitespace-normalized cache key for high free-tier cache hit rates.
 */
export function normalizeKaiCacheKey(mode: string, lang: string, prompt: string): string {
  const cleaned = prompt
    .toLowerCase()
    .replace(/[?!.,;:'"()[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
  return `kai:v2:${mode}|${lang}|${cleaned}`;
}

/**
 * Cluster-shared response cache stored in Supabase Postgres.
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
  ttlMs = 30 * 24 * 60 * 60 * 1000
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
