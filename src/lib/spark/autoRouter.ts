import type { SparkChatMode } from '@/app/api/spark/chat/route';
import type { SparkModelTier } from '@/lib/spark/aiClient';

export type KaRouteLabel =
  | 'Instant'
  | 'Live Web'
  | 'Architect Audit'
  | 'Deep Web Research';

export interface KaAutoRouteDecision {
  tier: SparkModelTier;
  webSearch: boolean;
  energyCost: number;
  routeLabel: KaRouteLabel;
  isShortPrompt: boolean;
}

const LIVE_WEB_REGEX =
  /\b(2025|2026|2027|latest|newest|current|today|yesterday|this week|this month|news|who won|winner|winners|rules|official rules|schedule|deadline|deadlines|hackathon|sih|smart india hackathon|gsoc|release|released|version|changelog|docs for|documentation for|pricing|price of|search|look up|google|find online|trend|trending|update|updates)\b/i;

const DEEP_REASONING_REGEX =
  /\b(architect|architecture|system design|database schema|schema|sql|create table|microservices|distributed|scalable|scalability|security|vulnerability|audit|race condition|deadlock|memory leak|stack trace|exception|traceback|refactor|optimize|optimization|production|debug|why is this failing|not working|broken|full app|landing page|dashboard|authentication|oauth|jwt|payment|razorpay|stripe|deploy|docker|kubernetes|ci\/cd)\b/i;

/**
 * Lightweight deterministic intent classifier (~1ms).
 * Automatically decides whether a student's prompt needs:
 *  - Instant Fast Engine (0% energy — silent 60/day fair-use cap)
 *  - Deep Architect Audit (-4% energy)
 *  - Live Web Grounding (-5% energy)
 *  - Deep Web Research (-9% energy)
 */
export function classifyPromptIntent(params: {
  promptText: string;
  mode: SparkChatMode;
  hasAttachments: boolean;
}): KaAutoRouteDecision {
  const { promptText, mode, hasAttachments } = params;
  const trimmed = promptText.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const isTinyCasual = !hasAttachments && trimmed.length <= 28;
  const isShortPrompt = !hasAttachments && wordCount <= 15 && !trimmed.includes('\n');

  if (isTinyCasual) {
    return {
      tier: 'fast',
      webSearch: false,
      energyCost: 0,
      routeLabel: 'Instant',
      isShortPrompt: true,
    };
  }

  const wantsWeb = LIVE_WEB_REGEX.test(trimmed);

  const hasHeavyCode =
    trimmed.length >= 260 ||
    trimmed.includes('```') ||
    (trimmed.split('\n').length >= 5 && /[{}();=<>]/.test(trimmed));

  const wantsDeep =
    hasAttachments ||
    hasHeavyCode ||
    DEEP_REASONING_REGEX.test(trimmed) ||
    (mode === 'hackathon' && trimmed.length >= 70);

  if (wantsDeep && wantsWeb) {
    return {
      tier: 'deep',
      webSearch: true,
      energyCost: 9,
      routeLabel: 'Deep Web Research',
      isShortPrompt,
    };
  }

  if (wantsWeb) {
    return {
      tier: 'fast',
      webSearch: true,
      energyCost: 5,
      routeLabel: 'Live Web',
      isShortPrompt,
    };
  }

  if (wantsDeep) {
    return {
      tier: 'deep',
      webSearch: false,
      energyCost: 4,
      routeLabel: 'Architect Audit',
      isShortPrompt,
    };
  }

  return {
    tier: 'fast',
    webSearch: false,
    energyCost: 0,
    routeLabel: 'Instant',
    isShortPrompt,
  };
}
