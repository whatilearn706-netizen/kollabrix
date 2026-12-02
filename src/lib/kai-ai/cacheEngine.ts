import { getKaiAdminClient } from '@/lib/kai-ai/supabaseAdmin';

const STOP_WORDS = new Set([
  'what', 'is', 'are', 'was', 'were', 'am', 'the', 'a', 'an', 'of', 'in', 'on', 'at',
  'for', 'to', 'by', 'with', 'from', 'about', 'into', 'please', 'pls', 'kindly', 'tell',
  'me', 'explain', 'define', 'describe', 'give', 'write', 'make', 'create', 'how', 'why',
  'when', 'where', 'who', 'which', 'can', 'you', 'could', 'would', 'should', 'do', 'does',
  'kya', 'hai', 'hain', 'ho', 'hota', 'hoti', 'hote', 'kaise', 'kaisa', 'kaisi', 'ka',
  'ki', 'ke', 'ko', 'se', 'mein', 'me', 'par', 'pe', 'batao', 'bata', 'bataiye', 'samjhao',
  'samjha', 'samjho', 'likho', 'likh', 'likhiye', 'karo', 'karna', 'bhai', 'yaar', 'sir',
  'madam', 'simple', 'words', 'short', 'easy', 'hindi', 'hinglish', 'english',
]);

const TIME_SENSITIVE_REGEX =
  /\b(today|tomorrow|yesterday|tonight|currently|latest|recent|breaking|live|aaj|kal|parso|abhi|weather|mausam|news|khabar|score|cricket|match|price|rate|bhav|gold|silver|petrol|diesel|nifty|sensex|stock|share|train|flight|result|cutoff|exchange rate|2025|2026|2027|2028)\b/i;

const PRIVATE_OR_PERSONAL_REGEX =
  /\b(my|mera|meri|mere|myself|i am|im|main|mujhe|humara|hamara|name|naam|phone|mobile|email|address|dob|birthday|password|otp|aadhaar|pan card|bank account|salary|gf|bf|wife|husband)\b/i;

const FOLLOWUP_REF_REGEX =
  /\b(it|its|this|that|these|those|above|previous|earlier|more|detail|details|example|shorter|longer|simpler|translate|again|next|isko|iske|iska|ise|isme|aur|phir|dobara|step by step)\b/i;

const LOW_QUALITY_REFUSAL_REGEX =
  /\b(sorry,\s*i could not|i cannot|unable to reach|please upload|please share the full|as an ai language model|cannot determine|not enough information|trained by google|google's gemini|powered by gemini)\b/i;

export interface SmartCacheLookupMeta {
  cacheable: boolean;
  cacheKey: string | null;
  keywordSig: string;
}

/**
 * Classifies whether a prompt is safe, evergreen, and non-personal for shared VPS caching,
 * even when asked mid-conversation (Turn 2+)!
 */
export function buildSmartCacheMeta(params: {
  mode: string;
  lang: string;
  prompt: string;
  hasFiles: boolean;
  hasUrls: boolean;
  wantsLiveWeb: boolean;
  historyLength: number;
  memoryTexts: string[];
}): SmartCacheLookupMeta {
  const { mode, lang, prompt, hasFiles, hasUrls, wantsLiveWeb, historyLength, memoryTexts } = params;
  const trimmed = prompt.trim();

  if (
    hasFiles ||
    hasUrls ||
    wantsLiveWeb ||
    trimmed.length < 8 ||
    trimmed.length > 420 ||
    TIME_SENSITIVE_REGEX.test(trimmed) ||
    PRIVATE_OR_PERSONAL_REGEX.test(trimmed) ||
    trimmed.includes('@') ||
    /\d{5,}/.test(trimmed)
  ) {
    return { cacheable: false, cacheKey: null, keywordSig: '' };
  }

  // Skip cache if inside an ongoing conversation and prompt references earlier turns
  if (historyLength > 0 && FOLLOWUP_REF_REGEX.test(trimmed)) {
    return { cacheable: false, cacheKey: null, keywordSig: '' };
  }

  // Respect personalized formatting/grade preferences in user memory
  if (
    memoryTexts.some((f) => /\b(concise|class|grade|hindi|hinglish|english|always|only|short)\b/i.test(f))
  ) {
    return { cacheable: false, cacheKey: null, keywordSig: '' };
  }

  const normalizedWords = trimmed
    .toLowerCase()
    .replace(/[?!.,;:'"()[\]{}/\\|-]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  const uniqueSorted = Array.from(new Set(normalizedWords)).sort();
  if (uniqueSorted.length === 0) {
    return { cacheable: false, cacheKey: null, keywordSig: '' };
  }
  // Single tiny ambiguous words shouldn't match across unrelated queries
  if (uniqueSorted.length === 1 && uniqueSorted[0].length < 6 && !/\d/.test(uniqueSorted[0])) {
    return { cacheable: false, cacheKey: null, keywordSig: '' };
  }

  const keywordSig = uniqueSorted.join(' ').slice(0, 220);
  const cacheKey = `kai:v6:${mode}|${lang}|${keywordSig}`;
  return { cacheable: true, cacheKey, keywordSig };
}

/**
 * Ensures only substantive, helpful AI answers ever enter the shared answer bank.
 */
export function isHighQualityCacheCandidate(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 55) return false;
  if (LOW_QUALITY_REFUSAL_REGEX.test(clean)) return false;
  return true;
}

/**
 * Queries Postgres for an exact or pg_trgm-similar evergreen answer and rotates among variations.
 */
export async function lookupSmartCachedAnswer(params: {
  cacheKey: string;
  keywordSig: string;
  mode: string;
  lang: string;
}): Promise<{
  text: string;
  sources: Array<{ title: string; uri: string }>;
  matchType: 'exact' | 'fuzzy';
} | null> {
  const admin = getKaiAdminClient();
  if (!admin) return null;
  try {
    const { data, error } = await admin.rpc('find_kai_smart_answer', {
      p_cache_key: params.cacheKey,
      p_keyword_sig: params.keywordSig,
      p_mode: params.mode,
      p_lang: params.lang,
    });
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row?.response_text) return null;

    const variations = Array.isArray(row.variations)
      ? (row.variations as unknown[]).filter((v): v is string => typeof v === 'string' && v.trim().length >= 40)
      : [];
    const chosen =
      variations.length > 1
        ? variations[Math.floor(Math.random() * variations.length)]
        : String(row.response_text);

    return {
      text: chosen,
      sources: Array.isArray(row.sources) ? row.sources : [],
      matchType: row.match_type === 'fuzzy' ? 'fuzzy' : 'exact',
    };
  } catch {
    return null;
  }
}

/**
 * Saves or enriches a reusable answer inside the Postgres answer bank (up to 3 variations).
 */
export async function storeSmartCachedAnswer(params: {
  cacheKey: string;
  keywordSig: string;
  mode: string;
  lang: string;
  prompt: string;
  text: string;
  sources: Array<{ title: string; uri: string }>;
  ttlSeconds?: number;
}) {
  if (!isHighQualityCacheCandidate(params.text)) return;
  const admin = getKaiAdminClient();
  if (!admin) return;
  try {
    await admin.rpc('save_kai_smart_answer', {
      p_cache_key: params.cacheKey,
      p_keyword_sig: params.keywordSig,
      p_mode: params.mode,
      p_lang: params.lang,
      p_prompt: params.prompt.slice(0, 300),
      p_text: params.text,
      p_sources: params.sources || [],
      p_ttl_seconds: params.ttlSeconds ?? 30 * 24 * 60 * 60,
    });
  } catch {}
}

/**
 * Self-healing quality guard: removes any cached entry matching a user-reported bad response.
 */
export async function removeReportedCachedAnswer(messageContent: string) {
  const admin = getKaiAdminClient();
  const clean = messageContent.trim();
  if (!admin || clean.length < 20) return;
  try {
    await admin
      .from('kai_response_cache')
      .update({ quality_score: -1 })
      .eq('response_text', clean);
  } catch {}
}
