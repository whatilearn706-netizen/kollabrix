import { NextRequest, NextResponse } from 'next/server';
import { checkIpRateLimit, getClientIp } from '@/lib/security/ipRateLimit';
import {
  consumeWeightedKaiQuota,
  DAILY_POINT_LIMIT,
  getAuthenticatedKaiUser,
  getKaiAdminClient,
  getSharedCachedReply,
  loadUserMemoryFacts,
  resolveGeminiKeys,
  setSharedCachedReply,
} from '@/lib/kai-ai/supabaseAdmin';
import {
  extractWebPagesFromPrompt,
  partitionAttachmentsForGemini,
  type AttachmentPayload,
} from '@/lib/kai-ai/contentExtractors';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export type EverydayMode = 'ask' | 'study' | 'photo' | 'write';
export type EverydayLang = 'auto' | 'en' | 'hi' | 'hinglish';

interface HistoryMsg {
  role: 'user' | 'assistant';
  content: string;
}

interface SourceCitation {
  title: string;
  uri: string;
}

const FAST_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
];
const MAX_PROMPT_CHARS = 3500;

const LIVE_SEARCH_REGEX =
  /\b(2025|2026|2027|latest|today|aaj|kal|news|weather|mausam|khabar|price|rate|bhav|scheme|yojana|pm kisan|scholarship|result|exam date|train|score|winner|who won|current|last date|new rule|cutoff|budget|holiday|chhutti|aadhaar|pan card|ration)\b/i;

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const HINGLISH_REGEX =
  /\b(kya|kaise|kaisi|kaun|kab|kahan|kyu|kyon|samjhao|samjho|samjha|batao|bata|likho|likh|karo|karna|chahiye|hai|hain|mera|meri|mere|apna|aap|aapki|tum|bhai|yaar|dawai|yojana|paisa|paise|kitna|kitne|kaam|ghar|banao|dedo|dekho|pehle|baad|mein|nahi|haan|theek|accha|madad|sawal|jawab|padhai|puchho|turant|asaan|easy)\b/i;

const EXPLICIT_MEMORY_REGEX =
  /\b(remember that|remember i|yaad rakhna|yaad rakh|mera naam|my name is|i am in class|main class|i live in|reply concisely|always reply in)\b/i;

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

function buildLeanEverydayPrompt(params: {
  mode: EverydayMode;
  lang: EverydayLang;
  detectedLang: 'en' | 'hi' | 'hinglish';
  hasFiles: boolean;
  memoryFacts: string[];
}): string {
  const { mode, lang, detectedLang, hasFiles, memoryFacts } = params;
  const langRule =
    lang === 'auto'
      ? `Match the user's exact language and script automatically (currently leaning ${
          detectedLang === 'hi' ? 'Hindi (Devanagari)' : detectedLang === 'hinglish' ? 'Hinglish' : 'plain English'
        }): if they write in Hindi Devanagari, answer in simple Hindi; if they write in Hinglish (Hindi in English letters), answer in natural Hinglish; if they write in English or any other language, answer in that same simple everyday language.`
      : detectedLang === 'hi'
        ? 'Always reply in clear, warm, everyday simple Hindi (Devanagari script).'
        : detectedLang === 'hinglish'
          ? 'Always reply in natural, easy-to-read Hinglish (Hindi written in English letters).'
          : 'Reply in plain, friendly, everyday English using simple short sentences.';

  const modeRule: Record<EverydayMode, string> = {
    ask: 'Give direct, practical answers with clear structure.',
    study:
      'Explain concepts step-by-step like a patient Indian school/college teacher, using an everyday real-life example first.',
    photo:
      'Read any uploaded letter, bill, form, document, spreadsheet, medicine strip, or notebook carefully. Lead immediately with the single most important takeaway, final solved value, due amount, date, or urgent action in **bold**, followed by plain supporting details underneath.',
    write:
      'Write clean, ready-to-use applications, letters, WhatsApp messages, notices, or resumes that the user can copy immediately.',
  };

  const formatRule =
    mode === 'write'
      ? 'Output the requested message or document cleanly without adding unnecessary summary headers.'
      : 'RESPONSE FORMAT RULE: Whenever the user asks a factual question, problem, comparison, summary, yes/no question, or uploads a photo/document/URL, put the direct quick answer or main result FIRST on line 1 wrapped in **bold** (max 1-2 short sentences — only the key answer/value, nothing else bolded there), add a blank line, and then give a short clear explanation in normal plain text below. Never bold entire paragraphs. Skip this bold header only for casual greetings ("hi", "kaise ho") or stories/poems.';

  const parts = [
    'You are KAI AI, a helpful everyday personal assistant built for students, teachers, families, and everyday phone users.',
    langRule,
    `${modeRule[mode] || modeRule.ask}${hasFiles ? ' Inspect attached files/URLs carefully and answer clearly.' : ''}`,
    formatRule,
    'For math or science formulas, use clean plain Unicode (e.g. CO₂, H₂O, →, ×, ÷, ²) instead of raw LaTeX ($...$, \\text{}, \\xrightarrow).',
    'Never show developer jargon or robotic filler like "As an AI language model".',
  ];

  if (memoryFacts.length > 0) {
    parts.push(`Remembered preferences/context about this user: ${memoryFacts.join(' | ')}`);
  }

  return parts.join(' ');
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

function computeWeightedPointCost(params: {
  promptLength: number;
  attachmentCount: number;
  enableWeb: boolean;
  hasExplicitUrls: boolean;
}): number {
  if (params.enableWeb) return 25;
  if (params.attachmentCount > 0) return 15;
  if (params.promptLength > 400 || params.hasExplicitUrls) return 10;
  return 1;
}

async function maybeSaveExplicitMemory(userId: string, prompt: string) {
  if (!EXPLICIT_MEMORY_REGEX.test(prompt) || prompt.length > 220) return;
  const admin = getKaiAdminClient();
  if (!admin) return;
  try {
    const current = await loadUserMemoryFacts(userId);
    if (!current.enabled) return;
    const cleanedFact = prompt.replace(/\s+/g, ' ').trim().slice(0, 140);
    if (current.facts.some((f) => f.text.toLowerCase() === cleanedFact.toLowerCase())) return;
    const nextFacts = [
      { id: `mem-${Date.now()}`, text: cleanedFact, createdAt: new Date().toISOString() },
      ...current.facts,
    ].slice(0, 25);
    await admin.from('kai_user_memory').upsert(
      { user_id: userId, enabled: current.enabled, facts: nextFacts, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
  } catch {}
}

/**
 * Standalone KAI AI streaming chat endpoint with:
 * - Supabase cluster-safe 60 weighted points/day quota
 * - Cluster-shared Postgres response cache
 * - Safe URL reading + DOCX/XLSX/CSV/TXT parsing
 * - Lightweight user memory + auto language detection
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkIpRateLimit(`kai-everyday:${ip}`, 40, 5 * 60 * 1000, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many quick requests — please wait a minute and try again.' },
        { status: 429 }
      );
    }

    const user = await getAuthenticatedKaiUser();
    if (!user?.id) {
      return NextResponse.json(
        { error: 'Please log in to use KAI AI.', code: 'AUTH_REQUIRED' },
        { status: 401 }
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
      attachments?: AttachmentPayload[];
      webSearch?: 'auto' | boolean;
    } = body;

    const rawPrompt = String(userMessage || '').trim();
    if (rawPrompt.length > MAX_PROMPT_CHARS) {
      return NextResponse.json(
        {
          error: `Message is too long (${rawPrompt.length} chars). Free plan supports up to ${MAX_PROMPT_CHARS} characters per message.`,
          code: 'PROMPT_TOO_LONG',
        },
        { status: 400 }
      );
    }

    const cleanPrompt = rawPrompt || 'Please read and explain the attached photo or document simply.';
    const safeAttachments = Array.isArray(attachments) ? attachments.slice(0, 1) : [];
    const safeHistory = Array.isArray(messages) ? messages.slice(-4) : [];
    const detectedLang = detectMessageLanguage(cleanPrompt, safeHistory, lang);

    const extractedUrls = await extractWebPagesFromPrompt(cleanPrompt);
    const hasExplicitUrls = extractedUrls.length > 0;
    const enableWeb =
      !hasExplicitUrls &&
      (webSearch === true || (webSearch === 'auto' && LIVE_SEARCH_REGEX.test(cleanPrompt)));

    const requiredPoints = computeWeightedPointCost({
      promptLength: cleanPrompt.length,
      attachmentCount: safeAttachments.length,
      enableWeb,
      hasExplicitUrls,
    });

    const quota = await consumeWeightedKaiQuota({
      userId: user.id,
      points: requiredPoints,
      isWeb: enableWeb,
    });

    if (!quota.allowed) {
      const errMsg =
        quota.denialReason === 'GLOBAL_CAP'
          ? 'Daily capacity is temporarily full — resets at midnight IST, or upgrade to KAI Go for uninterrupted access.'
          : "You've reached today's free limit. Limits reset at midnight IST, or upgrade for expanded access.";
      return NextResponse.json(
        {
          error: errMsg,
          code: quota.denialReason || 'QUOTA_EXCEEDED',
          activePlan: quota.activePlan,
          pointsUsed: quota.pointsUsed,
          dailyLimit: quota.dailyLimit,
          lifetimeImagesUsed: quota.lifetimeImagesUsed,
          requiredPoints,
        },
        { status: 429 }
      );
    }

    const memory = await loadUserMemoryFacts(user.id);
    const memoryTexts = memory.enabled ? memory.facts.map((f) => f.text) : [];
    const canUseCache =
      safeAttachments.length === 0 &&
      safeHistory.length === 0 &&
      !hasExplicitUrls &&
      memoryTexts.length === 0;
    const cacheKey = canUseCache
      ? `kai:${mode}|${detectedLang}|${enableWeb ? 'w' : 'o'}|${cleanPrompt.toLowerCase()}`
      : null;

    const followUps = buildFollowUps(mode, detectedLang);
    const encoder = new TextEncoder();
    const sendSse = (ctrl: ReadableStreamDefaultController, event: string, data: any) => {
      ctrl.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
    };

    if (cacheKey) {
      const cached = await getSharedCachedReply(cacheKey);
      if (cached) {
        const cachedStream = new ReadableStream({
          start(ctrl) {
            sendSse(ctrl, 'meta', {
              cached: true,
              webUsed: enableWeb,
              model: 'KAI AI',
              detectedLang,
              activePlan: quota.activePlan,
              pointsUsed: quota.pointsUsed,
              dailyLimit: quota.dailyLimit,
            });
            sendSse(ctrl, 'delta', { text: cached.text });
            if (cached.sources.length > 0) {
              sendSse(ctrl, 'sources', { sources: cached.sources });
            }
            sendSse(ctrl, 'done', {
              followUps,
              cached: true,
              detectedLang,
              activePlan: quota.activePlan,
              pointsUsed: quota.pointsUsed,
              dailyLimit: quota.dailyLimit,
            });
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

    const { inlineParts, extractedDocsText } = await partitionAttachmentsForGemini(safeAttachments);
    const urlContextBlocks = extractedUrls.map(
      (u) => `--- Website: ${u.title} (${u.url}) ---\n${u.text}`
    );

    const enrichedPromptParts = [cleanPrompt];
    if (extractedDocsText.length > 0) {
      enrichedPromptParts.push(`\n[Uploaded File Content]\n${extractedDocsText.join('\n\n')}`);
    }
    if (urlContextBlocks.length > 0) {
      enrichedPromptParts.push(`\n[Fetched Web Page Content]\n${urlContextBlocks.join('\n\n')}`);
    }

    const systemPrompt = buildLeanEverydayPrompt({
      mode,
      lang,
      detectedLang,
      hasFiles: safeAttachments.length > 0 || urlContextBlocks.length > 0,
      memoryFacts: memoryTexts,
    });

    const contents: Array<{ role: 'user' | 'model'; parts: Array<any> }> = [];
    for (const h of safeHistory) {
      if (!h?.content) continue;
      contents.push({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      });
    }
    contents.push({
      role: 'user',
      parts: [{ text: enrichedPromptParts.join('\n') }, ...inlineParts],
    });

    let upstreamResponse: Response | null = null;
    for (const model of FAST_MODELS) {
      for (const apiKey of keys.slice(0, 2)) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 22000);
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

          const reqBody: Record<string, any> = {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature: mode === 'study' ? 0.35 : 0.6,
              maxOutputTokens:
                quota.activePlan === 'pro' ? 1100 : quota.activePlan === 'go' ? 850 : 650,
              ...(model === 'gemini-3.1-flash-lite' || model === 'gemini-3-flash-preview'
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
          if (res.status === 404) break;
        } catch {
          continue;
        }
      }
      if (upstreamResponse) break;
    }

    if (!upstreamResponse || !upstreamResponse.body) {
      return NextResponse.json({ error: 'Unable to reach KAI AI right now. Please try again.' }, { status: 502 });
    }

    if (memory.enabled) {
      void maybeSaveExplicitMemory(user.id, cleanPrompt);
    }

    const reader = upstreamResponse.body.getReader();
    const decoder = new TextDecoder();
    const urlSources: SourceCitation[] = extractedUrls.map((u) => ({ title: u.title, uri: u.url }));

    const sseStream = new ReadableStream({
      async start(ctrl) {
        let buf = '';
        let fullText = '';
        const sourcesMap = new Map<string, SourceCitation>(urlSources.map((s) => [s.uri, s]));

        sendSse(ctrl, 'meta', {
          cached: false,
          webUsed: enableWeb || hasExplicitUrls,
          model: 'KAI AI',
          activePlan: quota.activePlan,
          pointsUsed: quota.pointsUsed,
          dailyLimit: quota.dailyLimit,
        });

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
          void setSharedCachedReply(cacheKey, fullText, sources);
        }

        const finalDetectedLang = DEVANAGARI_REGEX.test(fullText)
          ? 'hi'
          : HINGLISH_REGEX.test(fullText)
            ? 'hinglish'
            : detectedLang;
        const finalFollowUps = buildFollowUps(mode, finalDetectedLang);
        sendSse(ctrl, 'done', {
          followUps: finalFollowUps,
          cached: false,
          detectedLang: finalDetectedLang,
          activePlan: quota.activePlan,
          pointsUsed: quota.pointsUsed,
          dailyLimit: quota.dailyLimit,
        });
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
