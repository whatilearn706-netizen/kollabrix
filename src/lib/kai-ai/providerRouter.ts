import type { QuestionIntent } from '@/lib/kai-ai/everydayPromptEngine';

export interface OpenAiStreamAttemptResult {
  response: Response;
  model: string;
}

const OPENAI_DEEP_MODELS = ['gpt-5-mini', 'gpt-4.1-mini', 'gpt-4o-mini'];
const OPENAI_ECONOMY_MODELS = ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-5-mini'];

/**
 * Smart 2-provider cost/quality routing:
 * - OpenAI leads everyday chats, life/career coaching, Hinglish conversations, writing, coding & math.
 * - Gemini handles photos/PDFs, URLs, Live Google Search, pure Devanagari Hindi syllabus queries,
 *   and serves as zero-error automatic backup if OpenAI balance/quota is exhausted.
 */
export function shouldPreferOpenAi(params: {
  openAiKeys: string[];
  hasAttachments: boolean;
  hasUrls: boolean;
  useGoogleSearch: boolean;
  detectedLang: 'en' | 'hi' | 'hinglish';
  intent: QuestionIntent;
  isProTier: boolean;
}): boolean {
  const { openAiKeys, hasAttachments, hasUrls, useGoogleSearch, detectedLang, intent } = params;
  if (openAiKeys.length === 0) return false;
  if (hasAttachments || hasUrls || useGoogleSearch) return false;
  if (detectedLang === 'hi' && (intent === 'concept' || intent === 'math_solve' || intent === 'quick_fact')) {
    return false;
  }
  return true;
}

export async function openOpenAiStream(params: {
  openAiKeys: string[];
  systemPrompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userText: string;
  temperature: number;
  maxTokens: number;
  intent: QuestionIntent;
  isProTier: boolean;
}): Promise<OpenAiStreamAttemptResult | null> {
  const { openAiKeys, systemPrompt, history, userText, temperature, maxTokens, intent, isProTier } = params;

  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemPrompt },
    ...history.map((h) => ({ role: h.role, content: h.content })),
    { role: 'user', content: userText },
  ];

  const useDeepStack =
    isProTier ||
    intent === 'emotional_talk' ||
    intent === 'life_coach' ||
    intent === 'coding' ||
    intent === 'math_solve' ||
    intent === 'compare';

  const modelList = useDeepStack ? OPENAI_DEEP_MODELS : OPENAI_ECONOMY_MODELS;

  for (const model of modelList) {
    const isGpt5 = model.startsWith('gpt-5');
    for (const key of openAiKeys.slice(0, 2)) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 22000);
        const body: Record<string, any> = {
          model,
          messages,
          stream: true,
          stream_options: { include_usage: true },
        };
        if (isGpt5) {
          body.max_completion_tokens = maxTokens;
          body.reasoning_effort =
            isProTier && (intent === 'coding' || intent === 'math_solve') ? 'low' : 'minimal';
        } else {
          body.max_tokens = maxTokens;
          body.temperature = temperature;
        }

        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });
        clearTimeout(timer);

        if (res.ok && res.body) {
          return { response: res, model };
        }
        // Immediately fail over to Gemini backup on quota exhaustion, auth failure, or rate-limit
        if (res.status === 429 || res.status === 401 || res.status === 402 || res.status === 403) {
          return null;
        }
      } catch {
        continue;
      }
    }
  }
  return null;
}

/**
 * Extracts visible text deltas and usage from OpenAI SSE JSON chunks.
 */
export function parseOpenAiSsePayload(parsed: any): {
  deltaText: string;
  promptTokens?: number;
  outputTokens?: number;
} {
  const deltaText = String(parsed?.choices?.[0]?.delta?.content || '');
  const usageObj = parsed?.usage;
  return {
    deltaText,
    promptTokens: typeof usageObj?.prompt_tokens === 'number' ? usageObj.prompt_tokens : undefined,
    outputTokens: typeof usageObj?.completion_tokens === 'number' ? usageObj.completion_tokens : undefined,
  };
}
