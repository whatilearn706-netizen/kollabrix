import type { QuestionIntent } from '@/lib/kai-ai/everydayPromptEngine';

export interface GroqStreamAttemptResult {
  response: Response;
  model: string;
}

const GROQ_CHAT_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
const GROQ_CONVERSATIONAL_MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];

/**
 * Decides whether a request should try ultra-fast Groq first (with Gemini failover),
 * keeping photos/PDFs, URLs, live search, and pure Devanagari syllabus accuracy on Gemini.
 */
export function shouldPreferGroq(params: {
  groqKeys: string[];
  hasAttachments: boolean;
  hasUrls: boolean;
  useGoogleSearch: boolean;
  detectedLang: 'en' | 'hi' | 'hinglish';
  intent: QuestionIntent;
  isProTier: boolean;
}): boolean {
  const { groqKeys, hasAttachments, hasUrls, useGoogleSearch, detectedLang, intent } = params;
  if (groqKeys.length === 0) return false;
  if (hasAttachments || hasUrls || useGoogleSearch) return false;
  if (detectedLang === 'hi' && (intent === 'concept' || intent === 'math_solve' || intent === 'quick_fact')) {
    return false;
  }
  return true;
}

export async function openGroqStream(params: {
  groqKeys: string[];
  systemPrompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userText: string;
  temperature: number;
  maxTokens: number;
  intent: QuestionIntent;
  isProTier: boolean;
}): Promise<GroqStreamAttemptResult | null> {
  const { groqKeys, systemPrompt, history, userText, temperature, maxTokens, intent, isProTier } = params;

  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemPrompt },
    ...history.map((h) => ({ role: h.role, content: h.content })),
    { role: 'user', content: userText },
  ];

  // Low reasoning effort keeps emotional/casual chat crisp and avoids burning max_tokens inside hidden analysis
  const reasoningEffort =
    isProTier && (intent === 'math_solve' || intent === 'coding') ? 'medium' : 'low';
  const modelList =
    intent === 'emotional_talk' || intent === 'casual_chat'
      ? GROQ_CONVERSATIONAL_MODELS
      : GROQ_CHAT_MODELS;

  for (const model of modelList) {
    for (const key of groqKeys.slice(0, 2)) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 16000);
        const body: Record<string, any> = {
          model,
          messages,
          temperature,
          max_tokens: maxTokens,
          stream: true,
          stream_options: { include_usage: true },
        };
        if (model.startsWith('openai/gpt-oss-')) {
          body.reasoning_effort = reasoningEffort;
        }

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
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
        // On 429 rate-limit / quota exhaustion, immediately bail out to Gemini backup without retrying slower variants
        if (res.status === 429 || res.status === 401 || res.status === 402) {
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
 * Extracts visible text deltas and token usage from OpenAI/Groq-compatible SSE JSON chunks,
 * ignoring internal hidden reasoning channels.
 */
export function parseGroqSsePayload(parsed: any): {
  deltaText: string;
  promptTokens?: number;
  outputTokens?: number;
} {
  const deltaText = String(parsed?.choices?.[0]?.delta?.content || '');
  const usageObj = parsed?.usage || parsed?.x_groq?.usage;
  return {
    deltaText,
    promptTokens: typeof usageObj?.prompt_tokens === 'number' ? usageObj.prompt_tokens : undefined,
    outputTokens: typeof usageObj?.completion_tokens === 'number' ? usageObj.completion_tokens : undefined,
  };
}
