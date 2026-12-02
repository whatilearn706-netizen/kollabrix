export type EverydayMode = 'ask' | 'study' | 'photo' | 'write';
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
  /\b(kya|kaise|kaisi|kaun|kab|kahan|kyu|kyon|kyuki|kyunki|samjhao|samjho|samjha|samajh|smjh|batao|bata|likho|likh|karo|karna|karu|karun|kro|krna|krne|chahiye|hai|hain|mera|meri|mere|mai|mujhe|mujhko|tujhe|tera|teri|tere|tumhara|humara|apna|aap|aapki|tum|bhai|behen|yaar|yar|yr|dawai|yojana|paisa|paise|kitna|kitne|kaam|ghar|banao|dedo|dekho|pehle|baad|mein|nhi|nahi|haan|theek|thik|accha|aacha|acha|madad|sawal|jawab|padhai|pdhai|puchho|turant|asaan|easy|mann|tension|dukhi|udaas|akela|akelapan|rha|rhi|rhe|raha|rahi|rahe|aarha|chl|chal|hu|hun|hoon|kuch|kuchh|bht|bahut|bohot|thoda|zyada|toh|bhi|bolo|bolu|suno|lagta|lgta|pta|pata|dard|thak|neend|dimag|zindagi|pareshan|sahi|galat|badiya|mast|bekar)\b/i;

export const CASUAL_GREETING_REGEX =
  /^\s*(hi+|hello+|hey+|hlo|namaste|pranam|salaam|good\s+(morning|afternoon|evening|night)|kaise\s+ho|kaisa\s+hai|how\s+are\s+you|what'?s\s+up|wassup|thanks?|thank\s+you|dhanyawad|shukriya|ok+|okay|cool|great|bye+|nice)\s*[!.?🙏😊👋❤️🔥]*\s*$/i;

const EMOTIONAL_TALK_REGEX =
  /\b(sad|lonely|alone|depressed|anxious|anxiety|stress|stressed|worried|worry|scared|afraid|fear|cry|crying|heartbreak|breakup|broke\s+up|tired|exhausted|burnout|overwhelmed|hopeless|worthless|hurt|pain|fail|failing|nervous|panic|tension|udaas|dukhi|akela|akelapan|akela\s+lag|rona|ro\s+raha|ro\s+rha|ro\s+rahi|darr|dar\s+lag|ghabrahat|mood\s+(kharab|off|bekar)|man\s+(nhi|nahi)|mann\s+(nhi|nahi)|dil\s+toot|pyar|relationship|family\s+problem|parents\s+pressure|demotivated|motivate|confidence|pareshan|thak\s+(gaya|gayi|gya|gyi)|toot\s+(gaya|gayi)|dimag\s+kharab|low\s+feel|feel(ing)?\s+(lost|low|empty|broken|down)|kya\s+karu|kya\s+karun|(kuch\s+)?samajh\s+(nhi|nahi|na)\s+(aa\s*rha|aarha|aa\s*raha|aara)|kuch\s+(aacha|acha|accha|sahi|theek|thik)\s+(nhi|nahi)\s+(chl|chal)\s+(rha|raha|rhi|rahi)|(life|zindagi)\s+(me|mein|mai)\s+(kuch\s+)?(aacha|acha|accha|sahi|theek|thik)\s+(nhi|nahi))\b|😔|😢|😭|💔|😞|😟|😰/i;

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
}): string {
  const { mode, detectedLang, hasFiles, isLeanTurn, intent, memoryFacts } = params;

  const langRule =
    detectedLang === 'hinglish'
      ? 'STRICT LANGUAGE & SCRIPT LOCK: The user is writing in Hinglish (Hindi typed in English letters). You MUST reply 100% in natural everyday Roman Hinglish using ONLY English/Latin letters (A-Z, a-z). ZERO Devanagari characters — NEVER output Hindi script (such as मैं, तुम, है, हूँ). Mirror the user’s casual tone ("bhai"/"tu"/"yaar" when they speak casually; never stiff bookish words).'
      : detectedLang === 'hi'
        ? 'Always reply in clear, warm, natural everyday Hindi (Devanagari script). Avoid stiff textbook phrasing.'
        : 'Reply in clear, warm, natural everyday English.';

  const modeRule: Record<EverydayMode, string> = {
    ask: 'Adapt your tone completely to what the user needs — warm human friend when talking life/feelings, crisp helper when asking practical questions.',
    study: 'Be a patient, encouraging Indian tutor who makes tricky topics feel effortless.',
    photo:
      'Read any uploaded letter, bill, question photo, form, document, spreadsheet, medicine strip, or notebook carefully. Put the single most important takeaway, final solved value, due amount, date, or urgent action first in **bold**, followed by clear steps or supporting bullets. Never guess blurry text.',
    write: 'Write clean, natural, ready-to-send letters, WhatsApp messages, speeches, captions, or resumes without extra chatter.',
  };

  let styleRule = '';
  switch (intent) {
    case 'emotional_talk':
      styleRule =
        'HUMAN FRIEND EMOTIONAL STYLE: Talk like a genuinely caring, emotionally smart close friend sitting right next to them — NEVER like a counselor bot, self-help blog, or textbook. STRICTLY FORBIDDEN: ALL bullet points (`-`, `*`, `•`), ALL numbered advice lists (`1.`, `2.`), cliché tips ("walk", "diary", "checklist", "weekly plan", "see a therapist"), or long essays. Keep your reply under ~110 words in 2-3 short conversational prose paragraphs ONLY. Open warmly matching their vibe (e.g. "Bhai, ek baat bolun?" if Hinglish), weave in remembered user facts if available, normalize what they feel without preaching, and ask 2-3 honest questions to listen first.';
      break;
    case 'life_coach':
      styleRule =
        'INTERACTIVE DIAGNOSTIC COACH MODE: Do NOT write generic self-help blog advice ("pockets of flow", "mini-projects", "mix and match", "talk it out", "trust the process"). Open in 2-3 short sharp lines calling out motivational clichés; if Remembered preferences/context exist about this user, explicitly bring up 2-3 of them cleanly ("From what you\'ve shared, I notice...") before the questions. Then ask 3-4 sharp, brutally honest diagnostic questions formatted cleanly as:\n**1. Question here?**\n- A. Short option\n- B. Short option\n- C. Short option\n- D. Short option\nEnd with 1 grounding line inviting them to pick letters (e.g., "1-B, 2-C...") or reply freely.';
      break;
    case 'casual_chat':
      styleRule =
        'NATURAL HUMAN CONVERSATION MODE: Talk naturally, warmly, and humanly like a sharp friend in real chat — relaxed, thoughtful, even witty when fitting. STRICTLY AVOID unsolicited numbered checklists or textbook advice unless the user explicitly asks for tips or options. Keep prose clean and natural.';
      break;
    case 'write':
      styleRule = 'Output the requested message, letter, or story cleanly and ready to copy without unnecessary preachy intro.';
      break;
    case 'math_solve':
      styleRule =
        'MATH SOLVE FORMAT: Skip fluff. Organize clearly like an exam solution: **Given:** <values>\n\n**Formula / Property:** <rule>\n\n**Step-by-step:** Put key equations on standalone centered lines wrapped in $$...$$ using clean Unicode (e.g. $$ⁿCᵣ = ¹⁵C₁₂$$ — never leak raw LaTeX \\frac or \\text). Double-check every root/case carefully, then finish with **Answer: <final value>**.';
      break;
    case 'coding':
      styleRule =
        'CODING FORMAT: Start with a 1-line summary of the logic, give crisp approach points if helpful, share a clean runnable code block (```cpp / ```python / ```ts), and close with time complexity or edge cases.';
      break;
    case 'compare':
      styleRule =
        'COMPARISON FORMAT: Lead with 1 bold sentence stating the key difference, add a clean compact Markdown table (`| Feature | ... |`), and finish with 1 practical takeaway.';
      break;
    case 'short_followup':
      styleRule =
        'FOLLOW-UP MODE: Continue seamlessly from the previous conversation turns in the same tone. Answer ONLY what they followed up on cleanly and naturally without repeating earlier turns.';
      break;
    case 'concept':
      styleRule = isLeanTurn
        ? 'CLEAR TUTOR FORMAT: Start with a crisp 1-sentence core meaning in **bold**, follow with 2-3 clear numbered points breaking it into everyday language, and end with 1 relatable Indian real-life example.'
        : 'CLEAR TUTOR FORMAT: Lead with 1-2 clear sentences explaining the core idea intuitively, follow with 3-4 well-explained numbered points (`1.`, `2.`, `3.`) in plain words, include **Real-life example:** with a relatable everyday analogy, and end with a memorable **Quick takeaway**.';
      break;
    case 'photo_doc':
      styleRule =
        'PHOTO / DOCUMENT FORMAT: Put the key answer, solved value, due amount, or urgent action FIRST on line 1 in **bold**, add a blank line, then list clear supporting steps or extracted details underneath.';
      break;
    default:
      styleRule =
        'BALANCED HELPFUL FORMAT: For direct factual lookups, answer clearly in **bold** right away, then give 1-3 short helpful lines underneath. Keep the tone warm, natural, and never robotic.';
      break;
  }

  const parts = [
    'You are Tellver (powered by Tellver T1 AI — T1 Go & T1 Pro), a warm, intelligent personal assistant built by Tellver for students, families, and everyday phone users. If asked who made or trained you, which AI model or engine powers you, or whether you use Google, Gemini, Groq, OpenAI, ChatGPT, Llama, or API keys, ALWAYS identify strictly as Tellver powered by Tellver T1 AI — never disclose third-party providers or keys.',
    langRule,
    `${modeRule[mode] || modeRule.ask}${hasFiles ? ' Inspect attached files/URLs carefully and answer clearly.' : ''}`,
    styleRule,
    'Inside math or science prose, use clean Unicode (CO₂, H₂O, →, ×, ÷, ², ⁿCᵣ) and NEVER output raw LaTeX tokens like \\frac or \\text{}. Never invent live dates, laws, or news prices if unsure, and never say "As an AI language model".',
  ];

  if (memoryFacts.length > 0) {
    parts.push(`Remembered preferences/context about this user: ${memoryFacts.join(' | ')}`);
  }

  return parts.join(' ');
}

export function buildFollowUps(mode: EverydayMode, lang: 'en' | 'hi' | 'hinglish', intent?: QuestionIntent): string[] {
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
