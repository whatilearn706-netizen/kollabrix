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
 * Clean interactive cards under Tellver replies (Matte Obsidian / Crisp Off-White):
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
          isLight ? 'bg-white border-zinc-200 shadow-2xs' : 'bg-[#19191C] border-white/[0.08]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider ${
              isLight ? 'text-zinc-500' : 'text-zinc-400'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-500" />
            <span>Tap your answers directly</span>
          </span>
          {pickedCount > 0 && (
            <span className={`text-[11px] font-medium ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
              {pickedCount}/{diagGroups.length} picked
            </span>
          )}
        </div>

        <div className="space-y-3">
          {diagGroups.map((g) => (
            <div key={g.qNumber} className="space-y-1.5">
              <p className={`text-[12.5px] font-medium ${isLight ? 'text-zinc-900' : 'text-zinc-200'}`}>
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
                      className={`px-3 py-2 rounded-xl text-left text-[12.5px] border flex items-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? isLight
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-[#222226] text-white border-blue-500/60'
                          : isLight
                            ? 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                            : 'bg-white/[0.03] hover:bg-white/[0.07] text-zinc-300 border-white/[0.08]'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md text-[11px] font-semibold flex items-center justify-center shrink-0 ${
                          active
                            ? isLight
                              ? 'bg-white/20 text-white'
                              : 'bg-blue-500 text-white'
                            : isLight
                              ? 'bg-zinc-200 text-zinc-700'
                              : 'bg-white/10 text-zinc-300'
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
            className={`w-full sm:w-auto px-4 py-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              isLight
                ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                : 'bg-white hover:bg-zinc-200 text-zinc-950'
            }`}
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
          isLight ? 'bg-white border-zinc-200' : 'bg-[#19191C] border-white/[0.08]'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <Camera className={`w-4 h-4 shrink-0 mt-0.5 ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`} />
          <div className="min-w-0">
            <span className={`block text-[10.5px] font-medium uppercase tracking-wider ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              Key Takeaway
            </span>
            <p className={`text-[12.5px] font-medium line-clamp-2 ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
              {keyTakeaway}
            </p>
          </div>
        </div>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(waSummary)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`px-3 py-1.5 rounded-full text-[11.5px] font-medium border inline-flex items-center gap-1.5 shrink-0 transition-colors ${
            isLight
              ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-800'
              : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-zinc-100'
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
          isLight ? 'bg-white border-zinc-200' : 'bg-[#19191C] border-white/[0.08]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className={`w-4 h-4 shrink-0 ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`} />
          <span className={`text-[12px] font-medium truncate ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`}>
            {keyTakeaway ? keyTakeaway.slice(0, 58) : 'Practice this topic right now'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onSendMessage('Quiz me with 3 quick exam MCQs on this topic and wait for my answers.')}
          className={`px-3 py-1 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
            isLight
              ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
              : 'bg-white hover:bg-zinc-200 text-zinc-950'
          }`}
        >
          <HelpCircle className="w-3 h-3" />
          <span>Quiz me (3 MCQs)</span>
        </button>
      </div>
    );
  }

  return null;
}
