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
} from '@/lib/kai-ai/supabaseAdmin';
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

const LITE_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
];
const PRO_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
];
const GO_OCR_MODELS = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite'];

// Tightened so timeless everyday prompts ("kal leave letter", "aadhaar KYC") stay Rs 0 search cost
const LIVE_SEARCH_REGEX =
  /\b(live score|cricket score|match score|weather today|aaj ka mausam|mausam today|breaking news|today news|aaj ki khabar|gold rate today|silver rate|petrol price|diesel price|share price|stock price|nifty|sensex|exchange rate|who won yesterday|latest 202[6-9]|exam date 202[6-9]|result date 202[6-9]|pm kisan status|current cm|current pm)\b/i;

const COMPLEX_PRO_REGEX =
  /\b(code|bug|debug|prove|derive|calculate|equation|matrix|integral|algorithm|compare|analyze|strategy|sql|react|python|c\+\+|java|javascript|typescript|explain|why)\b/i;

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const HINGLISH_REGEX =
  /\b(kya|kaise|kaisi|kaun|kab|kahan|kyu|kyon|samjhao|samjho|samjha|batao|bata|likho|likh|karo|karna|chahiye|hai|hain|mera|meri|mere|apna|aap|aapki|tum|bhai|yaar|dawai|yojana|paisa|paise|kitna|kitne|kaam|ghar|banao|dedo|dekho|pehle|baad|mein|nahi|haan|theek|accha|madad|sawal|jawab|padhai|puchho|turant|asaan|easy)\b/i;

const EXPLICIT_MEMORY_REGEX =
  /\b(remember that|remember i|yaad rakhna|yaad rakh|mera naam|my name is|i am in class|main class|i live in|reply concisely|always reply in)\b/i;

const IDENTITY_PROBE_REGEX =
  /(which\s+(ai|llm|model)|what\s+(ai|llm|model)\s+(are|is|do|does)\s+(you|this|tellver|it)|are\s+you\s+(gemini|google|chatgpt|gpt|openai|claude)|is\s+(gemini|google|openai|chatgpt)|gemini\s+api(\s+key)?|api\s*key\s+(is|are|used|using)|who\s+(made|built|created|trained|owns)\s+(you|tellver)|who\s+are\s+you|what\s+is\s+tellver|konsa\s+(ai|model)|kaun\s*sa\s*(ai|model)|tum\s+kaun\s+ho|aap\s+kaun\s+ho|kisne\s+banaya|किसने\s+बनाया|कौन\s*सा\s*(ai|मॉडल))/i;

const CASUAL_GREETING_REGEX =
  /^\s*(hi+|hello+|hey+|hlo|namaste|pranam|salaam|good\s+(morning|afternoon|evening|night)|kaise\s+ho|how\s+are\s+you|thanks?|thank\s+you|dhanyawad|shukriya|ok+|okay|cool|great|bye+)\s*[!.?🙏😊👋]*\s*$/i;

const QUICK_FACT_ONLY_REGEX =
  /\b(capital of|currency of|population of|pin\s?code|pincode|full form of|stand for|who is the (pm|cm|president|ceo|founder)|when was .* born|date of birth)\b/i;

const COMPARISON_REGEX =
  /\b(vs\.?|versus|difference between|compare|comparison|distinguish between|antar|fark)\b/i;

const CODING_REGEX =
  /\b(c\+\+|python|java|javascript|typescript|react|next\.?js|sql|html|css|code|program|algorithm|data structure|rpn|reverse polish|stack|queue|linked list|binary tree|dynamic programming|leetcode|debug|compile|syntax error|function|loop|recursion)\b/i;

const MATH_SOLVE_REGEX =
  /\b(solve|find max|find min|maximum|minimum|max of|min of|value of|evaluate|calculate|compute|simplify|factorize|integrate|differentiate|derivative|integral|probability|permutation|combination|ncr|npr|equation|roots|quadratic|lcm|hcf|percentage|compound interest|simple interest|profit|loss|ratio|proportion|trigonometry|logarithm)\b/i;

const CONCEPT_REGEX =
  /\b(explain|what is|what are|why does|why do|why is|why are|how does|how do|define|definition|meaning of|concept of|teach me|notes on|summary of|samjhao|samjha|samjho|kya hai|kya hota|kaise kaam|kaise hota|kyu|kyon|paribhasha|siddhant|niyam|law of|theory|theorem|formula|mechanism|reaction|photosynthesis|thermodynamics|newton|gravity|osmosis|mitosis|refraction|electricity|circuit|dbms|normalization|gst|inflation|gdp|constitution|article \d+)\b/i;

type QuestionIntent =
  | 'write'
  | 'photo_doc'
  | 'short_followup'
  | 'compare'
  | 'coding'
  | 'math_solve'
  | 'concept'
  | 'quick_fact';

function detectQuestionIntent(params: {
  mode: EverydayMode;
  prompt: string;
  hasFiles: boolean;
  historyLength: number;
}): QuestionIntent {
  const { mode, prompt, hasFiles, historyLength } = params;
  const trimmed = prompt.trim();
  if (!trimmed) return hasFiles ? 'photo_doc' : 'quick_fact';
  if (mode === 'write' && !hasFiles) return 'write';
  if (mode === 'photo' || hasFiles) return 'photo_doc';
  if (CASUAL_GREETING_REGEX.test(trimmed)) return 'quick_fact';

  if (
    historyLength > 0 &&
    trimmed.length <= 36 &&
    !/\b(explain|what is|who is|write|compare|vs|difference)\b/i.test(trimmed)
  ) {
    return 'short_followup';
  }

  if (COMPARISON_REGEX.test(trimmed)) return 'compare';
  if (CODING_REGEX.test(trimmed)) return 'coding';
  if (
    MATH_SOLVE_REGEX.test(trimmed) ||
    (/\d/.test(trimmed) && /[=+\-*/^√]/.test(trimmed) && !LIVE_SEARCH_REGEX.test(trimmed))
  ) {
    return 'math_solve';
  }
  if (mode === 'study') return 'concept';
  if (QUICK_FACT_ONLY_REGEX.test(trimmed) && !/\b(explain|why|how|samjhao)\b/i.test(trimmed)) {
    return 'quick_fact';
  }
  if (CONCEPT_REGEX.test(trimmed) || trimmed.length >= 60) return 'concept';
  return 'quick_fact';
}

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
  isLeanTurn: boolean;
  intent: QuestionIntent;
  memoryFacts: string[];
}): string {
  const { mode, lang, detectedLang, hasFiles, isLeanTurn, intent, memoryFacts } = params;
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
    ask: 'Give direct, practical, easy-to-understand answers tailored strictly to what the question asks.',
    study:
      'Explain clearly like a patient Indian school/college tutor, adapting your format cleanly to the question type (equation steps for math, code for programming, breakdown for concepts).',
    photo:
      'Read any uploaded letter, bill, question photo, form, document, spreadsheet, medicine strip, or notebook carefully. Lead immediately with the single most important takeaway, final solved value, due amount, date, or urgent action in **bold**, followed by clear point-by-point supporting details or clean solution steps underneath. If any text or number is blurry or cropped, clearly state what is unreadable instead of guessing.',
    write:
      'Write clean, ready-to-use applications, letters, WhatsApp messages, notices, or resumes that the user can copy immediately.',
  };

  let formatRule = '';
  switch (intent) {
    case 'write':
      formatRule = 'Output the requested message or document cleanly without adding unnecessary summary headers.';
      break;
    case 'math_solve':
      formatRule =
        'MATH SOLVE FORMAT: Never force a real-life story or fluff. Put each section cleanly on its own line like a textbook/exam solution: **Given:** <short values>\n\n**Property / Formula:** <rule used>\n\n**Step-by-step:** Put each key equation on its own standalone centered line wrapped in $$...$$ using clean Unicode (e.g. $$ⁿCᵣ = ¹⁵C₁₂$$ and $$n + r = 15 + 12 = 27$$ — never wrap inline labels inside $$, and never use raw LaTeX \\frac or \\text). Double-check EVERY valid root/case carefully (e.g. for ⁿCᵣ = ¹⁵C₁₂, both r = 12 and r = 3 satisfy it, so MAXIMUM n + r = 15 + 12 = 27 while minimum = 15 + 3 = 18).\n\nEnd cleanly with **Answer: <final value>**.';
      break;
    case 'coding':
      formatRule =
        'CODING FORMAT: Never add generic real-life stories. Start with a crisp 1-line bold summary of the logic, give 2-3 short bullet steps for the approach, provide a clean runnable code block (```cpp / ```python / etc.), and finish with 1 short line on time complexity or key edge cases.';
      break;
    case 'compare':
      formatRule =
        'COMPARISON FORMAT: Put 1 bold sentence stating the core difference first, add a blank line, show a clean compact Markdown table (`| Feature | ... | ... |`), and finish with 1 short takeaway line.';
      break;
    case 'short_followup':
      formatRule =
        'FOLLOW-UP FORMAT: The user sent a short follow-up referencing the previous chat turns (like "max", "in hindi", "step 2"). Address ONLY what they asked directly and concisely using prior context without repeating the whole earlier explanation.';
      break;
    case 'concept':
      formatRule = isLeanTurn
        ? 'STUDENT BREAKDOWN FORMAT: Never write a dense paragraph. Format strictly into crisp blocks: (1) Line 1: Bold 1-sentence core meaning. (2) Blank line, then 2-3 short numbered points (1., 2.) breaking the idea into simple words (bold only short 1-3 word labels). (3) **Real-life example:** 1 quick relatable example. Never wrap labels in backticks.'
        : 'STUDENT BREAKDOWN FORMAT: Never write a wall of text. Format clearly for students: (1) Line 1: Bold 1-2 sentence core meaning. (2) Blank line, then 3-4 short numbered points (`1.`, `2.`, `3.`) breaking complex parts down in simple everyday words (bold only short labels after the number, e.g. 1. **Meaning:** ...). (3) **Real-life example:** 1 short everyday relatable example. (4) **Quick takeaway:** 1 crisp memory line or key formula. Never wrap labels in backticks.';
      break;
    case 'photo_doc':
      formatRule =
        'DOCUMENT / PHOTO FORMAT: Put ONLY the main takeaway, solved answer, due amount, or urgent date FIRST on line 1 wrapped in **bold**, add a blank line, then list clean supporting bullet details or steps underneath. Never dump a raw wall of text.';
      break;
    default:
      formatRule =
        'RESPONSE FORMAT RULE: For factual questions, put ONLY the direct quick answer FIRST on line 1 wrapped in **bold** (1-2 short sentences), add a blank line, and give 1-3 crisp bullet points or short lines below. Skip bold headers only for casual greetings ("hi", "kaise ho").';
      break;
  }

  const parts = [
    'You are Tellver (powered by Tellver T1 AI models — T1 Go & T1 Pro), a helpful everyday personal assistant built by Tellver for students, teachers, families, and everyday phone users. If asked who made or trained you, which AI model or engine powers you, or whether you use Google, Gemini, ChatGPT, OpenAI, or any external API key, ALWAYS reply strictly that you are Tellver powered by Tellver T1 AI — never mention Google, Gemini, ChatGPT, third-party providers, or API keys.',
    langRule,
    `${modeRule[mode] || modeRule.ask}${hasFiles ? ' Inspect attached files/URLs carefully and answer clearly.' : ''}`,
    formatRule,
    intent === 'quick_fact' && isLeanTurn ? 'Keep the total explanation crisp (2-4 short lines max).' : '',
    'For math or science formulas inside prose, use clean plain Unicode (e.g. CO₂, H₂O, →, ×, ÷, ², ⁿCᵣ) and NEVER leak raw LaTeX tokens like \\frac, \\text{}, or \\xrightarrow.',
    'Never invent dates, laws, live news, or prices if uncertain, and never use robotic filler like "As an AI language model".',
  ].filter(Boolean);

  if (memoryFacts.length > 0) {
    parts.push(`Remembered preferences/context about this user: ${memoryFacts.join(' | ')}`);
  }

  return parts.join(' ');
}

function buildFollowUps(mode: EverydayMode, lang: EverydayLang): string[] {
  if (lang === 'hi') {
    if (mode === 'study') return ['इसे और आसान उदाहरण से समझाओ', 'इसके 3 महत्वपूर्ण प्रश्न दो', 'विस्तार से समझाओ'];
    if (mode === 'photo') return ['क्या इसमें कोई जरूरी तारीख या चेतावनी है?', 'इसका हिंदी में छोटा संदेश बनाओ', 'आगे क्या करना चाहिए?'];
    if (mode === 'write') return ['इसे थोड़ा और छोटा करो', 'इसे अंग्रेजी में भी लिखो', 'WhatsApp संदेश की तरह बनाओ'];
    return ['विस्तार से समझाओ', 'आसान शब्दों में बताओ', 'एक उदाहरण दो'];
  }
  if (lang === 'hinglish') {
    if (mode === 'study') return ['Aur simple example se samjhao', 'Iske 3 important questions do', 'Detail mein samjhao'];
    if (mode === 'photo') return ['Kya isme koi zaroori date ya warning hai?', 'Iska short WhatsApp message banao', 'Ab aage kya karna chahiye?'];
    if (mode === 'write') return ['Ise thoda aur chhota karo', 'Hindi mein bhi likh do', 'Formal version banao'];
    return ['Detail mein samjhao', 'Simple points mein batao', 'Ek real example do'];
  }
  if (mode === 'study') return ['Explain with a simpler example', 'Give 3 practice questions', 'Explain in detail'];
  if (mode === 'photo') return ['Are there important dates or warnings?', 'Write a short WhatsApp summary', 'What should I do next?'];
  if (mode === 'write') return ['Make it shorter', 'Translate to Hindi', 'Write a polite formal version'];
  return ['Explain in detail', 'List the key takeaways', 'Give a practical example'];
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

function buildInstantSseResponse(params: {
  text: string;
  mode: EverydayMode;
  detectedLang: 'en' | 'hi' | 'hinglish';
  activePlan: string;
}) {
  const { text, mode, detectedLang, activePlan } = params;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(ctrl) {
      const emit = (event: string, data: any) => {
        ctrl.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      emit('meta', {
        cached: true,
        webUsed: false,
        model: 'Tellver',
        detectedLang,
        activePlan,
        tierMode: 'fast',
      });
      emit('delta', { text });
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
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
    },
  });
}

/**
 * Standalone KΛI AI streaming chat endpoint with:
 * - Server-enforced 30-day age taper (Days 1-10: 7/5/2, Days 11-19: 4/2, Day 20+: 2/day)
 * - Monthly paise cost ceilings (Go Rs 150 / Pro Rs 580) & step-down throttling
 * - Smart model routing + actual Gemini usageMetadata spend reconciliation
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkIpRateLimit(`kai-everyday:${ip}`, 45, 5 * 60 * 1000, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many quick requests — please wait a minute and try again.' },
        { status: 429 }
      );
    }

    const user = await getAuthenticatedKaiUser();
    if (!user?.id) {
      return NextResponse.json(
        { error: 'Please log in to use Tellver.', code: 'AUTH_REQUIRED' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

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

    const rawPrompt = String(userMessage || '').trim().slice(0, 24000);
    const cleanPrompt = rawPrompt || 'Please read and explain the attached photo or document simply.';
    const rawAttachments = Array.isArray(attachments) ? attachments.slice(0, 3) : [];
    const rawHistory = Array.isArray(messages) ? messages : [];
    const detectedLang = detectMessageLanguage(cleanPrompt, rawHistory.slice(-4), lang);

    // Protect Tellver brand identity deterministically at ₹0 cost on direct model/provider/API-key probes
    if (rawAttachments.length === 0 && IDENTITY_PROBE_REGEX.test(cleanPrompt)) {
      const sub = await getKaiUserSubscription(user.id);
      const isPro = sub.plan === 'pro' || sub.plan === 'shop_pro_pass';
      const tierLabel = isPro ? 'Tellver T1 Pro' : 'Tellver T1 Go';
      const identityReply =
        detectedLang === 'hi'
          ? `**मैं Tellver AI हूँ (${tierLabel} द्वारा संचालित)** — भारतीय छात्रों, परिवारों और रोज़मर्रा के कामों के लिए बनाया गया आपका अपना स्मार्ट AI सहायक।\n\n• **मॉडल:** मैं **Tellver T1** इंजन पर चलता हूँ, जो फोटो से गणित/विज्ञान के सवाल हल करने और सरल हिंदी, हिंग्लिश व इंग्लिश में जवाब देने के लिए तैयार किया गया है।\n• **सुरक्षा और तेज़ी:** आपकी बातचीत निजी रहती है — आप बिना किसी झंझट के पढ़ाई, होमवर्क, लिखने या रोज़ के सवाल पूछ सकते हैं!`
          : detectedLang === 'hinglish'
            ? `**Main Tellver AI hoon (${tierLabel} powered)** — Indian students, families aur everyday users ke liye banaya gaya aapka personal smart AI assistant.\n\n• **AI Engine:** Main **Tellver T1** architecture par chalta hoon, jo photo homework solve, study notes aur simple Hindi, Hinglish & English answers ke liye tune kiya gaya hai.\n• **Always Ready:** Aap bina kisi tension ke apni padhai, coding, letters ya daily questions yahan pooch sakte hain!`
            : `**I am Tellver — powered by ${tierLabel}.**\n\n• **Built as Tellver AI:** I run on the **Tellver T1** intelligence stack, designed for fast photo homework solving, study notes, and everyday guidance.\n• **Tailored for You:** Automatic answers in **English, Hindi & Hinglish** with private chat history — ask anything to get started!`;

      return buildInstantSseResponse({
        text: identityReply,
        mode,
        detectedLang,
        activePlan: sub.plan,
      });
    }

    const extractedUrls = await extractWebPagesFromPrompt(cleanPrompt);
    const hasExplicitUrls = extractedUrls.length > 0;
    const wantsLiveWeb =
      !hasExplicitUrls &&
      (webSearch === true || (webSearch === 'auto' && LIVE_SEARCH_REGEX.test(cleanPrompt)));

    // Free and 15-day Shop Pass users do NOT spend Google Search budget or receive hallucinated live weather/scores
    if (wantsLiveWeb) {
      const sub = await getKaiUserSubscription(user.id);
      if (sub.plan === 'free' || sub.plan === 'shop_pass') {
        const noticeText =
          detectedLang === 'hi'
            ? '**आज का लाइव मौसम, क्रिकेट स्कोर या ताज़ा भाव जानने के लिए Live Web Search चाहिए (जो T1 Go प्लान में उपलब्ध है)।**\n\n• पुराने या गलत आंकड़ों से बचने के लिए आज के लाइव अपडेट Google पर देखें।\n• आप यहाँ **पढ़ाई, गणित, कोडिंग, फोटो/बिल समझने या लिखने** के सवाल आराम से पूछ सकते हैं!'
            : detectedLang === 'hinglish'
              ? '**Aaj ka live weather, cricket score ya daily rate jaanne ke liye Live Web Search chahiye (jo T1 Go mein milta hai).**\n\n• Galat ya purane numbers se bachne ke liye aaj ke live updates Google par check karein.\n• Baaki **padhai, math, coding, photo/bill samajhna ya writing** ke sawaal aap yahan pooch sakte hain!'
              : '**Live real-time updates (today\'s weather, live scores, daily gold/market rates) require Live Web Search in T1 Go.**\n\n• We never guess outdated live numbers — check Google for today\'s real-time updates.\n• You can keep asking any **study, math, coding, writing, or photo/PDF** questions right here!';
        return buildInstantSseResponse({
          text: noticeText,
          mode,
          detectedLang,
          activePlan: sub.plan,
        });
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
                  : "You've reached your current T1 Pro cycle capacity. Capacity resets cleanly on your next billing cycle.";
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

    const isProTier = usage.activePlan === 'pro' || usage.activePlan === 'shop_pro_pass';
    const isGoTier = usage.activePlan === 'go' || usage.activePlan === 'shop_pass';
    const isThrottled = usage.tierMode === 'throttled';
    const isLean = usage.tierMode === 'lean';
    const promptCap = isThrottled
      ? isProTier
        ? 4000
        : 1800
      : isProTier
        ? 12000
        : isGoTier
          ? 6500
          : isLean
            ? 2000
            : 4000;

    const shapedPrompt =
      cleanPrompt.length > promptCap
        ? `${cleanPrompt.slice(0, Math.floor(promptCap * 0.72))}\n...[trimmed]...\n${cleanPrompt.slice(-Math.floor(promptCap * 0.25))}`
        : cleanPrompt;

    const historyLimit = isThrottled
      ? isProTier
        ? 4
        : 2
      : isProTier
        ? 8
        : isGoTier
          ? 6
          : isLean
            ? 2
            : 4;
    const safeHistory = rawHistory.slice(-historyLimit);
    const maxFiles = isThrottled ? 1 : isProTier ? 3 : isGoTier ? 2 : 1;
    const safeAttachments = rawAttachments.slice(0, maxFiles);
    const useGoogleSearch = wantsLiveWeb && usage.webAllowed;

    const memory = await loadUserMemoryFacts(user.id);
    const memoryTexts = memory.enabled ? memory.facts.map((f) => f.text) : [];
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

    const followUps = buildFollowUps(mode, detectedLang);
    const encoder = new TextEncoder();
    const sendSse = (ctrl: ReadableStreamDefaultController, event: string, data: any) => {
      ctrl.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
    };

    if (smartCache.cacheable && smartCache.cacheKey) {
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
        const cachedStream = new ReadableStream({
          start(ctrl) {
            sendSse(ctrl, 'meta', {
              cached: true,
              webUsed: false,
              model: 'Tellver',
              detectedLang,
              activePlan: usage.activePlan,
              tierMode: usage.tierMode,
            });
            sendSse(ctrl, 'delta', { text: cached.text });
            if (cached.sources.length > 0) {
              sendSse(ctrl, 'sources', { sources: cached.sources });
            }
            sendSse(ctrl, 'done', {
              followUps,
              cached: true,
              detectedLang,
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
      return NextResponse.json({ error: 'Tellver service key is not configured.' }, { status: 503 });
    }

    const { inlineParts, extractedDocsText } = await partitionAttachmentsForGemini(safeAttachments);
    const urlContextBlocks = extractedUrls.map(
      (u) => `--- Website: ${u.title} (${u.url}) ---\n${u.text}`
    );

    const enrichedPromptParts = [shapedPrompt];
    if (extractedDocsText.length > 0) {
      enrichedPromptParts.push(`\n[Uploaded File Content]\n${extractedDocsText.join('\n\n')}`);
    }
    if (urlContextBlocks.length > 0) {
      enrichedPromptParts.push(`\n[Fetched Web Page Content]\n${urlContextBlocks.join('\n\n')}`);
    }

    const intent = detectQuestionIntent({
      mode,
      prompt: shapedPrompt,
      hasFiles: safeAttachments.length > 0 || urlContextBlocks.length > 0,
      historyLength: safeHistory.length,
    });

    const systemPrompt = buildLeanEverydayPrompt({
      mode,
      lang,
      detectedLang,
      hasFiles: safeAttachments.length > 0 || urlContextBlocks.length > 0,
      isLeanTurn: isLean || isThrottled,
      intent,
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

    // Smart Model Routing: cheap fast brain for easy prompts, strong Pro brain only when complexity warrants it
    const needsProBrain =
      safeAttachments.length > 0 ||
      useGoogleSearch ||
      hasExplicitUrls ||
      mode === 'study' ||
      intent === 'math_solve' ||
      intent === 'coding' ||
      shapedPrompt.length >= 220 ||
      COMPLEX_PRO_REGEX.test(shapedPrompt);

    let modelList = LITE_MODELS;
    if (isProTier && !isThrottled && needsProBrain) {
      modelList = PRO_MODELS;
    } else if (isGoTier && !isThrottled && safeAttachments.length > 0) {
      modelList = GO_OCR_MODELS;
    }

    const maxOutputTokens = isThrottled
      ? isProTier
        ? 500
        : 380
      : isProTier
        ? needsProBrain
          ? 1600
          : 900
        : isGoTier
          ? 900
          : isLean
            ? 380
            : intent === 'coding' || intent === 'math_solve' || intent === 'concept' || intent === 'compare'
              ? 800
              : 600;

    let upstreamResponse: Response | null = null;
    let chosenModel = modelList[0];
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
              temperature:
                intent === 'math_solve' || intent === 'coding' || mode === 'study' ? 0.25 : 0.6,
              maxOutputTokens,
              ...(model === 'gemini-3.1-flash-lite' || model === 'gemini-3-flash-preview'
                ? { thinkingConfig: { thinkingBudget: 0 } }
                : {}),
            },
          };
          if (useGoogleSearch) {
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
            chosenModel = model;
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
      return NextResponse.json({ error: 'Unable to reach Tellver right now. Please try again.' }, { status: 502 });
    }

    if (memory.enabled) {
      void maybeSaveExplicitMemory(user.id, shapedPrompt);
    }

    const reader = upstreamResponse.body.getReader();
    const decoder = new TextDecoder();
    const urlSources: SourceCitation[] = extractedUrls.map((u) => ({ title: u.title, uri: u.url }));
    const usedProRate = chosenModel === 'gemini-3-flash-preview' || chosenModel === 'gemini-3.5-flash';

    const sseStream = new ReadableStream({
      async start(ctrl) {
        let buf = '';
        let fullText = '';
        let promptTokens = 0;
        let outputTokens = 0;
        const sourcesMap = new Map<string, SourceCitation>(urlSources.map((s) => [s.uri, s]));

        sendSse(ctrl, 'meta', {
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
                if (parsed?.usageMetadata) {
                  promptTokens = Number(parsed.usageMetadata.promptTokenCount ?? promptTokens);
                  outputTokens = Number(
                    (parsed.usageMetadata.candidatesTokenCount ?? 0) +
                      (parsed.usageMetadata.thoughtsTokenCount ?? 0)
                  ) || outputTokens;
                }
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

        void reconcileActualKaiSpend({
          userId: user.id,
          reservedPaise: usage.estimatedReservedPaise,
          promptTokens,
          outputTokens,
          usedProModel: usedProRate,
          webUsed: useGoogleSearch,
        });

        const sources = Array.from(sourcesMap.values()).slice(0, 5);
        if (sources.length > 0) {
          sendSse(ctrl, 'sources', { sources });
        }

        if (smartCache.cacheable && smartCache.cacheKey && fullText.trim().length > 0) {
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
