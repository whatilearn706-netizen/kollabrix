'use client';

import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

function toSubscripts(digits: string): string {
  return digits
    .split('')
    .map((ch) => SUBSCRIPT_MAP[ch] ?? ch)
    .join('');
}

function cleanMathExpression(expr: string): string {
  return expr
    .replace(/\\xrightarrow\[([^\]]*)\]\{([^{}]*)\}/g, (_, bottom, top) => {
      const parts = [top.trim(), bottom.trim()].filter(Boolean);
      return parts.length > 0 ? ` → (${parts.join(' / ')}) ` : ' → ';
    })
    .replace(/\\xrightarrow\{([^{}]*)\}/g, (_, top) =>
      top.trim() ? ` → (${top.trim()}) ` : ' → '
    )
    .replace(/\\xleftarrow\[([^\]]*)\]\{([^{}]*)\}/g, (_, bottom, top) => {
      const parts = [top.trim(), bottom.trim()].filter(Boolean);
      return parts.length > 0 ? ` ← (${parts.join(' / ')}) ` : ' ← ';
    })
    .replace(/\\xleftarrow\{([^{}]*)\}/g, (_, top) =>
      top.trim() ? ` ← (${top.trim()}) ` : ' ← '
    )
    .replace(/\\(?:text|mathrm|mathbf|mathsf)\{([^{}]+)\}/g, '$1')
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\rightarrow|\\to/g, '→')
    .replace(/\\leftarrow/g, '←')
    .replace(/\\leftrightarrow/g, '↔')
    .replace(/\\log/g, 'log')
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\le/g, '≤')
    .replace(/\\ge/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\approx/g, '≈')
    .replace(/\\pm/g, '±')
    .replace(/\\degree|\^\\circ/g, '°')
    .replace(/([A-Za-z0-9)])_\{(\d+)\}/g, (_, prefix, digits) => `${prefix}${toSubscripts(digits)}`)
    .replace(/([A-Za-z0-9)])_(\d+)/g, (_, prefix, digits) => `${prefix}${toSubscripts(digits)}`)
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/\^n\b/g, 'ⁿ')
    .replace(/\^r\b/g, 'ʳ')
    .replace(/([A-Za-z0-9)])_r\b/g, '$1ᵣ')
    .replace(/([A-Za-z0-9)])_n\b/g, '$1ₙ')
    .replace(/([A-Za-z0-9)])_\{([^}]+)\}/g, '$1_$2')
    .replace(/\s{2,}/g, ' ');
}

function cleanMathInline(text: string): string {
  const withoutMarkers = text.replace(/\[\[\/?KAI_EQ\]\]/g, '');
  const withoutDisplayMath = withoutMarkers.replace(/\$\$([\s\S]+?)\$\$/g, (_, inner) =>
    cleanMathExpression(inner).trim()
  );
  const withoutInlineMath = withoutDisplayMath.replace(/\$([^$\n]{1,120})\$/g, (_, inner) =>
    cleanMathExpression(inner).trim()
  );
  return cleanMathExpression(withoutInlineMath);
}

function renderInline(text: string, isLight: boolean): React.ReactNode[] {
  const cleaned = cleanMathInline(text);
  const tokens = cleaned.split(/(\[[^\]\n]+\]\([^)\s]+\)|`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('[') && tok.includes('](') && tok.endsWith(')')) {
      const m = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m) {
        return (
          <a
            key={i}
            href={m[2]}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-0.5 underline underline-offset-2 font-medium ${
              isLight ? 'text-blue-700 hover:text-blue-800' : 'text-sky-300 hover:text-sky-200'
            }`}
          >
            <span>{m[1]}</span>
            <ArrowUpRight className="w-3 h-3 shrink-0" />
          </a>
        );
      }
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length >= 2) {
      return (
        <code
          key={i}
          className={`px-1.5 py-0.5 rounded font-mono text-[12px] ${
            isLight
              ? 'bg-slate-100 text-slate-800 border border-slate-200'
              : 'bg-white/10 text-sky-200 border border-white/10'
          }`}
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length >= 4) {
      return (
        <strong
          key={i}
          className={isLight ? 'font-bold text-black tracking-[-0.01em]' : 'font-bold text-white'}
        >
          {tok.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function CopyableBlock({ code, lang, isLight }: { code: string; lang: string; isLight: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div
      className={`my-2.5 rounded-xl overflow-hidden border ${
        isLight ? 'border-slate-200 bg-slate-900 text-slate-100' : 'border-white/10 bg-[#050914]'
      }`}
    >
      <div className="px-3 py-1.5 border-b border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-400">
        <span className="uppercase">{lang || 'text'}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
          className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 text-xs font-mono overflow-x-auto leading-relaxed text-sky-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderLinesWithTables(text: string, isLight: boolean) {
  // Only promote standalone full-line $$...$$ blocks to centered equation cards; inline $$...$$ is cleaned inline
  const normalized = text.replace(
    /^[ \t]*\$\$([^\n]+?)\$\$[ \t]*$/gm,
    (_, inner) => `[[KAI_EQ]]${cleanMathExpression(inner).trim()}[[/KAI_EQ]]`
  );
  const lines = normalized.split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i].trimEnd();
    const trimmed = raw.trim();

    // Parse GFM Markdown tables cleanly
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\s*\|[\s:-]+\|/.test(lines[i + 1])
    ) {
      const headers = trimmed
        .slice(1, trimmed.endsWith('|') ? -1 : undefined)
        .split('|')
        .map((c) => c.trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const rowRaw = lines[i].trim();
        rows.push(
          rowRaw
            .slice(1, rowRaw.endsWith('|') ? -1 : undefined)
            .split('|')
            .map((c) => c.trim())
        );
        i++;
      }
      nodes.push(
        <div
          key={`tbl-${i}`}
          className={`my-2.5 overflow-x-auto rounded-xl border ${
            isLight ? 'border-slate-200' : 'border-white/10'
          }`}
        >
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className={isLight ? 'bg-slate-100 text-slate-900' : 'bg-white/[0.06] text-white'}>
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className={`px-3 py-2 font-bold border-b ${
                      isLight ? 'border-slate-200' : 'border-white/10'
                    }`}
                  >
                    {renderInline(h, isLight)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={isLight ? 'border-b border-slate-100' : 'border-b border-white/[0.06]'}
                >
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2">
                      {renderInline(cell, isLight)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (!trimmed) {
      nodes.push(<div key={i} className="h-1.5" />);
    } else if (trimmed.startsWith('[[KAI_EQ]]') && trimmed.endsWith('[[/KAI_EQ]]')) {
      const eq = trimmed.slice(10, -11).trim();
      nodes.push(
        <div
          key={i}
          className={`my-2 py-2.5 px-4 rounded-xl text-center font-medium text-[16px] tracking-wide ${
            isLight
              ? 'bg-zinc-50 text-zinc-950 border border-zinc-200/80'
              : 'bg-white/[0.03] text-white border border-white/[0.08]'
          }`}
        >
          {renderInline(eq, isLight)}
        </div>
      );
    } else if (/^[-*_]{3,}$/.test(trimmed)) {
      nodes.push(
        <hr key={i} className={isLight ? 'border-slate-200 my-2.5' : 'border-white/10 my-2.5'} />
      );
    } else if (trimmed.startsWith('### ')) {
      nodes.push(
        <h3 key={i} className={`text-[15px] font-semibold pt-2.5 ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
          {renderInline(trimmed.slice(4), isLight)}
        </h3>
      );
    } else if (trimmed.startsWith('## ')) {
      nodes.push(
        <h2 key={i} className={`text-[16.5px] font-semibold pt-3 ${isLight ? 'text-zinc-950' : 'text-white'}`}>
          {renderInline(trimmed.slice(3), isLight)}
        </h2>
      );
    } else if (trimmed.startsWith('# ')) {
      nodes.push(
        <h1 key={i} className={`text-[18px] font-semibold pt-3 ${isLight ? 'text-zinc-950' : 'text-white'}`}>
          {renderInline(trimmed.slice(2), isLight)}
        </h1>
      );
    } else if (/^[-*•]\s+/.test(trimmed)) {
      nodes.push(
        <div key={i} className="flex items-start gap-2.5 pl-1">
          <span className={isLight ? 'text-zinc-400 font-semibold mt-0.5' : 'text-zinc-500 font-semibold mt-0.5'}>•</span>
          <span className="flex-1">{renderInline(trimmed.replace(/^[-*•]\s+/, ''), isLight)}</span>
        </div>
      );
    } else if (/^\d+\.\s+/.test(trimmed)) {
      const m = trimmed.match(/^(\d+\.)\s+(.*)$/);
      nodes.push(
        <div key={i} className="flex items-start gap-2.5 pl-1">
          <span className={`font-medium text-[14px] mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            {m?.[1]}
          </span>
          <span className="flex-1">{renderInline(m?.[2] || trimmed, isLight)}</span>
        </div>
      );
    } else {
      nodes.push(<p key={i}>{renderInline(raw, isLight)}</p>);
    }
    i++;
  }

  return nodes;
}

/**
 * Everyday-friendly Markdown, Table, Math, and Copyable Block renderer for KΛ AI.
 */
export function KaAiEverydayMarkdown({
  content,
  isLight = false,
}: {
  content: string;
  isLight?: boolean;
}) {
  const parts = content.split(/(```[\w+-]*\n[\s\S]*?```)/g);
  return (
    <div
      className={`text-[15.5px] leading-[1.7] space-y-1.5 ${
        isLight ? 'text-zinc-600' : 'text-zinc-300'
      }`}
    >
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const nl = part.indexOf('\n');
          const lang = nl > 3 ? part.slice(3, nl).trim() : 'text';
          const code = nl >= 0 ? part.slice(nl + 1, -3).replace(/\n$/, '') : '';
          return <CopyableBlock key={idx} lang={lang} code={code} isLight={isLight} />;
        }
        return (
          <div key={idx} className="space-y-1">
            {renderLinesWithTables(part, isLight)}
          </div>
        );
      })}
    </div>
  );
}
