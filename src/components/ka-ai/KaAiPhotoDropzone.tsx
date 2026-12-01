'use client';

import React, { useState } from 'react';
import { ArrowRight, Camera, FileText, Plus, Upload, X } from 'lucide-react';

export interface EverydayAttachment {
  name: string;
  mimeType: string;
  base64: string;
  previewUrl?: string;
}

const PHOTO_INTENTS = [
  {
    id: 'explain' as const,
    label: 'Explain Simply',
    prompt: 'Read this photo or document carefully and explain what it means in simple, easy language.',
  },
  {
    id: 'solve' as const,
    label: 'Solve Question',
    prompt: 'Read the question in this photo and solve it step-by-step clearly.',
  },
  {
    id: 'dates' as const,
    label: 'Dates & Next Steps',
    prompt: 'Extract any key dates, amounts, warnings, and exact next steps from this photo or PDF.',
  },
];

interface KaAiPhotoDropzoneProps {
  isLight: boolean;
  attachments: EverydayAttachment[];
  note: string;
  errorMsg: string;
  onChangeNote: (val: string) => void;
  onRemoveAttachment: (idx: number) => void;
  onOpenCamera: () => void;
  onOpenFilePicker: () => void;
  onDropFiles: (files: File[]) => void;
  onAnalyze: (prompt: string) => void;
}

/**
 * Dedicated Camera & Document upload dropzone for Everyday KΛ AI's Photo & Papers mode.
 */
export function KaAiPhotoDropzone({
  isLight,
  attachments,
  note,
  errorMsg,
  onChangeNote,
  onRemoveAttachment,
  onOpenCamera,
  onOpenFilePicker,
  onDropFiles,
  onAnalyze,
}: KaAiPhotoDropzoneProps) {
  const [dragActive, setDragActive] = useState(false);
  const [intent, setIntent] = useState<'explain' | 'solve' | 'dates'>('explain');

  const triggerAnalyze = () => {
    const base = PHOTO_INTENTS.find((p) => p.id === intent)?.prompt || PHOTO_INTENTS[0].prompt;
    const combined = note.trim() ? `${note.trim()}\n(${base})` : base;
    onAnalyze(combined);
  };

  return (
    <div className="w-full max-w-[640px] mx-auto space-y-3">
      {errorMsg && <p className="text-xs text-rose-500 font-medium text-center">{errorMsg}</p>}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          onDropFiles(Array.from(e.dataTransfer.files || []));
        }}
        className={`rounded-2xl border-2 border-dashed p-6 sm:p-9 transition-all ${
          dragActive
            ? isLight
              ? 'border-zinc-900 bg-zinc-100'
              : 'border-white/50 bg-white/[0.06]'
            : isLight
              ? 'border-zinc-300 bg-zinc-50/80 hover:border-zinc-400'
              : 'border-white/15 bg-white/[0.02] hover:border-white/25'
        }`}
      >
        {attachments.length === 0 ? (
          <div className="flex flex-col items-center text-center space-y-4">
            <button
              type="button"
              onClick={onOpenCamera}
              aria-label="Take Photo"
              className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                isLight
                  ? 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm'
                  : 'bg-white text-zinc-950 hover:bg-zinc-200'
              }`}
            >
              <Camera className="w-6 h-6" />
            </button>

            <div className="space-y-1">
              <div className={`text-[15.5px] font-semibold ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                Take a photo or upload a file
              </div>
              <p className={`text-xs ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                Photos, PDF, Word (.docx), Excel (.xlsx), CSV, or TXT up to 4MB
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onOpenCamera}
                className={`px-4 py-2.5 rounded-full text-[13.5px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                    : 'bg-white hover:bg-zinc-200 text-zinc-950'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>Take Photo</span>
              </button>

              <button
                type="button"
                onClick={onOpenFilePicker}
                className={`px-4 py-2.5 rounded-full text-[13.5px] font-medium border inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-white hover:bg-zinc-100 border-zinc-300 text-zinc-800'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/15 text-zinc-100'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Gallery / Files</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {attachments.map((att, i) => (
                <div
                  key={`${att.name}-${i}`}
                  className={`relative rounded-xl border p-2 flex items-center gap-2.5 max-w-[220px] ${
                    isLight ? 'bg-white border-zinc-200' : 'bg-zinc-900 border-white/10'
                  }`}
                >
                  {att.previewUrl ? (
                    <img src={att.previewUrl} alt={att.name} className="w-12 h-12 rounded-lg object-cover shrink-0" />
                  ) : (
                    <div
                      className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${
                        isLight ? 'bg-zinc-100 text-zinc-700' : 'bg-white/10 text-zinc-200'
                      }`}
                    >
                      <FileText className="w-5 h-5" />
                    </div>
                  )}
                  <span className={`text-xs font-medium truncate pr-4 ${isLight ? 'text-zinc-800' : 'text-zinc-200'}`}>
                    {att.name}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove file"
                    onClick={() => onRemoveAttachment(i)}
                    className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center cursor-pointer ${
                      isLight ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600' : 'bg-white/10 hover:bg-white/20 text-zinc-300'
                    }`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}

              {attachments.length < 3 && (
                <button
                  type="button"
                  onClick={onOpenFilePicker}
                  className={`h-16 px-3.5 rounded-xl border border-dashed text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isLight
                      ? 'border-zinc-300 text-zinc-600 hover:bg-zinc-100'
                      : 'border-white/20 text-zinc-300 hover:bg-white/[0.06]'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {PHOTO_INTENTS.map((item) => {
                const selected = intent === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setIntent(item.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? isLight
                          ? 'bg-zinc-900 border-zinc-900 text-white'
                          : 'bg-white border-white text-zinc-950'
                        : isLight
                          ? 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                          : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.09]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
              <input
                type="text"
                value={note}
                onChange={(e) => onChangeNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    triggerAnalyze();
                  }
                }}
                placeholder="Optional: ask in English, Hindi, or Hinglish..."
                className={`flex-1 px-4 py-2.5 rounded-full border text-[13.5px] focus:outline-none ${
                  isLight
                    ? 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400'
                    : 'bg-zinc-900 border-white/10 text-zinc-100 placeholder:text-zinc-500 focus:border-white/25'
                }`}
              />

              <button
                type="button"
                onClick={triggerAnalyze}
                className={`px-5 py-2.5 rounded-full text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                  isLight
                    ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                    : 'bg-white hover:bg-zinc-200 text-zinc-950'
                }`}
              >
                <span>Understand Photo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
