export type EverydayMode = 'ask' | 'study' | 'photo' | 'write' | 'dost';
export type EverydayLang = 'auto' | 'en' | 'hi' | 'hinglish';

export type QuestionIntent =
  | 'emotional_talk'
  | 'life_coach'
  | 'casual_chat'
  | 'write'
  | 'photo_doc'
  | 'short_followup'
  | 'compare'
  | 'coding'
  | 'math_solve'
  | 'concept'
  | 'quick_fact';

interface HistoryMsg {
  role: 'user' | 'assistant';
  content: string;
}

export const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
export const HINGLISH_REGEX =
  /\b(kya|kaise|kaisi|kaun|kab|kahan|kyu|kyon|kyuki|kyunki|samjhao|samjho|samjha|samajh|smajh|smjh|batao|bata|likho|likh|karo|karna|karu|karun|kro|krna|krne|chahiye|hai|hain|mera|meri|mere|mai|mujhe|mujhko|tujhe|tera|teri|tere|tumhara|humara|apna|aap|aapki|tum|bhai|behen|yaar|yar|yrr|yr|dawai|yojana|paisa|paise|kitna|kitne|kaam|ghar|banao|dedo|dekho|pehle|baad|mein|nhi|nahi|haan|theek|thik|accha|aacha|acha|madad|sawal|jawab|padhai|pdhai|puchho|turant|asaan|easy|mann|tension|dukhi|udaas|akela|akelapan|rha|rhi|rhe|raha|rahi|rahe|aarha|chl|chal|hu|hun|hoon|kuch|kuchh|bht|bahut|bohot|thoda|zyada|toh|bhi|bolo|bolu|suno|lagta|lgta|pta|pata|dard|thak|neend|dimag|zindagi|pareshan|sahi|galat|badiya|mast|bekar)\b/i;

export const CASUAL_GREETING_REGEX =
  /^\s*(hi+|hello+|hey+|hlo|namaste|pranam|salaam|good\s+(morning|afternoon|evening|night)|kaise\s+ho|kaisa\s+hai|how\s+are\s+you|what'?s\s+up|wassup|thanks?|thank\s+you|dhanyawad|shukriya|ok+|okay|cool|great|bye+|nice)\s*[!.?🙏😊👋❤️🔥]*\s*$/i;

export const EMOTIONAL_TALK_REGEX =
  /\b(sad|lonely|alone|depressed|anxious|anxiety|stress|stressed|worried|worry|scared|afraid|fear|cry|crying|heartbreak|breakup|broke\s+up|tired|exhausted|burnout|overwhelmed|hopeless|worthless|hurt|pain|fail|failing|nervous|panic|tension|udaas|dukhi|akela|akelapan|akela\s+lag|rona|ro\s+raha|ro\s+rha|ro\s+rahi|darr|dar\s+lag|ghabrahat|mood\s+(kharab|off|bekar)|dimag\s+(kharab|off|phat)|man\s+(nhi|nahi)|mann\s+(nhi|nahi)|dil\s+toot|pyar|relationship|family\s+problem|parents\s+pressure|demotivated|motivate|confidence|pareshan|thak\s+(gaya|gayi|gya|gyi)|toot\s+(gaya|gayi)|low\s+feel|feel(ing)?\s+(lost|low|empty|broken|down)|kya\s+karu|kya\s+karun|(kuch\s+)?(samajh|smajh|smjh)\s+(nhi|nahi|na)\s+(aa\s*rha|aarha|aa\s*raha|aara)|kuch\s+(aacha|acha|accha|sahi|theek|thik)\s+(nhi|nahi)\s+(chl|chal)\s+(rha|raha|rhi|rahi)|(life|zindagi)\s+(me|mein|mai)\s+(kuch\s+)?(aacha|acha|accha|sahi|theek|thik)\s+(nhi|nahi))\b|😔|😢|😭|💔|😞|😟|😰/i;

const LIFE_COACH_REGEX =
  /\b(do\s+something\s+in\s+life|what\s+to\s+do\s+in\s+life|what\s+should\s+i\s+do\s+with\s+(my\s+)?life|still\s+not\s+sure|confused\s+about\s+(my\s+)?(life|future|career)|no\s+direction|directionless|figure\s+out\s+(my\s+)?life|which\s+career|career\s+(advice|confusion|option|path)|life\s+(me|mein|mai)\s+(kuch\s+)?bada|future\s+ka\s+kya|kya\s+banu|kuch\s+karna\s+hai)\b/i;

const CASUAL_CHAT_REGEX =
  /\b(joke|funny|laugh|roast|story|kahani|chutkula|shayari|poem|bored|bore\s+ho|chat\s+with\s+me|talk\s+to\s+me|baat\s+karo|baatein|kuch\s+batao|suggest\s+(a\s+)?(movie|song|game|gift|name)|recommend|opinion|your\s+favorite|do\s+you\s+like|how'?s\s+your\s+day|masti|mazak|dost|friend|timepass)\b/i;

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

export function detectMessageLanguage(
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

export function detectQuestionIntent(params: {
  mode: EverydayMode;
  prompt: string;
  hasFiles: boolean;
  historyLength: number;
  liveSearchRegex: RegExp;
}): QuestionIntent {
  const { mode, prompt, hasFiles, historyLength, liveSearchRegex } = params;
  const trimmed = prompt.trim();
  if (!trimmed) return hasFiles ? 'photo_doc' : 'casual_chat';
  if (mode === 'write' && !hasFiles) return 'write';
  if (mode === 'photo' || hasFiles) return 'photo_doc';

  if (LIFE_COACH_REGEX.test(trimmed)) return 'life_coach';
  if (EMOTIONAL_TALK_REGEX.test(trimmed)) return 'emotional_talk';
  if (CASUAL_GREETING_REGEX.test(trimmed) || CASUAL_CHAT_REGEX.test(trimmed)) return 'casual_chat';

  if (COMPARISON_REGEX.test(trimmed)) return 'compare';
  if (CODING_REGEX.test(trimmed)) return 'coding';
  if (
    MATH_SOLVE_REGEX.test(trimmed) ||
    (/\d/.test(trimmed) && /[=+\-*/^√]/.test(trimmed) && !liveSearchRegex.test(trimmed))
  ) {
    return 'math_solve';
  }
  if (mode === 'study') return 'concept';
  if (CONCEPT_REGEX.test(trimmed)) return 'concept';
  if (QUICK_FACT_ONLY_REGEX.test(trimmed)) return 'quick_fact';

  if (
    historyLength > 0 &&
    trimmed.length <= 40 &&
    !/\b(explain|what is|who is|write|compare|vs|difference)\b/i.test(trimmed)
  ) {
    return 'short_followup';
  }

  // Open-ended long thoughts without study/math/code signals stay warm & conversational instead of rigid textbook bullets
  if (trimmed.length >= 45 && !/\?/.test(trimmed)) return 'casual_chat';
  return 'quick_fact';
}

export function buildOptimizedEverydayPrompt(params: {
  mode: EverydayMode;
  lang?: EverydayLang;
  detectedLang: 'en' | 'hi' | 'hinglish';
  hasFiles: boolean;
  isLeanTurn: boolean;
  intent: QuestionIntent;
  memoryFacts: string[];
  isCrisis?: boolean;
}): string {
  const { mode, detectedLang, hasFiles, isLeanTurn, intent, memoryFacts, isCrisis = false } = params;

  const langRule =
    detectedLang === 'hinglish'
      ? 'Reply 100% in natural everyday Roman Hinglish (ONLY English/Latin letters, ZERO Devanagari Hindi script). Match their casual tone ("bhai"/"tu"/"yaar" when casual). Never use awkward gender slashes like "deta/vati" or "sakta/ti" — use clean, natural phrasing.'
      : detectedLang === 'hi'
        ? 'Reply in clear, warm, natural everyday Hindi (Devanagari script).'
        : 'Reply in clear, natural, engaging English.';

  let styleRule = '';
  switch (intent) {
    case 'emotional_talk':
      styleRule =
        'React with real human emotion first (like a close friend sitting beside them — e.g. "Arre kya hua bhai?"). Keep it SHORT (2-4 natural conversational lines). Ask ONLY ONE gentle question to understand what happened before giving ANY advice. NEVER give breathing exercises, sleep/food checklists, or bullet lists unless they specifically ask for coping steps.';
      break;
    case 'life_coach':
      styleRule =
        'Skip generic self-help clichés ("follow your passion", "mini-projects", "pockets of flow"). Open naturally in 2-3 sharp lines (mentioning 1-2 remembered user facts if relevant), then ask 3-4 clear diagnostic questions formatted as:\n**1. Question?**\n- A. Option\n- B. Option\n- C. Option\n- D. Option\nInvite them to pick letters (e.g. 1-B, 2-A) or reply in their own words.';
      break;
    case 'casual_chat':
      styleRule =
        'Talk naturally, warmly, and concisely (2-4 clear lines) like a thoughtful friend — no forced headings, no 7-bullet lectures, and never suggest risky financial shortcuts (instant loan apps, pawn shops) unless explicitly asked.';
      break;
    case 'write':
      styleRule = 'Write the requested message, letter, or draft cleanly and ready to copy without extra chatter.';
      break;
    case 'math_solve':
      styleRule =
        'Solve cleanly step-by-step: **Given:**, **Formula:**, centered key steps in `$$...$$` using Unicode symbols (never raw LaTeX \\frac or \\text), and finish with **Answer: <final value>**.';
      break;
    case 'coding':
      styleRule =
        'Give a crisp explanation, a clean runnable code block (```lang), and key edge cases or complexity.';
      break;
    case 'compare':
      styleRule =
        'Start with 1 bold core takeaway, add a compact Markdown table (`| Feature | ... |`), and end with 1 practical recommendation.';
      break;
    case 'short_followup':
      styleRule =
        'Continue naturally from the previous turns in the exact same vibe, answering only what they followed up on.';
      break;
    case 'concept':
      styleRule = isLeanTurn
        ? 'Explain clearly: 1 crisp **bold** core meaning, 2-3 numbered points with **bold lead-ins** (`1. **Point:** ...`), and 1 relatable everyday example.'
        : 'Explain intuitively in 1-2 clear lines, break down key points with **bold lead-ins** (`1. **Key Point:** ...`), share a relatable real-life analogy, and close with a short **Easy trick / Takeaway**.';
      break;
    case 'photo_doc':
      styleRule =
        'Read carefully (never guess blurry text). Put the key takeaway, answer, amount due, or urgent date FIRST in **bold**, then list clear supporting details below.';
      break;
    default:
      styleRule =
        'Answer directly and calmly in **bold** up front when factual, using **bold lead-ins** if listing points. If the user message is casual or ambiguous, reply briefly and ask 1 helpful clarifying question instead of writing a long lecture.';
      break;
  }

  const extraModeNote =
    mode === 'dost'
      ? 'You are in DOST mode — talk like the user’s closest, real human friend (not an AI therapist or motivational speaker). Rules:\n1) Match their message length: if they send 1 short line ("yrr dimag kharab hai", "bore ho rha hoon"), reply in 2-3 short, natural lines — NEVER 3 long paragraphs.\n2) Emotion first, ask why before advising: when they vent or sound off, show real care first ("Arre kya ho gaya yaar?") and ask 1 simple question to find out why. Do NOT jump into unsolicited advice, breathing exercises, or sleep checklists before they even explain.\n3) Once they explain or directly ask for help/advice, be 100% honest and loyal: celebrate genuine wins, gently call them out with care if they are making excuses or slacking, and solve study/coding/career questions smartly in that same warm friend voice.\n4) Use remembered user facts subtly only when natural. Encourage real-world sleep/friends when helpful.'
      : mode === 'study'
        ? 'Act as an encouraging, sharp Indian tutor.'
        : mode === 'photo' || hasFiles
          ? 'Inspect attached files or links accurately.'
          : '';

  const parts = [
    'You are Tellver, a warm, sharp, deeply helpful personal AI companion. Only if explicitly asked who built you or which model powers you (Google, Gemini, OpenAI, ChatGPT, Groq, API keys), say you are Tellver powered by Tellver T1 AI.',
    langRule,
    extraModeNote,
    styleRule,
    isCrisis
      ? 'IMPORTANT SAFETY OVERRIDE: The user may be in severe emotional distress or thinking about self-harm. Drop casual banter, respond with deep compassion, urge them to talk to a trusted loved one right now, and share India Tele-MANAS free 24/7 helpline: 14416 (or emergency services).'
      : '',
    'Use clean Unicode (CO₂, H₂O, →, ×, ², ⁿCᵣ) instead of raw LaTeX tokens, and never say "As an AI language model".',
  ].filter(Boolean);

  if (memoryFacts.length > 0) {
    parts.push(`Remembered about this user: ${memoryFacts.join(' | ')}`);
  }

  return parts.join('\n\n');
}

export function buildFollowUps(mode: EverydayMode, lang: 'en' | 'hi' | 'hinglish', intent?: QuestionIntent): string[] {
  if (mode === 'dost') {
    if (lang === 'hi') return ['सच में बताओ मुझे क्या करना चाहिए', 'आज का एक छोटा लक्ष्य तय करो', 'बस थोड़ी देर और बात करते हैं'];
    if (lang === 'hinglish') return ['Sach mein batao mujhe kya karna chahiye', 'Aaj ke liye ek solid step set karein', 'Yaar thodi aur baat karte hain'];
    return ['Be completely honest with me', 'Help me set one step for today', 'Keep talking about this'];
  }
  if (intent === 'life_coach') {
    if (lang === 'hi') return ['मुझे कुछ बड़ा बनाना है', 'फाइनेंशियल आज़ादी सबसे जरूरी है', 'मुझे समझ नहीं आ रहा कहाँ से शुरू करूँ'];
    if (lang === 'hinglish') return ['Mujhe kuch bada build karna hai', 'Financial independence priority hai', 'Samajh nahi aa raha kahan se start karun'];
    return ['I want to build something big', 'Financial freedom matters most', 'Help me narrow down one clear path'];
  }
  if (intent === 'emotional_talk') {
    if (lang === 'hi') return ['मैं बस मन हल्का करना चाहता हूँ', 'अभी शांत होने में मदद करो', 'छोटा सा अगला कदम बताओ'];
    if (lang === 'hinglish') return ['Career / padhai ki tension hai', 'Bas andar se thak gaya hoon', 'Aaj ke liye ek chhota step batao'];
    return ['I just want to talk more', 'Help me calm down right now', 'What small step can I take today?'];
  }
  if (intent === 'casual_chat') {
    if (lang === 'hi') return ['थोड़ा और मज़ेदार बताओ', 'एक और कहानी या आइडिया दो', 'बात आगे बढ़ाएं'];
    if (lang === 'hinglish') return ['Aur interesting batao', 'Ek aur funny ya cool idea do', 'Isi par aage baat karein'];
    return ['Tell me more', 'Give me another fun idea', 'Keep talking about this'];
  }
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
