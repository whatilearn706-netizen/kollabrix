import { NextRequest, NextResponse } from 'next/server';
import { getMasterControlSubkey } from '@/lib/admin/masterConfigStorage';
import { checkIpRateLimit, getClientIp } from '@/lib/security/ipRateLimit';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export type EverydayMode = 'ask' | 'study' | 'photo' | 'write';
export type EverydayLang = 'auto' | 'en' | 'hi' | 'hinglish';

interface AttachmentInput {
  name: string;
  mimeType: string;
  base64: string;
}

interface HistoryMsg {
  role: 'user' | 'assistant';
  content: string;
}

interface SourceCitation {
  title: string;
  uri: string;
}

interface CachedReply {
  text: string;
  sources: SourceCitation[];
  expiresAt: number;
}

const FAST_MODELS = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.0-flash'];

const everydayResponseCache = new Map<string, CachedReply>();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 250;

const DAILY_USER_LIMIT = 30;
const dailyUserUsage = new Map<string, { day: string; count: number }>();

function consumeDailyUserQuota(userId: string): { allowed: boolean; remaining: number } {
  const today = new Date().toISOString().slice(0, 10);
  const current = dailyUserUsage.get(userId);
  if (!current || current.day !== today) {
    dailyUserUsage.set(userId, { day: today, count: 1 });
    return { allowed: true, remaining: DAILY_USER_LIMIT - 1 };
  }
  if (current.count >= DAILY_USER_LIMIT) {
    return { allowed: false, remaining: 0 };
  }
  current.count += 1;
  return { allowed: true, remaining: DAILY_USER_LIMIT - current.count };
}

const LIVE_SEARCH_REGEX =
  /\b(2025|2026|2027|latest|today|aaj|kal|news|weather|mausam|khabar|price|rate|bhav|scheme|yojana|pm kisan|scholarship|result|exam date|train|score|winner|who won|current|last date|new rule|cutoff|budget|holiday|chhutti|aadhaar|pan card|ration)\b/i;

function isValidGeminiKey(key?: string): key is string {
  const k = (key || '').trim();
  return k.startsWith('AIza') || k.startsWith('AQ.');
}

async function resolveGeminiKeys(): Promise<string[]> {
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

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const HINGLISH_REGEX =
  /\b(kya|kaise|kaisi|kaun|kab|kahan|kyu|kyon|samjhao|samjho|samjha|batao|bata|likho|likh|karo|karna|chahiye|hai|hain|mera|meri|mere|apna|aap|aapki|tum|bhai|yaar|dawai|yojana|paisa|paise|kitna|kitne|kaam|ghar|banao|dedo|dekho|pehle|baad|mein|nahi|haan|theek|accha|madad|sawal|jawab|padhai|puchho|turant|asaan|easy)\b/i;

function detectMessageLanguage(
  prompt: string,
  history: HistoryMsg[],
  requested: EverydayLang
): 'en' | 'hi' | 'hinglish' {
  if (requested === 'hi' || requested === 'hinglish' || requested === 'en') {
    return requested;
  }
  if (DEVANAGARI_REGEX.test(prompt)) return 'hi';
  if (HINGLISH_REGEX.test(prompt)) return 'hinglish';
  for (let i = history.length - 1; i >= 0; i--) {
    const msg = history[i];
    if (msg?.role === 'user' && msg.content) {
      if (DEVANAGARI_REGEX.test(msg.content)) return 'hi';
      if (HINGLISH_REGEX.test(msg.content)) return 'hinglish';
    }
  }
  return 'en';
}

function buildLeanEverydayPrompt(
  mode: EverydayMode,
  lang: EverydayLang,
  detectedLang: 'en' | 'hi' | 'hinglish',
  hasFiles: boolean
): string {
  const langRule =
    lang === 'auto'
      ? `Match the user's exact language and script automatically (currently leaning ${
          detectedLang === 'hi' ? 'Hindi (Devanagari)' : detectedLang === 'hinglish' ? 'Hinglish' : 'plain English'
        }): if they write in Hindi Devanagari, answer in simple Hindi; if they write in Hinglish (Hindi in English letters), answer in natural Hinglish; if they write in English or any other language, answer in that same simple everyday language.`
      : detectedLang === 'hi'
        ? 'Always reply in clear, warm, everyday simple Hindi (Devanagari script). Avoid difficult English jargon unless helpful in brackets.'
        : detectedLang === 'hinglish'
          ? 'Always reply in natural, easy-to-read Hinglish (Hindi written in English letters, the way Indians talk on WhatsApp).'
          : 'Reply in plain, friendly, everyday English using simple short sentences.';

  const modeRule: Record<EverydayMode, string> = {
    ask: 'Give direct, practical, 3-to-6 line answers with clear bullet points when helpful.',
    study:
      'Explain concepts step-by-step like a patient Indian school/college teacher, using an everyday real-life example first.',
    photo:
      'Read any uploaded letter, bill, form, medicine label, crop photo, or notebook carefully. Summarize what it means, key dates/amounts/warnings, and exact next steps.',
    write:
      'Write clean, ready-to-use applications, letters, WhatsApp messages, notices, or resumes that the user can copy immediately.',
  };

  const fileNote = hasFiles
    ? ' Inspect attached image(s)/PDF carefully and explain clearly.'
    : '';

  return [
    'You are KAI AI, a helpful everyday personal assistant built for students, teachers, families, and everyday phone users.',
    langRule,
    `${modeRule[mode] || modeRule.ask}${fileNote}`,
    'For math or science formulas, use clean plain Unicode (e.g. CO₂, H₂O, →, ×, ÷, ²) instead of raw LaTeX ($...$, \\text{}, \\xrightarrow).',
    'Never show technical developer jargon, raw system details, or robotic filler like "As an AI language model". Keep answers honest and easy to listen to out loud.',
  ].join(' ');
}

function buildFollowUps(mode: EverydayMode, lang: EverydayLang): string[] {
  if (lang === 'hi') {
    if (mode === 'study') return ['इसे और आसान उदाहरण से समझाओ', 'इसके 3 महत्वपूर्ण प्रश्न दो', 'छोटा सारांश बताओ'];
    if (mode === 'photo') return ['क्या इसमें कोई जरूरी तारीख या चेतावनी है?', 'इसका हिंदी में छोटा संदेश बनाओ', 'आगे क्या करना चाहिए?'];
    if (mode === 'write') return ['इसे थोड़ा और छोटा करो', 'इसे अंग्रेजी में भी लिखो', 'WhatsApp संदेश की तरह बनाओ'];
    return ['इसे आसान शब्दों में समझाओ', 'इसमें जरूरी मुख्य बातें क्या हैं?', 'उदाहरण के साथ बताओ'];
  }
  if (lang === 'hinglish') {
    if (mode === 'study') return ['Aur simple example se samjhao', 'Iske 3 important questions do', 'Short summary batao'];
    if (mode === 'photo') return ['Kya isme koi zaroori date ya warning hai?', 'Iska short WhatsApp message banao', 'Ab aage kya karna chahiye?'];
    if (mode === 'write') return ['Ise thoda aur chhota karo', 'Hindi mein bhi likh do', 'Formal version banao'];
    return ['Simple points mein samjhao', 'Main zaroori baatein kya hain?', 'Ek real example do'];
  }
  if (mode === 'study') return ['Explain with a simpler example', 'Give 3 practice questions', 'Quick 3-bullet summary'];
  if (mode === 'photo') return ['Are there important dates or warnings?', 'Write a short WhatsApp summary', 'What should I do next?'];
  if (mode === 'write') return ['Make it shorter', 'Translate to Hindi', 'Write a polite formal version'];
  return ['Explain in simpler words', 'List the key takeaways', 'Give a practical example'];
}

function getCachedEntry(key: string): CachedReply | null {
  const hit = everydayResponseCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    everydayResponseCache.delete(key);
    return null;
  }
  return hit;
}

function setCachedEntry(key: string, value: CachedReply) {
  if (everydayResponseCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = everydayResponseCache.keys().next().value;
    if (oldestKey) everydayResponseCache.delete(oldestKey);
  }
  everydayResponseCache.set(key, value);
}

/**
 * Standalone Everyday KAI AI streaming endpoint (completely separate from Kollabrix /api/spark/chat).
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkIpRateLimit(`kai-everyday:${ip}`, 35, 5 * 60 * 1000, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many quick questions — please wait a minute and try again.' },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const {
      mode = 'ask',
      lang = 'auto',
      userMessage = '',
      messages = [],
      attachments = [],
      webSearch = 'auto',
    }: {
      mode?: EverydayMode;
      lang?: EverydayLang;
      userMessage?: string;
      messages?: HistoryMsg[];
      attachments?: AttachmentInput[];
      webSearch?: 'auto' | boolean;
    } = body;

    const cleanPrompt =
      String(userMessage || '').trim() || 'Please read and explain this attached photo or document simply.';
    const safeAttachments = Array.isArray(attachments) ? attachments.slice(0, 3) : [];
    const safeHistory = Array.isArray(messages) ? messages.slice(-8) : [];
    const detectedLang = detectMessageLanguage(cleanPrompt, safeHistory, lang);

    // Require authenticated user before consuming Gemini tokens
    let userId: string | null = null;
    try {
      const serverClient = createServerSupabaseClient();
      const { data: { user } } = await serverClient.auth.getUser();
      userId = user?.id || null;
    } catch {}

    if (!userId) {
      return NextResponse.json(
        { error: 'Please log in to use KAI AI.', code: 'AUTH_REQUIRED' },
        { status: 401 }
      );
    }

    const quota = consumeDailyUserQuota(userId);
    if (!quota.allowed) {
      return NextResponse.json(
        { error: `Daily free limit (${DAILY_USER_LIMIT} chats/day) reached. Please come back tomorrow!` },
        { status: 429 }
      );
    }

    const enableWeb =
      webSearch === true || (webSearch === 'auto' && LIVE_SEARCH_REGEX.test(cleanPrompt));

    const cacheKey =
      safeAttachments.length === 0 && safeHistory.length === 0
        ? `${mode}|${detectedLang}|${enableWeb ? 'w' : 'o'}|${cleanPrompt.toLowerCase()}`
        : null;

    const followUps = buildFollowUps(mode, detectedLang);
    const encoder = new TextEncoder();
    const sendSse = (ctrl: ReadableStreamDefaultController, event: string, data: any) => {
      ctrl.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
    };

    if (cacheKey) {
      const cached = getCachedEntry(cacheKey);
      if (cached) {
        const cachedStream = new ReadableStream({
          start(ctrl) {
            sendSse(ctrl, 'meta', { cached: true, webUsed: enableWeb, model: 'KAI AI', detectedLang });
            sendSse(ctrl, 'delta', { text: cached.text });
            if (cached.sources.length > 0) {
              sendSse(ctrl, 'sources', { sources: cached.sources });
            }
            sendSse(ctrl, 'done', { followUps, cached: true, detectedLang, userId: Boolean(userId) });
            ctrl.close();
          },
        });
        return new Response(cachedStream, {
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
          },
        });
      }
    }

    const keys = await resolveGeminiKeys();
    if (keys.length === 0) {
      return NextResponse.json({ error: 'KAI AI service key is not configured.' }, { status: 503 });
    }

    const systemPrompt = buildLeanEverydayPrompt(mode, lang, detectedLang, safeAttachments.length > 0);
    const contents: Array<{ role: 'user' | 'model'; parts: Array<any> }> = [];
    for (const h of safeHistory) {
      if (!h?.content) continue;
      contents.push({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      });
    }

    const userParts: Array<any> = [{ text: cleanPrompt }];
    for (const att of safeAttachments) {
      if (att?.base64 && att?.mimeType) {
        userParts.push({
          inlineData: {
            mimeType: att.mimeType,
            data: att.base64,
          },
        });
      }
    }
    contents.push({ role: 'user', parts: userParts });

    let upstreamResponse: Response | null = null;
    for (const model of FAST_MODELS) {
      for (const apiKey of keys.slice(0, 2)) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 20000);
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

          const reqBody: Record<string, any> = {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature: mode === 'study' ? 0.35 : 0.6,
              maxOutputTokens: 1600,
              ...((model.includes('2.5') || model.includes('3-')) && model.includes('flash')
                ? { thinkingConfig: { thinkingBudget: 0 } }
                : {}),
            },
          };
          if (enableWeb) {
            reqBody.tools = [{ googleSearch: {} }];
          }

          const res = await fetch(url, {
            method: 'POST',
            signal: controller.signal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reqBody),
          });
          clearTimeout(timer);

          if (res.ok && res.body) {
            upstreamResponse = res;
            break;
          }
          if (res.status === 400 || res.status === 404) break;
        } catch {
          break;
        }
      }
      if (upstreamResponse) break;
    }

    if (!upstreamResponse || !upstreamResponse.body) {
      return NextResponse.json({ error: 'Unable to reach KAI AI right now. Please try again.' }, { status: 502 });
    }

    const reader = upstreamResponse.body.getReader();
    const decoder = new TextDecoder();

    const sseStream = new ReadableStream({
      async start(ctrl) {
        let buf = '';
        let fullText = '';
        const sourcesMap = new Map<string, SourceCitation>();

        sendSse(ctrl, 'meta', { cached: false, webUsed: enableWeb, model: 'KAI AI' });

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const lines = buf.split('\n');
            buf = lines.pop() || '';

            for (const rawLine of lines) {
              const trimmed = rawLine.trim();
              if (!trimmed.startsWith('data:')) continue;
              const jsonStr = trimmed.slice(5).trim();
              if (!jsonStr || jsonStr === '[DONE]') continue;

              try {
                const parsed = JSON.parse(jsonStr);
                const candidate = parsed?.candidates?.[0];
                const parts = candidate?.content?.parts || [];
                for (const part of parts) {
                  if (part?.text && !part?.thought) {
                    fullText += part.text;
                    sendSse(ctrl, 'delta', { text: part.text });
                  }
                }

                const chunks = candidate?.groundingMetadata?.groundingChunks || [];
                for (const chunk of chunks) {
                  const uri = chunk?.web?.uri;
                  const title = chunk?.web?.title || uri;
                  if (uri && !sourcesMap.has(uri)) {
                    sourcesMap.set(uri, { title, uri });
                  }
                }
              } catch {}
            }
          }
        } catch {}

        const sources = Array.from(sourcesMap.values()).slice(0, 5);
        if (sources.length > 0) {
          sendSse(ctrl, 'sources', { sources });
        }

        if (cacheKey && fullText.trim().length > 0) {
          setCachedEntry(cacheKey, {
            text: fullText,
            sources,
            expiresAt: Date.now() + CACHE_TTL_MS,
          });
        }

        const finalDetectedLang = DEVANAGARI_REGEX.test(fullText)
          ? 'hi'
          : HINGLISH_REGEX.test(fullText)
            ? 'hinglish'
            : detectedLang;
        const finalFollowUps = buildFollowUps(mode, finalDetectedLang);
        sendSse(ctrl, 'done', { followUps: finalFollowUps, cached: false, detectedLang: finalDetectedLang });
        ctrl.close();
      },
    });

    return new Response(sseStream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Unexpected KAI AI server error.' },
      { status: 500 }
    );
  }
}
