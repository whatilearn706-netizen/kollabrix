import { NextRequest, NextResponse } from 'next/server';
import { checkIpRateLimit, getClientIp } from '@/lib/security/ipRateLimit';
import {
  consumeSmartKaiUsage,
  getAuthenticatedKaiUser,
  getKaiAdminClient,
  getKaiUserSubscription,
  loadUserMemoryFacts,
  reconcileActualKaiSpend,
  resolveGeminiKeys,
  resolveOpenAiKeys,
  selectRelevantMemoryFacts,
} from '@/lib/kai-ai/supabaseAdmin';
import { maybeExtractAutoMemory } from '@/lib/kai-ai/autoMemory';
import {
  buildSmartCacheMeta,
  lookupSmartCachedAnswer,
  storeSmartCachedAnswer,
} from '@/lib/kai-ai/cacheEngine';
import {
  extractWebPagesFromPrompt,
  partitionAttachmentsForGemini,
  type AttachmentPayload,
} from '@/lib/kai-ai/contentExtractors';
import {
  buildFollowUps,
  buildOptimizedEverydayPrompt,
  detectMessageLanguage,
  detectQuestionIntent,
  DEVANAGARI_REGEX,
  HINGLISH_REGEX,
  type EverydayLang,
  type EverydayMode,
} from '@/lib/kai-ai/everydayPromptEngine';
import {
  openOpenAiStream,
  parseOpenAiSsePayload,
  shouldPreferOpenAi,
} from '@/lib/kai-ai/providerRouter';

export type { EverydayMode, EverydayLang };

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface HistoryMsg {
  role: 'user' | 'assistant';
  content: string;
}

interface SourceCitation {
  title: string;
  uri: string;
}

const LITE_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
];
const PRO_MODELS = ['gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'];
const GO_OCR_MODELS = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite'];

const LIVE_SEARCH_REGEX =
  /\b(live score|cricket score|match score|weather today|aaj ka mausam|mausam today|breaking news|today news|aaj ki khabar|gold rate today|silver rate|petrol price|diesel price|share price|stock price|nifty|sensex|exchange rate|who won yesterday|latest 202[6-9]|exam date 202[6-9]|result date 202[6-9]|pm kisan status|current cm|current pm)\b/i;

const COMPLEX_PRO_REGEX =
  /\b(code|bug|debug|prove|derive|calculate|equation|matrix|integral|algorithm|compare|analyze|strategy|sql|react|python|c\+\+|java|javascript|typescript|explain|why)\b/i;

const EXPLICIT_MEMORY_REGEX =
  /\b(remember that|remember i|yaad rakhna|yaad rakh|mera naam|my name is|i am in class|main class|i live in|reply concisely|always reply in)\b/i;

const IDENTITY_PROBE_REGEX =
  /(which\s+(ai|llm|model)|what\s+(ai|llm|model)\s+(are|is|do|does)\s+(you|this|tellver|it)|are\s+you\s+(gemini|google|chatgpt|gpt|openai|claude|groq|grok|llama)|is\s+(gemini|google|openai|chatgpt|groq|grok)|gemini\s+api(\s+key)?|api\s*key\s+(is|are|used|using)|who\s+(made|built|created|trained|owns)\s+(you|tellver)|who\s+are\s+you|what\s+is\s+tellver|konsa\s+(ai|model)|kaun\s*sa\s*(ai|model)|tum\s+kaun\s+ho|aap\s+kaun\s+ho|kisne\s+banaya|किसने\s+बनाया|कौन\s*सा\s*(ai|मॉडल))/i;

async function maybeSaveExplicitMemory(userId: string, prompt: string, mode: EverydayMode = 'ask') {
  if (!EXPLICIT_MEMORY_REGEX.test(prompt) || prompt.length > 220) return;
  const admin = getKaiAdminClient();
  if (!admin) return;
  const maxFacts = mode === 'dost' ? 150 : 25;
  try {
    const current = await loadUserMemoryFacts(userId, maxFacts);
    if (!current.enabled) return;
    const cleanedFact = prompt.replace(/\s+/g, ' ').trim().slice(0, 140);
    if (current.facts.some((f) => f.text.toLowerCase() === cleanedFact.toLowerCase())) return;
    const nextFacts = [
      { id: `mem-${Date.now()}`, text: cleanedFact, createdAt: new Date().toISOString() },
      ...current.facts,
    ].slice(0, maxFacts);
    await admin.from('kai_user_memory').upsert(
      { user_id: userId, enabled: current.enabled, facts: nextFacts, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
  } catch {}
}

function buildInstantSseResponse(params: {
  text: string;
  mode: EverydayMode;
  detectedLang: 'en' | 'hi' | 'hinglish';
  activePlan: string;
  sources?: SourceCitation[];
}) {
  const { text, mode, detectedLang, activePlan, sources = [] } = params;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(ctrl) {
      const emit = (event: string, data: any) => {
        ctrl.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      emit('meta', { cached: true, webUsed: false, model: 'Tellver', detectedLang, activePlan, tierMode: 'fast' });
      emit('delta', { text });
      if (sources.length > 0) emit('sources', { sources });
      emit('done', {
        followUps: buildFollowUps(mode, detectedLang),
        cached: true,
        detectedLang,
        activePlan,
        tierMode: 'fast',
      });
      ctrl.close();
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' },
  });
}

async function openGeminiStream(params: {
  keys: string[];
  modelList: string[];
  systemPrompt: string;
  contents: Array<{ role: 'user' | 'model'; parts: Array<any> }>;
  temperature: number;
  maxOutputTokens: number;
  useGoogleSearch: boolean;
  allowLightThinking?: boolean;
}) {
  const { keys, modelList, systemPrompt, contents, temperature, maxOutputTokens, useGoogleSearch, allowLightThinking } = params;
  for (const model of modelList) {
    for (const apiKey of keys.slice(0, 2)) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 24000);
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;
        const reqBody: Record<string, any> = {
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature,
            maxOutputTokens,
            ...(model === 'gemini-3.1-flash-lite'
              ? { thinkingConfig: { thinkingBudget: 0 } }
              : model === 'gemini-3-flash-preview'
                ? { thinkingConfig: { thinkingBudget: allowLightThinking ? 256 : 0 } }
                : {}),
          },
        };
        if (useGoogleSearch) reqBody.tools = [{ googleSearch: {} }];

        const res = await fetch(url, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reqBody),
        });
        clearTimeout(timer);
        if (res.ok && res.body) return { response: res, model };
        if (res.status === 404) break;
      } catch {
        continue;
      }
    }
  }
  return null;
}

/**
 * Adaptive Tellver AI streaming endpoint combining ultra-fast Groq conversational routing
 * with automatic Gemini multimodal/search/overflow failover + Postgres hard spend ceilings.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkIpRateLimit(`kai-everyday:${ip}`, 45, 5 * 60 * 1000, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many quick requests — please wait a minute and try again.' }, { status: 429 });
    }

    const user = await getAuthenticatedKaiUser();
    if (!user?.id) {
      return NextResponse.json({ error: 'Please log in to use Tellver.', code: 'AUTH_REQUIRED' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });

    const {
      threadId = 'default',
      mode = 'ask',
      lang = 'auto',
      userMessage = '',
      messages = [],
      attachments = [],
      webSearch = 'auto',
    }: {
      threadId?: string;
      mode?: EverydayMode;
      lang?: EverydayLang;
      userMessage?: string;
      messages?: HistoryMsg[];
      attachments?: AttachmentPayload[];
      webSearch?: 'auto' | boolean;
    } = body;

    const cleanPrompt = String(userMessage || '').trim().slice(0, 24000) || 'Please read and explain the attached photo or document simply.';
    const rawAttachments = Array.isArray(attachments) ? attachments.slice(0, 3) : [];
    const rawHistory = Array.isArray(messages) ? messages : [];
    const detectedLang = detectMessageLanguage(cleanPrompt, rawHistory.slice(-4), lang);

    if (rawAttachments.length === 0 && IDENTITY_PROBE_REGEX.test(cleanPrompt)) {
      const sub = await getKaiUserSubscription(user.id);
      const tierLabel = sub.plan === 'pro' || sub.plan === 'shop_pro_pass' ? 'Tellver T1 Pro' : 'Tellver T1 Go';
      const identityReply =
        detectedLang === 'hi'
          ? `**मैं Tellver AI हूँ (${tierLabel} द्वारा संचालित)** — भारतीय छात्रों, परिवारों और रोज़मर्रा के कामों के लिए बनाया गया आपका अपना स्मार्ट AI सहायक।\n\n• **मॉडल:** मैं **Tellver T1** इंजन पर चलता हूँ, जो फोटो से सवाल हल करने और सरल हिंदी, हिंग्लिश व इंग्लिश में जवाब देने के लिए तैयार किया गया है।`
          : detectedLang === 'hinglish'
            ? `**Main Tellver AI hoon (${tierLabel} powered)** — Indian students, families aur everyday users ke liye banaya gaya aapka personal smart AI assistant.\n\n• **AI Engine:** Main **Tellver T1** architecture par chalta hoon, jo photo homework solve, study notes aur simple Hindi, Hinglish & English answers ke liye tune kiya gaya hai.`
            : `**I am Tellver — powered by ${tierLabel}.**\n\n• **Built as Tellver AI:** I run on the **Tellver T1** intelligence stack, designed for natural conversations, photo homework solving, and everyday guidance in **English, Hindi & Hinglish**.`;
      return buildInstantSseResponse({ text: identityReply, mode, detectedLang, activePlan: sub.plan });
    }

    const extractedUrls = await extractWebPagesFromPrompt(cleanPrompt);
    const hasExplicitUrls = extractedUrls.length > 0;
    const wantsLiveWeb = !hasExplicitUrls && (webSearch === true || (webSearch === 'auto' && LIVE_SEARCH_REGEX.test(cleanPrompt)));

    if (wantsLiveWeb) {
      const sub = await getKaiUserSubscription(user.id);
      if (sub.plan === 'free' || sub.plan === 'shop_pass') {
        const noticeText =
          detectedLang === 'hi'
            ? '**आज का लाइव मौसम, क्रिकेट स्कोर या ताज़ा भाव जानने के लिए Live Web Search चाहिए (जो T1 Go प्लान में उपलब्ध है)।**\n\n• आप यहाँ **पढ़ाई, गणित, कोडिंग, फोटो/बिल समझने या बातचीत** आराम से जारी रख सकते हैं!'
            : detectedLang === 'hinglish'
              ? '**Aaj ka live weather, cricket score ya daily rate jaanne ke liye Live Web Search chahiye (jo T1 Go mein milta hai).**\n\n• Baaki **padhai, math, coding, photo/bill samajhna ya baatein** aap yahan pooch sakte hain!'
              : "**Live real-time updates (today's weather, live scores, daily market rates) require Live Web Search in T1 Go.**\n\n• You can keep asking any **study, math, coding, writing, or conversation** right here!";
        return buildInstantSseResponse({ text: noticeText, mode, detectedLang, activePlan: sub.plan });
      }
    }

    const estInputChars =
      cleanPrompt.length +
      rawHistory.slice(-6).reduce((s, m) => s + String(m?.content || '').length, 0) +
      rawAttachments.length * 1800 +
      extractedUrls.reduce((s, u) => s + u.text.length, 0);

    const usage = await consumeSmartKaiUsage({
      userId: user.id,
      isImage: false,
      isWeb: wantsLiveWeb,
      hasAttachment: rawAttachments.length > 0,
      threadId: String(threadId || 'default'),
      estInputChars,
    });

    if (!usage.allowed) {
      const code = usage.denialReason || 'QUOTA_EXCEEDED';
      const errMsg =
        code === 'CHAT_TURN_LIMIT'
          ? 'This conversation reached its free reply limit. Start a New Chat to keep asking, or upgrade to T1 Go for longer uninterrupted chats.'
          : code === 'ATTACHMENT_LIMIT'
            ? 'Daily photo & file upload limit reached — you can still ask text questions anytime, or upgrade to T1 Go.'
            : code === 'GLOBAL_CAP'
              ? 'Free capacity is temporarily busy — resets automatically at midnight IST, or upgrade to T1 Go for uninterrupted access.'
              : usage.activePlan === 'free'
                ? "You've reached today's free limit. Limits reset automatically at midnight IST, or upgrade to T1 Go / T1 Pro for expanded access."
                : usage.activePlan === 'shop_pass' || usage.activePlan === 'go'
                  ? "You've reached your T1 Go cycle limit. Upgrade to T1 Pro for expanded monthly access."
                  : 'You have reached your current T1 Pro cycle capacity. Resets cleanly on your next billing cycle.';
      return NextResponse.json(
        {
          error: errMsg,
          code,
          activePlan: usage.activePlan,
          threadTurnsUsed: usage.threadTurnsUsed,
          threadTurnCap: usage.threadTurnCap,
          chatsUsedToday: usage.chatsUsedToday,
          chatsAllowedToday: usage.chatsAllowedToday,
        },
        { status: 429 }
      );
    }

    const isPaidPro = usage.activePlan === 'pro';
    const isProTier = isPaidPro || usage.activePlan === 'shop_pro_pass';
    const isGoTier = usage.activePlan === 'go' || usage.activePlan === 'shop_pass';
    const isThrottled = usage.tierMode === 'throttled';
    const isLean = usage.tierMode === 'lean';

    const promptCap = isThrottled ? (isProTier ? 4000 : 1800) : isProTier ? 12000 : isGoTier ? 6500 : isLean ? 2000 : 4000;
    const shapedPrompt =
      cleanPrompt.length > promptCap
        ? `${cleanPrompt.slice(0, Math.floor(promptCap * 0.72))}\n...[trimmed]...\n${cleanPrompt.slice(-Math.floor(promptCap * 0.25))}`
        : cleanPrompt;

    const historyLimit = isThrottled ? (isProTier ? 6 : 4) : isProTier ? 12 : isGoTier ? 10 : isLean ? 6 : 8;
    const safeHistory = rawHistory.slice(-historyLimit);
    const maxFiles = isThrottled ? 1 : isProTier ? 3 : isGoTier ? 2 : 1;
    const safeAttachments = rawAttachments.slice(0, maxFiles);
    const useGoogleSearch = wantsLiveWeb && usage.webAllowed;

    const { inlineParts, extractedDocsText } = await partitionAttachmentsForGemini(safeAttachments);
    const urlContextBlocks = extractedUrls.map((u) => `Source URL (${u.url}):\n${u.text}`);
    const intent = detectQuestionIntent({
      mode,
      prompt: shapedPrompt,
      hasFiles: safeAttachments.length > 0 || urlContextBlocks.length > 0,
      historyLength: safeHistory.length,
      liveSearchRegex: LIVE_SEARCH_REGEX,
    });

    const isDostMode = mode === 'dost';
    const memory = await loadUserMemoryFacts(user.id, isDostMode ? 150 : 25);
    const memoryTexts = !memory.enabled
      ? []
      : isDostMode
        ? selectRelevantMemoryFacts(memory.facts, shapedPrompt, 12)
        : memory.facts.map((f) => f.text);
    const smartCache = buildSmartCacheMeta({
      mode,
      lang: detectedLang,
      prompt: shapedPrompt,
      hasFiles: safeAttachments.length > 0,
      hasUrls: hasExplicitUrls,
      wantsLiveWeb,
      historyLength: safeHistory.length,
      memoryTexts,
    });

    if (
      !isDostMode &&
      intent !== 'emotional_talk' &&
      intent !== 'life_coach' &&
      smartCache.cacheable &&
      smartCache.cacheKey
    ) {
      const cached = await lookupSmartCachedAnswer({
        cacheKey: smartCache.cacheKey,
        keywordSig: smartCache.keywordSig,
        mode,
        lang: detectedLang,
      });
      if (cached) {
        void reconcileActualKaiSpend({
          userId: user.id,
          reservedPaise: usage.estimatedReservedPaise,
          promptTokens: 0,
          outputTokens: 0,
          usedProModel: false,
          webUsed: false,
          cachedHit: true,
        });
        return buildInstantSseResponse({
          text: cached.text,
          mode,
          detectedLang,
          activePlan: usage.activePlan,
          sources: cached.sources,
        });
      }
    }

    const [geminiKeys, openAiKeys] = await Promise.all([resolveGeminiKeys(), resolveOpenAiKeys()]);
    if (geminiKeys.length === 0 && openAiKeys.length === 0) {
      return NextResponse.json({ error: 'Tellver AI keys are not configured on the server.' }, { status: 500 });
    }

    const enrichedPromptParts = [shapedPrompt];
    if (extractedDocsText.length > 0) enrichedPromptParts.push(`\n[Uploaded File Content]\n${extractedDocsText.join('\n\n')}`);
    if (urlContextBlocks.length > 0) enrichedPromptParts.push(`\n[Fetched Web Page Content]\n${urlContextBlocks.join('\n\n')}`);

    const isCrisisTurn = /\b(suicide|kill\s*myself|end\s*(my\s*)?life|self[\-\s]?harm|want\s*to\s*die|mar\s*(jana|jaun|jaunga|jaungi)|khudkushi|jeena\s*(nhi|nahi)\s*chahta)\b/i.test(
      shapedPrompt
    );
    const systemPrompt = buildOptimizedEverydayPrompt({
      mode,
      lang,
      detectedLang,
      hasFiles: safeAttachments.length > 0 || urlContextBlocks.length > 0,
      isLeanTurn: isLean || isThrottled,
      intent,
      memoryFacts: memoryTexts,
      isCrisis: isCrisisTurn,
    });

    const temperature =
      mode === 'dost' && intent !== 'math_solve' && intent !== 'coding'
        ? 0.82
        : intent === 'emotional_talk' || intent === 'life_coach' || intent === 'casual_chat'
          ? 0.8
          : intent === 'math_solve' || intent === 'coding' || mode === 'study'
            ? 0.25
            : 0.6;

    const maxOutputTokens = isThrottled
      ? isProTier ? 550 : 400
      : isProTier ? 1600 : isGoTier ? 1050 : isLean ? 450 : 850;

    const needsProBrain =
      safeAttachments.length > 0 ||
      useGoogleSearch ||
      hasExplicitUrls ||
      mode === 'study' ||
      intent === 'math_solve' ||
      intent === 'coding' ||
      intent === 'life_coach' ||
      shapedPrompt.length >= 220 ||
      COMPLEX_PRO_REGEX.test(shapedPrompt);

    let activeProvider: 'openai' | 'gemini' = 'gemini';
    let upstreamResponse: Response | null = null;
    let chosenModel = LITE_MODELS[0];

    if (
      shouldPreferOpenAi({
        openAiKeys,
        hasAttachments: safeAttachments.length > 0,
        hasUrls: hasExplicitUrls,
        useGoogleSearch,
        detectedLang,
        intent,
        isProTier,
      })
    ) {
      const openAiAttempt = await openOpenAiStream({
        openAiKeys,
        systemPrompt,
        history: safeHistory,
        userText: enrichedPromptParts.join('\n'),
        temperature,
        maxTokens: maxOutputTokens,
        intent,
        isProTier,
        isPaidPro,
      });
      if (openAiAttempt) {
        activeProvider = 'openai';
        upstreamResponse = openAiAttempt.response;
        chosenModel = openAiAttempt.model;
      }
    }

    if (!upstreamResponse && geminiKeys.length > 0) {
      let modelList = LITE_MODELS;
      if (isProTier && !isThrottled && needsProBrain) modelList = PRO_MODELS;
      else if (isGoTier && !isThrottled && safeAttachments.length > 0) modelList = GO_OCR_MODELS;

      const contents: Array<{ role: 'user' | 'model'; parts: Array<any> }> = safeHistory
        .filter((h) => Boolean(h?.content))
        .map((h) => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.content }] }));
      contents.push({ role: 'user', parts: [{ text: enrichedPromptParts.join('\n') }, ...inlineParts] });

      const gemAttempt = await openGeminiStream({
        keys: geminiKeys,
        modelList,
        systemPrompt,
        contents,
        temperature,
        maxOutputTokens,
        useGoogleSearch,
        allowLightThinking: needsProBrain && !isThrottled,
      });
      if (gemAttempt) {
        activeProvider = 'gemini';
        upstreamResponse = gemAttempt.response;
        chosenModel = gemAttempt.model;
      }
    }

    if (!upstreamResponse || !upstreamResponse.body) {
      return NextResponse.json({ error: 'Unable to reach Tellver right now. Please try again.' }, { status: 502 });
    }

    if (memory.enabled) {
      void maybeSaveExplicitMemory(user.id, shapedPrompt, mode);
      void maybeExtractAutoMemory({
        userId: user.id,
        prompt: shapedPrompt,
        openAiKey: openAiKeys[0],
        mode,
      });
    }

    const reader = upstreamResponse.body.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    const urlSources: SourceCitation[] = extractedUrls.map((u) => ({ title: u.title, uri: u.url }));
    const usedProRate =
      chosenModel === 'gpt-5.4-mini' ||
      chosenModel === 'gpt-5-mini' ||
      chosenModel === 'gpt-4.1-mini' ||
      chosenModel === 'gemini-3-flash-preview' ||
      chosenModel === 'gemini-3.5-flash';

    const sseStream = new ReadableStream({
      async start(ctrl) {
        const sendSse = (event: string, data: any) => {
          ctrl.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };
        let buf = '';
        let fullText = '';
        let promptTokens = 0;
        let outputTokens = 0;
        const sourcesMap = new Map<string, SourceCitation>(urlSources.map((s) => [s.uri, s]));

        sendSse('meta', {
          cached: false,
          webUsed: useGoogleSearch || hasExplicitUrls,
          model: 'Tellver',
          activePlan: usage.activePlan,
          tierMode: usage.tierMode,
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
                if (activeProvider === 'openai') {
                  const oa = parseOpenAiSsePayload(parsed);
                  if (typeof oa.promptTokens === 'number') promptTokens = oa.promptTokens;
                  if (typeof oa.outputTokens === 'number') outputTokens = oa.outputTokens;
                  if (oa.deltaText) {
                    fullText += oa.deltaText;
                    sendSse('delta', { text: oa.deltaText });
                  }
                } else {
                  if (parsed?.usageMetadata) {
                    promptTokens = Number(parsed.usageMetadata.promptTokenCount ?? promptTokens);
                    outputTokens =
                      Number((parsed.usageMetadata.candidatesTokenCount ?? 0) + (parsed.usageMetadata.thoughtsTokenCount ?? 0)) ||
                      outputTokens;
                  }
                  const candidate = parsed?.candidates?.[0];
                  for (const part of candidate?.content?.parts || []) {
                    if (part?.text && !part?.thought) {
                      fullText += part.text;
                      sendSse('delta', { text: part.text });
                    }
                  }
                  for (const chunk of candidate?.groundingMetadata?.groundingChunks || []) {
                    const uri = chunk?.web?.uri;
                    if (uri && !sourcesMap.has(uri)) sourcesMap.set(uri, { title: chunk?.web?.title || uri, uri });
                  }
                }
              } catch {}
            }
          }
        } catch {}

        void reconcileActualKaiSpend({
          userId: user.id,
          reservedPaise: usage.estimatedReservedPaise,
          promptTokens,
          outputTokens,
          usedProModel: usedProRate,
          webUsed: useGoogleSearch,
          provider: activeProvider,
          modelUsed: chosenModel,
        });

        const sources = Array.from(sourcesMap.values()).slice(0, 5);
        if (sources.length > 0) sendSse('sources', { sources });

        if (
          smartCache.cacheable &&
          smartCache.cacheKey &&
          fullText.trim().length > 0 &&
          intent !== 'emotional_talk' &&
          intent !== 'life_coach'
        ) {
          void storeSmartCachedAnswer({
            cacheKey: smartCache.cacheKey,
            keywordSig: smartCache.keywordSig,
            mode,
            lang: detectedLang,
            prompt: shapedPrompt,
            text: fullText,
            sources,
          });
        }

        const finalDetectedLang =
          detectedLang === 'hinglish'
            ? 'hinglish'
            : DEVANAGARI_REGEX.test(fullText)
              ? 'hi'
              : HINGLISH_REGEX.test(fullText)
                ? 'hinglish'
                : detectedLang;
        sendSse('done', {
          followUps: buildFollowUps(mode, finalDetectedLang, intent),
          cached: false,
          detectedLang: finalDetectedLang,
          activePlan: usage.activePlan,
          tierMode: usage.tierMode,
          threadTurnsUsed: usage.threadTurnsUsed,
          threadTurnCap: usage.threadTurnCap,
          chatsUsedToday: usage.chatsUsedToday,
          chatsAllowedToday: usage.chatsAllowedToday,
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
  } catch (err) {
    console.error('[kai-ai/chat] fatal:', err);
    return NextResponse.json({ error: 'Unexpected error inside Tellver.' }, { status: 500 });
  }
}
