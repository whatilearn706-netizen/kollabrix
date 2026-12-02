export interface DiagnosticOptionItem {
  letter: string;
  label: string;
}

export interface DiagnosticQuestionGroup {
  qNumber: number;
  question: string;
  options: DiagnosticOptionItem[];
}

/**
 * Extracts structured numbered multiple-choice questions (e.g. 1. ... with - A. / - B. / - C.)
 * from assistant coaching replies so mobile users can tap answers instead of typing.
 */
export function extractDiagnosticQuestions(content: string): DiagnosticQuestionGroup[] {
  if (!content || !/\bA\.\s+/.test(content)) return [];
  const lines = content.split('\n').map((l) => l.trim());
  const groups: DiagnosticQuestionGroup[] = [];
  let current: DiagnosticQuestionGroup | null = null;

  for (const line of lines) {
    const qMatch = line.match(/^(?:\*\*)?(\d+)\.\s+(.+?)(?:\*\*)?$/);
    if (qMatch) {
      if (current && current.options.length >= 2) groups.push(current);
      current = {
        qNumber: Number(qMatch[1]),
        question: qMatch[2].replace(/\*\*/g, '').trim(),
        options: [],
      };
      continue;
    }

    if (current) {
      const optMatch = line.match(/^(?:[-*•]\s*)?([A-F])\.\s+(.+)$/);
      if (optMatch) {
        current.options.push({
          letter: optMatch[1],
          label: optMatch[2].replace(/\*\*/g, '').trim(),
        });
      }
    }
  }
  if (current && current.options.length >= 2) groups.push(current);
  return groups.length >= 2 ? groups.slice(0, 5) : [];
}
