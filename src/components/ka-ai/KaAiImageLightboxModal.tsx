'use client';

import React, { useEffect } from 'react';
import { Download, X } from 'lucide-react';

interface KaAiImageLightboxModalProps {
  image: { src: string; name?: string } | null;
  onClose: () => void;
}

export function KaAiImageLightboxModal({ image, onClose }: KaAiImageLightboxModalProps) {
  useEffect(() => {
    if (!image) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl flex items-center justify-between text-white pb-3 px-1"
      >
        <span className="text-xs sm:text-sm font-medium text-zinc-300 truncate max-w-[70%]">
          {image.name || 'Tellver Image'}
        </span>
        <div className="flex items-center gap-2">
          <a
            href={image.src}
            download={image.name || `tellver-${Date.now()}.png`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      <img
        src={image.src}
        alt={image.name || 'Preview'}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[82vh] max-w-full rounded-2xl object-contain shadow-2xl border border-white/10"
      />
    </div>
  );
}
