'use client';

import React, { useState } from 'react';
import { BookOpen, Camera, CheckCircle2, HelpCircle, Share2, Sparkles } from 'lucide-react';
import { extractDiagnosticQuestions } from '@/lib/kai-ai/diagnosticOptions';
import type { EverydayMode } from '@/app/api/kai-ai/chat/route';

interface KaAiAnswerCardsProps {
  content: string;
  mode: EverydayMode;
  hasUserAttachment?: boolean;
  isLight: boolean;
  isLatest: boolean;
  streaming: boolean;
  onSendMessage: (promptText: string) => void;
}

function extractFirstBoldTakeaway(content: string): string | null {
  const m = content.match(/\*\*([^*\n]{12,180})\*\*/);
  return m ? m[1].trim() : null;
}

/**
 * Purpose-built interactive cards under Tellver replies:
 * - Life/Career Diagnostic: Full-row tappable A/B/C/D option cards
 * - Photo/Docs: At-a-glance highlight summary + 1-tap WhatsApp summary share
 * - Study: Formula/Takeaway highlight + 1-tap 3-MCQ practice quiz
 */
export function KaAiAnswerCards({
  content,
  mode,
  hasUserAttachment = false,
  isLight,
  isLatest,
  streaming,
  onSendMessage,
}: KaAiAnswerCardsProps) {
  const [picks, setPicks] = useState<Record<number, string>>({});

  if (!content || streaming || !isLatest) return null;

  const diagGroups = extractDiagnosticQuestions(content);
  if (diagGroups.length >= 2) {
    const pickedCount = diagGroups.filter((g) => Boolean(picks[g.qNumber])).length;
    return (
      <div
        className={`mt-3 rounded-2xl border p-3.5 space-y-3 ${
          isLight
            ? 'bg-blue-50/70 border-blue-200'
            : 'bg-[#111726]/90 border-blue-400/20'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wide ${
              isLight ? 'text-blue-700' : 'text-blue-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tap your answers directly</span>
          </span>
          {pickedCount > 0 && (
            <span className={`text-[11px] font-medium ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {pickedCount}/{diagGroups.length} picked
            </span>
          )}
        </div>

        <div className="space-y-3">
          {diagGroups.map((g) => (
            <div key={g.qNumber} className="space-y-1.5">
              <p className={`text-[12.5px] font-semibold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                {g.qNumber}. {g.question}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {g.options.map((opt) => {
                  const active = picks[g.qNumber] === opt.letter;
                  return (
                    <button
                      key={opt.letter}
                      type="button"
                      onClick={() =>
                        setPicks((prev) => ({
                          ...prev,
                          [g.qNumber]: active ? '' : opt.letter,
                        }))
                      }
                      className={`px-3 py-2 rounded-xl text-left text-[12.5px] border flex items-center gap-2 transition-all cursor-pointer ${
                        active
                          ? isLight
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-blue-500/25 text-blue-50 border-blue-400/60 shadow-[0_0_12px_rgba(59,130,246,0.2)]'
                          : isLight
                            ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                            : 'bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 border-white/10'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${
                          active
                            ? isLight
                              ? 'bg-white/20 text-white'
                              : 'bg-blue-400 text-slate-950'
                            : isLight
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {opt.letter}
                      </span>
                      <span className="flex-1 leading-snug">{opt.label}</span>
                      {active && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {pickedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              const replyLines = diagGroups
                .filter((g) => Boolean(picks[g.qNumber]))
                .map((g) => {
                  const letter = picks[g.qNumber];
                  const opt = g.options.find((o) => o.letter === letter);
                  return `${g.qNumber}-${letter}${opt ? ` (${opt.label})` : ''}`;
                });
              setPicks({});
              onSendMessage(replyLines.join(', '));
            }}
            className="w-full sm:w-auto px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-[0_4px_16px_rgba(37,99,235,0.35)]"
          >
            <span>Send {pickedCount} Answer{pickedCount > 1 ? 's' : ''} →</span>
          </button>
        )}
      </div>
    );
  }

  const keyTakeaway = extractFirstBoldTakeaway(content);

  if ((mode === 'photo' || hasUserAttachment) && keyTakeaway) {
    const waSummary = `*Summary:* ${keyTakeaway}\n\n${content.slice(0, 600)}\n\n— Tellver`;
    return (
      <div
        className={`mt-2.5 rounded-2xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
          isLight
            ? 'bg-blue-50/70 border-blue-200'
            : 'bg-blue-500/[0.08] border-blue-400/20'
        }`}
      >
        <div className="flex items-start gap-2 min-w-0">
          <Camera className={`w-4 h-4 shrink-0 mt-0.5 ${isLight ? 'text-blue-600' : 'text-blue-400'}`} />
          <div className="min-w-0">
            <span className={`block text-[10.5px] font-semibold uppercase tracking-wide ${isLight ? 'text-blue-700' : 'text-blue-300'}`}>
              At-a-Glance Takeaway
            </span>
            <p className={`text-[12.5px] font-medium line-clamp-2 ${isLight ? 'text-slate-800' : 'text-slate-100'}`}>
              {keyTakeaway}
            </p>
          </div>
        </div>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(waSummary)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
            isLight
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/30'
          }`}
        >
          <Share2 className="w-3 h-3" />
          <span>Share Summary</span>
        </a>
      </div>
    );
  }

  if (mode === 'study' && content.length >= 160) {
    return (
      <div
        className={`mt-2.5 rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${
          isLight
            ? 'bg-blue-50/70 border-blue-200'
            : 'bg-blue-500/[0.08] border-blue-400/20'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className={`w-4 h-4 shrink-0 ${isLight ? 'text-blue-600' : 'text-blue-400'}`} />
          <span className={`text-[12px] font-medium truncate ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
            {keyTakeaway ? keyTakeaway.slice(0, 58) : 'Practice this topic right now'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSendMessage('Quiz me with 3 quick exam MCQs on this topic and wait for my answers.')}
            className="px-3 py-1 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white"
          >
            <HelpCircle className="w-3 h-3" />
            <span>Quiz me (3 MCQs)</span>
          </button>
        </div>
      </div>
    );
  }

  return null;
}
