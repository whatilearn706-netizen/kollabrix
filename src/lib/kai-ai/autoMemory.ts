import { getKaiAdminClient, loadUserMemoryFacts } from '@/lib/kai-ai/supabaseAdmin';

const PERSONAL_SIGNAL_REGEX =
  /\b(i am|i'm|im|my|mera|meri|mere|mai|main|mujhe|i build|building|making|startup|project|kollabrix|tellver|app|website|coding|developer|student|college|school|class \d+|jee|neet|upsc|gate|board|exam|job|work|working|intern|career|future|life|goal|dream|interest|passion|stuck|confused|stress|stressed|anxiety|city|live in|from |prefer|always reply)\b/i;

/**
 * Silently extracts 1-2 durable personal/background facts from conversational turns
 * into `kai_user_memory` (like ChatGPT cross-chat memory) using ultra-cheap gpt-4o-mini.
 * Skips pure informational/lookup queries so zero extra API spend occurs on normal questions.
 */
export async function maybeExtractAutoMemory(params: {
  userId: string;
  prompt: string;
  openAiKey?: string;
}) {
  const { userId, prompt, openAiKey } = params;
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 18 || cleaned.length > 520) return;
  if (!PERSONAL_SIGNAL_REGEX.test(cleaned)) return;

  const admin = getKaiAdminClient();
  if (!admin) return;

  try {
    const current = await loadUserMemoryFacts(userId);
    if (!current.enabled) return;

    let extractedFacts: string[] = [];

    if (openAiKey && openAiKey.startsWith('sk-')) {
      const existingSummary = current.facts.map((f) => `- ${f.text}`).join('\n');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${openAiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0.1,
            max_tokens: 90,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'Extract up to 2 short, durable user profile facts (projects, skills, studies, career goals, preferences, ongoing struggles) from the user message. Ignore temporary greetings or general trivia. Do not repeat facts already stored. Return JSON: {"facts": ["..."]}. Keep each fact <= 95 chars in crisp third-person ("Building X", "Preparing for Y"). Return {"facts":[]} if none.',
              },
              {
                role: 'user',
                content: `Existing memory:\n${existingSummary || '(none)'}\n\nNew user message:\n${cleaned}`,
              },
            ],
          }),
        });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          const raw = data?.choices?.[0]?.message?.content;
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed?.facts)) {
              extractedFacts = parsed.facts
                .map((x: unknown) => String(x || '').trim().slice(0, 110))
                .filter((x: string) => x.length >= 6);
            }
          }
        }
      } catch {
        clearTimeout(timer);
      }
    }

    if (extractedFacts.length === 0) return;

    const existingLower = new Set(current.facts.map((f) => f.text.toLowerCase()));
    const freshItems = extractedFacts
      .filter((text) => !existingLower.has(text.toLowerCase()))
      .slice(0, 2)
      .map((text, idx) => ({
        id: `auto-${Date.now()}-${idx}`,
        text,
        createdAt: new Date().toISOString(),
      }));

    if (freshItems.length === 0) return;

    const merged = [...freshItems, ...current.facts].slice(0, 18);
    await admin.from('kai_user_memory').upsert(
      { user_id: userId, enabled: true, facts: merged, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
  } catch {}
}
