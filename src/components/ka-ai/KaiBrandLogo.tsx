'use client';

import React, { useId } from 'react';

interface KaiBrandEmblemProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  isLight?: boolean;
}

/**
 * Tellver "Dialogue Prism" monogram SVG:
 * Two interlocking 180° geometric dialogue arcs separated by a uniform precision gap.
 * Renders in brushed platinum & smoked chrome on dark surfaces, or deep obsidian & slate on light.
 */
export function KaiBrandEmblem({
  className = '',
  size = 'sm',
  isLight = false,
}: KaiBrandEmblemProps) {
  const uid = useId().replace(/:/g, '');
  const leadClipId = `tv-dp-lead-${uid}`;
  const mask0Id = `tv-dp-m0-${uid}`;
  const mask1Id = `tv-dp-m1-${uid}`;

  const dims =
    size === 'lg' ? 'w-9 h-9' : size === 'md' ? 'w-7 h-7' : 'w-5 h-5';

  const primaryColor = isLight ? '#09090B' : '#FFFFFF';
  const secondaryColor = isLight ? '#475569' : '#94A3B8';

  const wingPath =
    'M -65.970 2.000 A 66 66 0 1 1 65.894 -3.736 A 13 13 0 0 1 52.915 10.000 L 21.5 10.000 A 10.5 10.5 0 0 1 11.0 -0.5 L 11.0 -4.5 A 10.5 10.5 0 0 1 21.5 -15.0 L 37.081 -15.0 A 40 40 0 0 0 -39.950 2.000 Z';

  return (
    <svg
      viewBox="26 26 148 148"
      fill="none"
      aria-hidden="true"
      className={`${dims} shrink-0 drop-shadow-[0_2px_10px_rgba(226,232,240,0.16)] ${className}`}
    >
      <defs>
        <clipPath id={leadClipId}>
          <rect x="0" y="-80" width="85" height="160" />
        </clipPath>
        <mask id={mask0Id} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
          <rect x="0" y="0" width="200" height="200" fill="white" />
          <g transform="translate(100 100) rotate(135)">
            <g clipPath={`url(#${leadClipId})`}>
              <path
                d={wingPath}
                fill="black"
                stroke="black"
                strokeWidth="12"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </mask>
        <mask id={mask1Id} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
          <rect x="0" y="0" width="200" height="200" fill="white" />
          <g transform="translate(100 100) rotate(-45)">
            <g clipPath={`url(#${leadClipId})`}>
              <path
                d={wingPath}
                fill="black"
                stroke="black"
                strokeWidth="12"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </mask>
      </defs>

      <g mask={`url(#${mask0Id})`}>
        <path
          d={wingPath}
          transform="translate(100 100) rotate(-45)"
          fill={primaryColor}
        />
      </g>
      <g mask={`url(#${mask1Id})`}>
        <path
          d={wingPath}
          transform="translate(100 100) rotate(135)"
          fill={secondaryColor}
        />
      </g>
    </svg>
  );
}
