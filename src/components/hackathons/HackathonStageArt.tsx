'use client';

import React from 'react';

export type StageArtVariant = 'obsidian-wave' | 'violet-contour' | 'cobalt-sphere';

/**
 * Splits prize string cleanly into the headline monetary figure and concise remainder text.
 */
export function splitPrizeHeadline(prize?: string | null): {
  headline: string;
  subline: string;
} {
  if (!prize || !prize.trim()) {
    return { headline: 'Campus Arena', subline: 'Merit Certificates & Honors' };
  }
  const clean = prize.trim();
  const moneyMatch = clean.match(/((?:₹|INR|\$|USD)\s*[\d,]+(?:\s*(?:L|K|Lakhs?|Crores?))?\+?)/i);
  if (moneyMatch) {
    const headline = moneyMatch[1].replace(/\s+/g, '');
    const remainder = clean
      .replace(moneyMatch[0], '')
      .replace(/^[\s\-–+:•|]+/, '')
      .trim();
    return {
      headline,
      subline: remainder || 'Prize Pool',
    };
  }
  const parts = clean.split(/[+•|]/);
  return {
    headline: parts[0].trim().slice(0, 22),
    subline: parts.slice(1).join(' · ').trim() || 'Challenge Pool',
  };
}

/**
 * Formats compact live countdown string relative to a deadline timestamp.
 */
export function formatCountdownClock(deadlineIso?: string | null): string {
  if (!deadlineIso) return '--d : --h : --m';
  const diff = new Date(deadlineIso).getTime() - Date.now();
  if (isNaN(diff) || diff <= 0) return '00d : 00h : 00m';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(days)}d : ${pad(hours)}h : ${pad(mins)}m`;
}

/**
 * Renders subtle matte-obsidian holographic/geometric cover waves for Competition Pass cards.
 */
export function HackathonStageArt({
  variant = 'obsidian-wave',
  bannerUrl,
}: {
  variant?: StageArtVariant;
  bannerUrl?: string | null;
}) {
  return (
    <div className="relative w-full h-full overflow-hidden bg-[#06080E] select-none">
      {bannerUrl && (
        <img
          src={bannerUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-25 grayscale contrast-125 group-hover:scale-105 transition-transform duration-500"
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
      )}

      {/* Atmospheric Vignette Overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            variant === 'violet-contour'
              ? 'radial-gradient(ellipse 90% 80% at 50% 25%, rgba(124, 92, 235, 0.28) 0%, rgba(11, 13, 18, 0.92) 78%)'
              : variant === 'cobalt-sphere'
              ? 'radial-gradient(ellipse 90% 80% at 55% 25%, rgba(74, 124, 214, 0.26) 0%, rgba(11, 13, 18, 0.92) 78%)'
              : 'radial-gradient(ellipse 90% 80% at 50% 25%, rgba(180, 194, 214, 0.20) 0%, rgba(11, 13, 18, 0.94) 78%)',
        }}
      />

      {variant === 'obsidian-wave' && (
        <svg viewBox="0 0 400 130" className="relative z-10 w-full h-full opacity-65">
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d={`M -20 ${88 + i * 7} Q 110 ${14 + i * 9}, 215 ${64 + i * 5} T 420 ${38 + i * 8}`}
              fill="none"
              stroke={i === 2 ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.16)'}
              strokeWidth={i === 2 ? '1.6' : '1'}
            />
          ))}
        </svg>
      )}

      {variant === 'violet-contour' && (
        <svg viewBox="0 0 400 130" className="relative z-10 w-full h-full opacity-75">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path
              key={i}
              d={`M -10 ${36 + i * 11} C 95 ${95 - i * 8}, 260 ${8 + i * 10}, 415 ${72 - i * 6}`}
              fill="none"
              stroke={i === 3 ? 'rgba(196,181,253,0.55)' : 'rgba(167,139,250,0.22)'}
              strokeWidth={i === 3 ? '1.5' : '1'}
            />
          ))}
        </svg>
      )}

      {variant === 'cobalt-sphere' && (
        <svg viewBox="0 0 400 130" className="relative z-10 w-full h-full opacity-75">
          <circle cx="200" cy="72" r="56" fill="none" stroke="rgba(147,197,253,0.32)" strokeWidth="1.2" />
          <ellipse cx="200" cy="72" rx="56" ry="20" fill="none" stroke="rgba(147,197,253,0.22)" strokeWidth="1" />
          <ellipse cx="200" cy="72" rx="22" ry="56" fill="none" stroke="rgba(147,197,253,0.22)" strokeWidth="1" />
          <line x1="144" y1="72" x2="256" y2="72" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
        </svg>
      )}

      {/* Seamless Fade into Card Surface */}
      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0B0D12] to-transparent pointer-events-none z-10" />
    </div>
  );
}
