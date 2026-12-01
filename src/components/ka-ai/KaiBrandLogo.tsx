'use client';

import React from 'react';

interface KaiBrandEmblemProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Custom Titanium-Platinum KΛI monogram SVG featuring:
 * - Brushed platinum "K"
 * - Signature sculpted obsidian-titanium "Λ" with silver bevel
 * - Chamfered "I" pillar topped with a titanium spark diamond
 */
export function KaiBrandEmblem({ className = '', size = 'sm' }: KaiBrandEmblemProps) {
  const dims =
    size === 'lg' ? 'w-12 h-7' : size === 'md' ? 'w-10 h-6' : 'w-8 h-5';

  return (
    <svg
      viewBox="0 0 58 28"
      fill="none"
      aria-hidden="true"
      className={`${dims} shrink-0 drop-shadow-[0_2px_10px_rgba(226,232,240,0.22)] ${className}`}
    >
      <defs>
        <linearGradient id="kaiSilverGrad" x1="0" y1="2" x2="0" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="52%" stopColor="#E4E4E7" />
          <stop offset="100%" stopColor="#A1A1AA" />
        </linearGradient>

        <linearGradient id="kaiTitaniumLambda" x1="33" y1="4" x2="33" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D4D4D8" />
          <stop offset="48%" stopColor="#71717A" />
          <stop offset="100%" stopColor="#27272A" />
        </linearGradient>

        <linearGradient id="kaiBevel" x1="22" y1="3" x2="56" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FAFAFA" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#A1A1AA" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#52525B" stopOpacity="0.55" />
        </linearGradient>
      </defs>

      {/* Platinum K */}
      <path
        d="M2 5H7.2V12.8L15.1 5H21L11.7 14.3L21.2 24H15.2L7.2 15.8V24H2V5Z"
        fill="url(#kaiSilverGrad)"
      />

      {/* Signature Sculpted Titanium Λ */}
      <path
        d="M26.5 5H31.5L40.6 24H35L29 11L24.2 21.5L20.8 17.8L26.5 5Z"
        fill="url(#kaiTitaniumLambda)"
        stroke="url(#kaiBevel)"
        strokeWidth="0.95"
        strokeLinejoin="round"
      />

      {/* Chamfered I Pillar */}
      <path
        d="M45.8 10.6L51.2 8.2V24H45.8V10.6Z"
        fill="url(#kaiSilverGrad)"
      />

      {/* Titanium Spark Diamond over I */}
      <path
        d="M48.5 1.8L51.8 5L48.5 8.2L45.2 5L48.5 1.8Z"
        fill="url(#kaiBevel)"
      />
    </svg>
  );
}
