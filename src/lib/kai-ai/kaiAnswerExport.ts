/**
 * Client-side ₹0 utilities for Tellver:
 * - Compact thumbnail generation (prevents localStorage quota errors)
 * - Clean A4 Printable / Save-as-PDF Study Sheet export
 * - Lightweight WhatsApp-ready PNG card export
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function markdownToPrintableHtml(md: string): string {
  const blocks = md.split(/\n{2,}/);
  return blocks
    .map((block) => {
      const trimmed = block.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('```')) {
        const inner = trimmed.replace(/^```[^\n]*\n?/, '').replace(/```$/, '');
        return `<pre><code>${escapeHtml(inner)}</code></pre>`;
      }
      const lines = trimmed.split('\n');
      if (lines.every((l) => /^(\s*[-*•]|\s*\d+\.)\s+/.test(l))) {
        const items = lines
          .map((l) => l.replace(/^(\s*[-*•]|\s*\d+\.)\s+/, ''))
          .map((item) => `<li>${formatInline(item)}</li>`)
          .join('');
        return `<ul>${items}</ul>`;
      }
      return `<p>${lines.map(formatInline).join('<br/>')}</p>`;
    })
    .join('');
}

function formatInline(line: string): string {
  let out = escapeHtml(line);
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

export function createLightThumbnail(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) {
      return resolve('');
    }
    const img = new window.Image();
    img.onerror = () => resolve('');
    img.onload = () => {
      const maxDim = 320;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round((img.width || 1) * scale));
      const h = Math.max(1, Math.round((img.height || 1) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve('');
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.65));
    };
    img.src = dataUrl;
  });
}

export function exportAnswerAsPdf(params: {
  title?: string;
  content: string;
  sources?: Array<{ title: string; uri: string }>;
}) {
  if (typeof window === 'undefined' || !params.content.trim()) return;
  const safeTitle = escapeHtml((params.title || 'Tellver Study Notes').slice(0, 120));
  const bodyHtml = markdownToPrintableHtml(params.content);
  const sourcesHtml =
    params.sources && params.sources.length > 0
      ? `<div class="sources"><strong>Sources:</strong> ${params.sources
          .map((s) => escapeHtml(s.title || s.uri))
          .join(' · ')}</div>`
      : '';

  const html = `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle} — Tellver</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: 'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif;
      color: #0f172a; background: #f8fafc; line-height: 1.6;
    }
    .bar {
      position: sticky; top: 0; background: #09090b; color: #fff;
      padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; font-size: 13px;
    }
    .bar button {
      background: #facc15; color: #09090b; border: 0; border-radius: 999px;
      padding: 7px 15px; font-weight: 800; cursor: pointer;
    }
    .page {
      max-width: 780px; margin: 18px auto; background: #fff; padding: 28px 34px;
      border-radius: 14px; border: 1px solid #e2e8f0;
    }
    .hdr {
      display: flex; justify-content: space-between; align-items: center;
      border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 16px;
    }
    .brand { font-size: 18px; font-weight: 800; letter-spacing: -0.02em; }
    .meta { font-size: 11px; color: #64748b; font-weight: 600; }
    h1 { font-size: 17px; margin: 0 0 14px; color: #0f172a; }
    p { margin: 0 0 10px; font-size: 13.5px; }
    ul { margin: 0 0 12px; padding-left: 20px; font-size: 13.5px; }
    li { margin-bottom: 5px; }
    pre {
      background: #0f172a; color: #f8fafc; padding: 12px 14px; border-radius: 8px;
      overflow-x: auto; font-size: 12px; margin: 10px 0;
    }
    code { background: #f1f5f9; padding: 1px 5px; border-radius: 4px; font-size: 12px; }
    pre code { background: transparent; padding: 0; }
    .sources { margin-top: 14px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 11.5px; color: #475569; }
    .ftr { margin-top: 20px; padding-top: 10px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; }
    @media print {
      body { background: #fff; }
      .bar { display: none; }
      .page { margin: 0; padding: 0; border: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="bar">
    <span><strong>Tellver Study Page</strong> · Save as PDF or Print</span>
    <button onclick="window.print()">Save PDF / Print</button>
  </div>
  <div class="page">
    <div class="hdr">
      <div class="brand">Tellver AI · Notes</div>
      <div class="meta">${new Date().toLocaleDateString('en-IN')}</div>
    </div>
    <h1>${safeTitle}</h1>
    ${bodyHtml}
    ${sourcesHtml}
    <div class="ftr"><span>Generated with Tellver</span><span>kollabrix.in/kai-ai</span></div>
  </div>
  <script>setTimeout(function(){try{window.focus();window.print();}catch(e){}}, 350);</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=780');
  if (win) {
    win.document.write(html);
    win.document.close();
    return;
  }

  // Fallback for strict mobile WebViews that block popups: print via hidden iframe
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => iframe.remove(), 2000);
      }
    }, 350);
  } else {
    iframe.remove();
  }
}

export function exportAnswerAsPngCard(params: { title?: string; content: string }) {
  if (typeof document === 'undefined' || !params.content.trim()) return;
  const cleanText = params.content.replace(/[*`#]/g, '').trim();
  const canvas = document.createElement('canvas');
  const W = 960;
  const pad = 54;
  const lineH = 34;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.font = '500 22px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  const words = cleanText.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > W - pad * 2) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = test;
    }
    if (lines.length >= 34) break;
  }
  if (current && lines.length < 34) lines.push(current);

  const H = Math.max(460, 175 + lines.length * lineH + 76);
  canvas.width = W;
  canvas.height = H;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, W, 86);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Tellver AI', pad, 52);
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((params.title || 'Study Notes').slice(0, 44), pad + 150, 51);

  ctx.fillStyle = '#0F172A';
  ctx.font = '500 22px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, pad, 146 + idx * lineH);
  });

  ctx.fillStyle = '#64748B';
  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('kollabrix.in/kai-ai', pad, H - 30);

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `tellver-notes-${Date.now()}.png`;
  a.click();
}
