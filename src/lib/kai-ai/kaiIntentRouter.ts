export type EverydayIntentDecision =
  | { kind: 'chat' }
  | { kind: 'export_pdf' }
  | { kind: 'generate_image'; resolvedPrompt: string }
  | { kind: 'ambiguous_choice'; topicPrompt: string };

const EXPLICIT_PDF_OR_PAGE_REGEX =
  /\b(pdf|make\s+pdf|create\s+pdf|export\s+(as\s+)?pdf|download\s+pdf|save\s+(as\s+)?(pdf|page|notes)|printable\s+page|study\s+sheet|notes\s+sheet|iska\s+pdf|pdf\s+banao|page\s+banao|image\s+of\s+(this|that|the\s+above)\s+(text|letter|application|essay|notes|summary))\b/i;

const AMBIGUOUS_IMAGE_OF_ANSWER_REGEX =
  /\b(make|create|generate|convert|turn|give|show|banao)\b.*\b(image|img|pic|picture|photo|photu)\b.*\b(this|that|it|above|answer|reply|response|ise|iska|iske|in|these|those)\b|\b(ise|iska|in\s+ka|these\s+answer|this\s+answer)\b.*\b(image|photo|pic|picture)\b/i;

const EXPLICIT_VISUAL_GENERATE_REGEX =
  /^\s*(please\s+)?(can\s+you\s+|could\s+you\s+)?(draw|paint|sketch|illustrate)\b|^\s*(please\s+)?(can\s+you\s+|could\s+you\s+)?(design|create|make|generate|render|banao|banado|bana\s+do)\b.*\b(image|picture|photo|poster|logo|sticker|illustration|diagram|drawing|cartoon|wallpaper|portrait|painting|sketch|banner|card|icon)\b|\b(diagram|illustration|picture|drawing|sticker|poster|logo)\s+(of|for|showing|ka|ki)\b/i;

const QUESTION_ABOUT_VISUAL_REGEX =
  /\b(what\s+is|explain|describe|read|solve|find|tell\s+me\s+about|from\s+this|in\s+this\s+(image|diagram|photo|picture)|on\s+page)\b/i;

function summarizeContextTopic(lastUserMsg: string, lastAssistantMsg: string): string {
  const userClean = lastUserMsg.replace(/\s+/g, ' ').trim();
  const assistantClean = lastAssistantMsg
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[#*_`>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const source = userClean.length >= 8 ? userClean : assistantClean;
  return source.slice(0, 180);
}

/**
 * Routes Tellver everyday messages accurately across:
 * 1) ₹0 PDF / Study Page export
 * 2) Ambiguous "make image of this answer" 2-button clarification (₹0 until user chooses)
 * 3) Direct AI visual / diagram generation
 * 4) Standard chat
 */
export function classifyEverydayOutputIntent(params: {
  prompt: string;
  imageMode: boolean;
  hasAttachments: boolean;
  lastUserMsg?: string;
  lastAssistantMsg?: string;
}): EverydayIntentDecision {
  const {
    prompt,
    imageMode,
    hasAttachments,
    lastUserMsg = '',
    lastAssistantMsg = '',
  } = params;
  const trimmed = prompt.trim();
  if (!trimmed || hasAttachments) {
    return { kind: 'chat' };
  }

  const hasPriorAnswer = lastAssistantMsg.trim().length >= 25;
  const contextTopic = summarizeContextTopic(lastUserMsg, lastAssistantMsg);

  // Explicit PDF / printable text-page requests always map cleanly to ₹0 PDF export
  if (!imageMode && hasPriorAnswer && EXPLICIT_PDF_OR_PAGE_REGEX.test(trimmed)) {
    return { kind: 'export_pdf' };
  }

  // Ambiguous "make an image of this answer" right after a reply -> 2 free choice buttons
  if (hasPriorAnswer && AMBIGUOUS_IMAGE_OF_ANSWER_REGEX.test(trimmed)) {
    const isExplicitDiagram = /\b(diagram|flowchart|labeled|sketch|illustration)\b/i.test(trimmed);
    if (isExplicitDiagram) {
      return {
        kind: 'generate_image',
        resolvedPrompt: contextTopic
          ? `Create a clear, student-friendly educational diagram illustrating: ${contextTopic}`
          : trimmed,
      };
    }
    if (!imageMode) {
      return {
        kind: 'ambiguous_choice',
        topicPrompt: contextTopic
          ? `Create a clear visual illustration or labeled educational diagram about: ${contextTopic}`
          : trimmed,
      };
    }
  }

  // Direct Image Mode toggle ON (enrich vague pronouns if a prior answer exists)
  if (imageMode) {
    const hasPronounRef = /\b(this|that|it|above|these|answer|ise|iska)\b/i.test(trimmed);
    return {
      kind: 'generate_image',
      resolvedPrompt:
        hasPriorAnswer && hasPronounRef && contextTopic
          ? `${trimmed} — based on topic: ${contextTopic}`
          : trimmed,
    };
  }

  // Auto-detect clear standalone "draw/generate image/diagram of X" requests in normal chat
  if (!QUESTION_ABOUT_VISUAL_REGEX.test(trimmed) && EXPLICIT_VISUAL_GENERATE_REGEX.test(trimmed)) {
    const hasPronounRef = /\b(this|that|it|above|these|answer|ise|iska)\b/i.test(trimmed);
    return {
      kind: 'generate_image',
      resolvedPrompt:
        hasPriorAnswer && hasPronounRef && contextTopic
          ? `Create a clear, student-friendly visual illustration/diagram for: ${contextTopic}`
          : trimmed,
    };
  }

  return { kind: 'chat' };
}
