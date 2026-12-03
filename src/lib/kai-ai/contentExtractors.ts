import JSZip from 'jszip';
import { safePublicFetch } from '@/lib/security/ssrfGuard';

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  base64: string;
}

export interface ExtractedUrlContent {
  url: string;
  title: string;
  text: string;
}

const MAX_EXTRACTED_CHARS = 2500;
const MAX_ZIP_BYTES = 8 * 1024 * 1024;
const MAX_ZIP_UNCOMPRESSED_BYTES = 12 * 1024 * 1024;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function assertSafeZipBudget(zip: JSZip): boolean {
  const entries = Object.values(zip.files);
  if (entries.length > 300) return false;
  let totalUncompressed = 0;
  for (const entry of entries) {
    const rawSize = Number((entry as any)._data?.uncompressedSize || 0);
    if (rawSize > MAX_ZIP_UNCOMPRESSED_BYTES) return false;
    totalUncompressed += rawSize;
    if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) return false;
  }
  return true;
}

/**
 * Extracts up to 2 safe public URLs from the user prompt and fetches readable page text.
 */
export async function extractWebPagesFromPrompt(prompt: string): Promise<ExtractedUrlContent[]> {
  const matches = Array.from(new Set(prompt.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi) || [])).slice(0, 2);
  if (matches.length === 0) return [];

  const results: ExtractedUrlContent[] = [];
  for (const raw of matches) {
    const cleanedRaw = raw.replace(/[.,);!?]+$/, '');

    try {
      const safeUrl = new URL(cleanedRaw);
      const res = await safePublicFetch(safeUrl.toString(), {
        timeoutMs: 6000,
        maxRedirects: 2,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; KAI-AI/1.0)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
        },
      });
      if (!res.ok) continue;
      const ctype = (res.headers.get('content-type') || '').toLowerCase();
      if (!ctype.includes('text/') && !ctype.includes('html') && !ctype.includes('json') && !ctype.includes('xml')) {
        continue;
      }

      const rawText = (await res.text()).slice(0, 400_000);
      const titleMatch = rawText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = decodeXmlEntities((titleMatch?.[1] || safeUrl.hostname).replace(/\s+/g, ' ').trim());

      const bodyOnly = rawText
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
        .replace(/<\/?(p|div|li|h[1-6]|tr|br|section|article)[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, ' ');

      const readable = decodeXmlEntities(bodyOnly)
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, 2200);

      if (readable.length > 30) {
        results.push({ url: safeUrl.toString(), title, text: readable });
      }
    } catch {}
  }
  return results;
}

function parseDocxXml(xml: string): string {
  const withBreaks = xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<\/w:tr>/g, '\n')
    .replace(/<\/w:tc>/g, ' | ')
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<[^>]+>/g, '');
  return decodeXmlEntities(withBreaks)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseXlsxSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siMatches = xml.match(/<si[\s\S]*?<\/si>/g) || [];
  for (const si of siMatches) {
    const parts = (si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map((t) =>
      decodeXmlEntities(t.replace(/<[^>]+>/g, ''))
    );
    strings.push(parts.join(''));
  }
  return strings;
}

function parseXlsxSheet(xml: string, shared: string[]): string {
  const rows: string[] = [];
  const rowMatches = xml.match(/<row[^>]*>[\s\S]*?<\/row>/g) || [];
  for (const rowXml of rowMatches.slice(0, 200)) {
    const cells: string[] = [];
    const cellMatches = rowXml.match(/<c\b[\s\S]*?<\/c>/g) || [];
    for (const cell of cellMatches.slice(0, 30)) {
      const typeMatch = cell.match(/\bt="([^"]+)"/);
      const cellType = typeMatch?.[1] || '';
      const vMatch = cell.match(/<v>([\s\S]*?)<\/v>/);
      const inlineMatch = cell.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>[\s\S]*?<\/is>/);
      let val = '';
      if (inlineMatch) {
        val = decodeXmlEntities(inlineMatch[1]);
      } else if (vMatch) {
        if (cellType === 's') {
          val = shared[Number(vMatch[1])] ?? vMatch[1];
        } else {
          val = decodeXmlEntities(vMatch[1]);
        }
      }
      cells.push(val.replace(/\s+/g, ' ').trim());
    }
    if (cells.some(Boolean)) {
      rows.push(cells.join(' | '));
    }
  }
  return rows.join('\n');
}

/**
 * Extracts readable text for .docx, .xlsx, .csv, .txt, and JSON attachments.
 * Images and PDFs stay as native Gemini multimodal inlineData parts.
 */
export async function partitionAttachmentsForGemini(attachments: AttachmentPayload[]): Promise<{
  inlineParts: Array<{ inlineData: { mimeType: string; data: string } }>;
  extractedDocsText: string[];
}> {
  const inlineParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
  const extractedDocsText: string[] = [];

  for (const att of attachments.slice(0, 3)) {
    if (!att?.base64) continue;
    const lowerName = (att.name || '').toLowerCase();
    const mime = (att.mimeType || '').toLowerCase();

    if (mime.startsWith('image/') || mime === 'application/pdf' || lowerName.endsWith('.pdf')) {
      inlineParts.push({
        inlineData: {
          mimeType: mime || (lowerName.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
          data: att.base64,
        },
      });
      continue;
    }

    const buf = Buffer.from(att.base64, 'base64');

    if (
      lowerName.endsWith('.csv') ||
      lowerName.endsWith('.txt') ||
      lowerName.endsWith('.md') ||
      lowerName.endsWith('.json') ||
      mime.startsWith('text/') ||
      mime === 'text/csv'
    ) {
      const text = buf.toString('utf8').replace(/\0/g, '').trim().slice(0, MAX_EXTRACTED_CHARS);
      if (text) {
        extractedDocsText.push(`--- File: ${att.name} ---\n${text}`);
      }
      continue;
    }

    if (
      lowerName.endsWith('.docx') ||
      mime.includes('wordprocessingml.document')
    ) {
      try {
        if (buf.length > MAX_ZIP_BYTES) {
          extractedDocsText.push(`--- File: ${att.name} (file too large) ---`);
          continue;
        }
        const zip = await JSZip.loadAsync(buf);
        if (!assertSafeZipBudget(zip)) {
          extractedDocsText.push(`--- File: ${att.name} (archive exceeded safety budget) ---`);
          continue;
        }
        const docXml = await zip.file('word/document.xml')?.async('string');
        if (docXml) {
          const text = parseDocxXml(docXml).slice(0, MAX_EXTRACTED_CHARS);
          if (text) extractedDocsText.push(`--- DOCX: ${att.name} ---\n${text}`);
        }
      } catch {
        extractedDocsText.push(`--- File: ${att.name} (could not read DOCX XML cleanly) ---`);
      }
      continue;
    }

    if (
      lowerName.endsWith('.xlsx') ||
      mime.includes('spreadsheetml.sheet')
    ) {
      try {
        if (buf.length > MAX_ZIP_BYTES) {
          extractedDocsText.push(`--- File: ${att.name} (file too large) ---`);
          continue;
        }
        const zip = await JSZip.loadAsync(buf);
        if (!assertSafeZipBudget(zip)) {
          extractedDocsText.push(`--- File: ${att.name} (archive exceeded safety budget) ---`);
          continue;
        }
        const sharedXml = await zip.file('xl/sharedStrings.xml')?.async('string');
        const shared = sharedXml ? parseXlsxSharedStrings(sharedXml) : [];
        const sheetNames = Object.keys(zip.files)
          .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n))
          .sort()
          .slice(0, 4);
        const sheetsOut: string[] = [];
        for (const sName of sheetNames) {
          const sXml = await zip.file(sName)?.async('string');
          if (sXml) {
            const parsed = parseXlsxSheet(sXml, shared);
            if (parsed) sheetsOut.push(`[${sName.split('/').pop()}]\n${parsed}`);
          }
        }
        const combined = sheetsOut.join('\n\n').slice(0, MAX_EXTRACTED_CHARS);
        if (combined) {
          extractedDocsText.push(`--- Excel: ${att.name} ---\n${combined}`);
        }
      } catch {
        extractedDocsText.push(`--- File: ${att.name} (could not parse Excel sheets cleanly) ---`);
      }
    }
  }

  return { inlineParts, extractedDocsText };
}
