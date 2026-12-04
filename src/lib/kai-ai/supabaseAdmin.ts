import { createClient } from '@supabase/supabase-js';
import { getMasterControlSubkey } from '@/lib/admin/masterConfigStorage';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { DEFAULT_SUPABASE_URL, isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { DEFAULT_SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/serviceKey';

export const FREE_DAILY_ATTACHMENTS = 6;
export const LIFETIME_FREE_IMAGE_LIMIT = 0;

export type KaiPlanId = 'free' | 'go' | 'pro' | 'shop_pass' | 'shop_pro_pass';
export type KaiTierMode = 'fast' | 'lean' | 'throttled';
export type KaiDenialReason =
  | 'QUOTA_EXCEEDED'
  | 'CHAT_TURN_LIMIT'
  | 'IMAGE_TRIAL_USED'
  | 'IMAGE_WARMUP_NEEDED'
  | 'IMAGE_LIMIT'
  | 'ATTACHMENT_LIMIT'
  | 'GLOBAL_CAP';

export const KAI_SUBSCRIPTION_PLANS = {
  go: {
    id: 'go' as const,
    name: 'T1 Go',
    priceInr: 229,
    dailyMessages: 300,
    dailyAttachments: 30,
    monthlyImages: 20,
    monthlySearches: 60,
  },
  pro: {
    id: 'pro' as const,
    name: 'T1 Pro',
    priceInr: 1099,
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
  threadTurnsUsed: number;
  threadTurnCap: number;
  chatsUsedToday: number;
  chatsAllowedToday: number;
  imagesUsed: number;
  lifetimeImagesUsed: number;
  estimatedReservedPaise: number;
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
 * Resolves valid OpenAI API keys from Admin Control config and env vars.
 */
export async function resolveOpenAiKeys(): Promise<string[]> {
  let settingsKey = '';
  try {
    const settings = await getMasterControlSubkey<{ openaiApiKey?: string }>('sparkSettings', {});
    settingsKey = settings?.openaiApiKey || '';
  } catch {}
  return Array.from(
    new Set(
      [
        settingsKey,
        process.env.OPENAI_API_KEY || '',
        ...(process.env.OPENAI_API_KEYS || '').split(','),
      ]
        .map((k) => k.trim())
        .filter((k) => k.startsWith('sk-'))
    )
  );
}

function estimateReservedPaise(params: {
  plan: KaiPlanId;
  tierMode: KaiTierMode;
  isImage: boolean;
  webAllowed: boolean;
  estInputChars: number;
}): number {
  if (params.isImage) return 335;
  const clamped = Math.min(params.estInputChars, 24000);
  const base =
    (params.plan === 'pro' || params.plan === 'shop_pro_pass') && params.tierMode === 'fast'
      ? Math.max(12, Math.round(14 + (clamped / 4000) * 18))
      : Math.max(5, Math.round(6 + (clamped / 4000) * 6));
  return base + (params.webAllowed ? 120 : 0);
}

/**
 * Atomically checks and reserves usage in paise + age-based free thread caps across all workers.
 */
export async function consumeSmartKaiUsage(params: {
  userId: string;
  isImage?: boolean;
  isWeb?: boolean;
  hasAttachment?: boolean;
  threadId?: string;
  estInputChars?: number;
}): Promise<KaiUsageResult> {
  const {
    userId,
    isImage = false,
    isWeb = false,
    hasAttachment = false,
    threadId = 'default',
    estInputChars = 400,
  } = params;
  const admin = getKaiAdminClient();

  if (admin) {
    try {
      const { data, error } = await admin.rpc('consume_kai_usage', {
        p_user_id: userId,
        p_is_image: isImage,
        p_is_web: isWeb,
        p_has_attachment: hasAttachment,
        p_thread_id: threadId || 'default',
        p_est_input_chars: Math.max(50, Math.round(estInputChars)),
      });
      const row = Array.isArray(data) ? data[0] : data;
      if (!error && row) {
        const reason: KaiDenialReason | null =
          row.denial_reason === 'CHAT_TURN_LIMIT' ||
          row.denial_reason === 'IMAGE_TRIAL_USED' ||
          row.denial_reason === 'IMAGE_WARMUP_NEEDED' ||
          row.denial_reason === 'IMAGE_LIMIT' ||
          row.denial_reason === 'ATTACHMENT_LIMIT' ||
          row.denial_reason === 'QUOTA_EXCEEDED' ||
          row.denial_reason === 'GLOBAL_CAP'
            ? row.denial_reason
            : null;
        const plan: KaiPlanId =
          row.active_plan === 'pro' ||
          row.active_plan === 'go' ||
          row.active_plan === 'shop_pass' ||
          row.active_plan === 'shop_pro_pass'
            ? row.active_plan
            : 'free';
        const tierMode: KaiTierMode =
          row.tier_mode === 'throttled' ? 'throttled' : row.tier_mode === 'lean' ? 'lean' : 'fast';
        const webAllowed = Boolean(row.web_allowed);
        return {
          allowed: Boolean(row.allowed),
          webAllowed,
          tierMode,
          activePlan: plan,
          threadTurnsUsed: Number(row.thread_turns_used ?? 0),
          threadTurnCap: Number(row.thread_turn_cap ?? 10),
          chatsUsedToday: Number(row.chats_used_today ?? 1),
          chatsAllowedToday: Number(row.chats_allowed_today ?? 4),
          imagesUsed: Number(row.images_used ?? 0),
          lifetimeImagesUsed: Number(row.lifetime_images_used ?? 0),
          estimatedReservedPaise: estimateReservedPaise({
            plan,
            tierMode,
            isImage,
            webAllowed,
            estInputChars,
          }),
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
      threadTurnsUsed: 0,
      threadTurnCap: 10,
      chatsUsedToday: 1,
      chatsAllowedToday: 4,
      imagesUsed: cur.images,
      lifetimeImagesUsed: lifetimeImgs,
      estimatedReservedPaise: 0,
      denialReason: 'IMAGE_LIMIT',
    };
  }
  if (hasAttachment && cur.attachments >= FREE_DAILY_ATTACHMENTS) {
    return {
      allowed: false,
      webAllowed: false,
      tierMode: 'fast',
      activePlan: 'free',
      threadTurnsUsed: 0,
      threadTurnCap: 10,
      chatsUsedToday: 1,
      chatsAllowedToday: 4,
      imagesUsed: cur.images,
      lifetimeImagesUsed: lifetimeImgs,
      estimatedReservedPaise: 0,
      denialReason: 'ATTACHMENT_LIMIT',
    };
  }

  const webAllowed = false;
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
    tierMode: 'fast',
    activePlan: 'free',
    threadTurnsUsed: cur.msgs,
    threadTurnCap: 10,
    chatsUsedToday: 1,
    chatsAllowedToday: 4,
    imagesUsed: cur.images,
    lifetimeImagesUsed: fallbackLifetimeImages.get(userId) || 0,
    estimatedReservedPaise: 8,
    denialReason: null,
  };
}

/**
 * Reconciles estimated reserved spend against actual provider token usage after streaming completes.
 */
export async function reconcileActualKaiSpend(params: {
  userId: string;
  reservedPaise: number;
  promptTokens: number;
  outputTokens: number;
  usedProModel: boolean;
  webUsed: boolean;
  cachedHit?: boolean;
  provider?: 'gemini' | 'openai';
  modelUsed?: string;
}) {
  const admin = getKaiAdminClient();
  if (!admin) return;
  if (!params.cachedHit && params.promptTokens <= 0 && params.outputTokens <= 0) return;
  try {
    let actualPaise = 0;
    if (!params.cachedHit) {
      const m = (params.modelUsed || '').toLowerCase();
      let inRatePerMillionUsd = params.usedProModel ? 0.5 : 0.25;
      let outRatePerMillionUsd = params.usedProModel ? 3.0 : 1.5;

      if (params.provider === 'openai') {
        if (m.includes('5.4-mini')) {
          inRatePerMillionUsd = 0.75;
          outRatePerMillionUsd = 4.5;
        } else if (m.includes('4.1-mini')) {
          inRatePerMillionUsd = 0.4;
          outRatePerMillionUsd = 1.6;
        } else if (m.includes('4o-mini')) {
          inRatePerMillionUsd = 0.15;
          outRatePerMillionUsd = 0.6;
        } else {
          // gpt-5-mini
          inRatePerMillionUsd = 0.25;
          outRatePerMillionUsd = 2.0;
        }
      }
      const usdCost =
        (params.promptTokens * inRatePerMillionUsd + params.outputTokens * outRatePerMillionUsd) /
        1_000_000;
      actualPaise = Math.max(
        1,
        Math.round(usdCost * 85 * 100) + (params.webUsed ? 120 : 0)
      );
    }
    const delta = actualPaise - params.reservedPaise;
    if (delta !== 0) {
      await admin.rpc('reconcile_kai_spend', {
        p_user_id: params.userId,
        p_delta_paise: delta,
      });
    }
  } catch {}
}

/**
 * Fetches current active KΛI AI subscription plan for a user.
 */
export async function getKaiUserSubscription(userId: string): Promise<{
  plan: KaiPlanId;
  expiresAt: string | null;
  sourceShopName: string | null;
}> {
  const admin = getKaiAdminClient();
  if (!admin) return { plan: 'free', expiresAt: null, sourceShopName: null };
  try {
    const { data } = await admin
      .from('kai_subscriptions')
      .select('plan, status, expires_at, source_shop_name')
      .eq('user_id', userId)
      .maybeSingle();
    if (
      data &&
      data.status === 'active' &&
      (data.plan === 'go' ||
        data.plan === 'pro' ||
        data.plan === 'shop_pass' ||
        data.plan === 'shop_pro_pass') &&
      (!data.expires_at || new Date(data.expires_at).getTime() > Date.now())
    ) {
      return {
        plan: data.plan,
        expiresAt: data.expires_at || null,
        sourceShopName: data.source_shop_name ? String(data.source_shop_name) : null,
      };
    }
  } catch {}
  return { plan: 'free', expiresAt: null, sourceShopName: null };
}

/**
 * Fetches current user subscription plan & today's free thread/day status without deducting quota.
 */
export async function getKaiDailyUsage(
  userId: string,
  _userCreatedAt?: string
): Promise<{
  activePlan: KaiPlanId;
  expiresAt: string | null;
  sourceShopName: string | null;
  threadOrder: string[];
  threadTurns: Record<string, number>;
  chatsAllowedToday: number;
  chatTurnCaps: number[];
}> {
  const istToday = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const chatTurnCaps = [10, 8, 7, 5];

  const admin = getKaiAdminClient();
  if (!admin) {
    return {
      activePlan: 'free',
      expiresAt: null,
      sourceShopName: null,
      threadOrder: [],
      threadTurns: {},
      chatsAllowedToday: chatTurnCaps.length,
      chatTurnCaps,
    };
  }
  try {
    const [{ data }, sub] = await Promise.all([
      admin
        .from('kai_daily_usage')
        .select('thread_order, thread_turns')
        .eq('user_id', userId)
        .eq('usage_date', istToday)
        .maybeSingle(),
      getKaiUserSubscription(userId),
    ]);
    return {
      activePlan: sub.plan,
      expiresAt: sub.expiresAt,
      sourceShopName: sub.sourceShopName,
      threadOrder: Array.isArray(data?.thread_order) ? (data.thread_order as string[]) : [],
      threadTurns:
        data?.thread_turns && typeof data.thread_turns === 'object'
          ? (data.thread_turns as Record<string, number>)
          : {},
      chatsAllowedToday: sub.plan === 'free' ? chatTurnCaps.length : 999,
      chatTurnCaps,
    };
  } catch {
    return {
      activePlan: 'free',
      expiresAt: null,
      sourceShopName: null,
      threadOrder: [],
      threadTurns: {},
      chatsAllowedToday: chatTurnCaps.length,
      chatTurnCaps,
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

export async function loadUserMemoryFacts(
  userId: string,
  maxFacts = 25
): Promise<{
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
      facts: Array.isArray(data.facts) ? (data.facts as KaiMemoryFact[]).slice(0, maxFacts) : [],
    };
  } catch {
    return { enabled: true, facts: [] };
  }
}

/**
 * Selects only prompt-relevant + recent facts from up to 150 stored Dost memories
 * so responses stay personal without bloating tokens.
 */
export function selectRelevantMemoryFacts(
  facts: KaiMemoryFact[],
  prompt: string,
  limit = 12
): string[] {
  if (!facts || facts.length === 0) return [];
  if (facts.length <= limit) return facts.map((f) => f.text);

  const tokens = Array.from(
    new Set(
      prompt
        .toLowerCase()
        .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    )
  );

  // Always retain the top 4 newest/core facts, then rank remaining by prompt overlap + recency
  const pinned = facts.slice(0, 4);
  const rest = facts.slice(4).map((fact, idx) => {
    const lower = fact.text.toLowerCase();
    let hits = 0;
    for (const t of tokens) {
      if (lower.includes(t)) hits += 2;
    }
    const recencyBoost = Math.max(0, 1 - idx / Math.max(1, facts.length));
    return { fact, score: hits + recencyBoost };
  });

  rest.sort((a, b) => b.score - a.score);
  return [...pinned, ...rest.slice(0, Math.max(0, limit - pinned.length)).map((r) => r.fact)].map(
    (f) => f.text
  );
}
