'use client';

import React from 'react';
import { ProjectCategory } from '@/types/database';

export type SculpturalArtVariant =
  | 'drone-terrain'
  | 'gpu-blades'
  | 'qr-prism'
  | 'zk-rings'
  | 'neural-lens';

/**
 * Resolves a sculptural dark-glass visual archetype from the project title and category.
 */
export function resolveSculpturalVariant(
  title: string,
  category?: ProjectCategory | string
): SculpturalArtVariant {
  const text = `${title} ${category || ''}`.toLowerCase();
  if (
    text.includes('uav') ||
    text.includes('drone') ||
    text.includes('robot') ||
    text.includes('iot') ||
    text.includes('hardware')
  ) {
    return 'drone-terrain';
  }
  if (
    text.includes('slot') ||
    text.includes('gpu') ||
    text.includes('queue') ||
    text.includes('developer tools') ||
    text.includes('bench')
  ) {
    return 'gpu-blades';
  }
  if (
    text.includes('mess') ||
    text.includes('qr') ||
    text.includes('pay') ||
    text.includes('upi') ||
    text.includes('campus')
  ) {
    return 'qr-prism';
  }
  if (
    text.includes('safe') ||
    text.includes('web3') ||
    text.includes('zk') ||
    text.includes('grant') ||
    text.includes('crypto')
  ) {
    return 'zk-rings';
  }
  return 'neural-lens';
}

interface ProjectSculpturalArtProps {
  title: string;
  category?: ProjectCategory | string;
  compact?: boolean;
}

/**
 * Renders sculptural dark-glass 3D-inspired SVG product artwork tailored to each project domain.
 */
export function ProjectSculpturalArt({
  title,
  category,
  compact = false,
}: ProjectSculpturalArtProps) {
  const variant = resolveSculpturalVariant(title, category);

  return (
    <div
      aria-hidden="true"
      className="relative w-full h-full overflow-hidden bg-[#07090F] flex items-center justify-center select-none"
    >
      {/* Subtle Ambient Specular Light */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            variant === 'drone-terrain'
              ? 'radial-gradient(ellipse 85% 75% at 62% 45%, rgba(52, 211, 153, 0.16) 0%, rgba(16, 40, 34, 0.25) 45%, rgba(7, 9, 15, 0.96) 85%)'
              : variant === 'gpu-blades'
              ? 'radial-gradient(ellipse 80% 70% at 55% 35%, rgba(148, 163, 184, 0.18) 0%, rgba(15, 23, 38, 0.4) 48%, rgba(7, 9, 15, 0.96) 85%)'
              : variant === 'zk-rings'
              ? 'radial-gradient(ellipse 80% 70% at 55% 40%, rgba(196, 204, 218, 0.16) 0%, rgba(20, 24, 34, 0.35) 50%, rgba(7, 9, 15, 0.96) 85%)'
              : 'radial-gradient(ellipse 80% 70% at 55% 40%, rgba(110, 231, 183, 0.12) 0%, rgba(16, 28, 34, 0.32) 50%, rgba(7, 9, 15, 0.96) 85%)',
        }}
      />

      {variant === 'drone-terrain' && (
        <svg viewBox="0 0 360 200" className="relative z-10 w-full h-full">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={`M -10 ${135 + i * 10} C 75 ${75 + i * 7}, 165 ${165 - i * 4}, 250 ${95 + i * 8} T 380 ${115 + i * 6}`}
              fill="none"
              stroke={i % 2 === 0 ? 'rgba(52,211,153,0.28)' : 'rgba(255,255,255,0.12)'}
              strokeWidth="1.2"
            />
          ))}
          <path
            d="M 85 168 Q 190 42 295 110"
            fill="none"
            stroke="url(#droneArc)"
            strokeWidth="2.2"
          />
          <defs>
            <linearGradient id="droneArc" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(52,211,153,0.1)" />
              <stop offset="55%" stopColor="rgba(167,243,208,0.95)" />
              <stop offset="100%" stopColor="rgba(52,211,153,0.1)" />
            </linearGradient>
          </defs>
          <g transform="translate(184, 98)">
            <circle cx="-18" cy="-12" r="9" fill="rgba(11,14,20,0.8)" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" />
            <circle cx="18" cy="-12" r="9" fill="rgba(11,14,20,0.8)" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" />
            <circle cx="-18" cy="12" r="9" fill="rgba(11,14,20,0.8)" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" />
            <circle cx="18" cy="12" r="9" fill="rgba(11,14,20,0.8)" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" />
            <line x1="-18" y1="-12" x2="18" y2="12" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
            <line x1="18" y1="-12" x2="-18" y2="12" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
            <rect x="-7" y="-5" width="14" height="10" rx="3" fill="#181C26" stroke="rgba(52,211,153,0.75)" strokeWidth="1.3" />
          </g>
        </svg>
      )}

      {variant === 'gpu-blades' && (
        <svg viewBox="0 0 320 150" className="relative z-10 w-full h-full">
          {[0, 1, 2].map((idx) => (
            <g key={idx} transform={`translate(${54 + idx * 72}, ${24 + idx * 8})`}>
              <rect
                x="0"
                y="0"
                width="62"
                height="96"
                rx="10"
                fill="url(#bladeGrad)"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.2"
              />
              <rect x="10" y="14" width="42" height="5" rx="2.5" fill="rgba(255,255,255,0.16)" />
              <rect x="10" y="25" width="28" height="4" rx="2" fill="rgba(255,255,255,0.1)" />
              {[0, 1, 2, 3].map((led) => (
                <rect
                  key={led}
                  x={10 + led * 11}
                  y="76"
                  width="7"
                  height="7"
                  rx="2"
                  fill={led < 3 ? '#34D399' : 'rgba(255,255,255,0.15)'}
                  opacity={idx === 2 && led === 2 ? 0.35 : 0.9}
                />
              ))}
            </g>
          ))}
          <defs>
            <linearGradient id="bladeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(34,40,54,0.95)" />
              <stop offset="100%" stopColor="rgba(10,12,18,0.95)" />
            </linearGradient>
          </defs>
        </svg>
      )}

      {variant === 'qr-prism' && (
        <svg viewBox="0 0 320 150" className="relative z-10 w-full h-full">
          <g transform="translate(88, 22) rotate(-6)">
            <rect
              x="0"
              y="0"
              width="148"
              height="96"
              rx="14"
              fill="url(#glassCard)"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1.2"
            />
            <rect x="16" y="20" width="42" height="6" rx="3" fill="rgba(255,255,255,0.35)" />
            <rect x="16" y="34" width="60" height="4" rx="2" fill="rgba(255,255,255,0.14)" />
            <rect x="16" y="46" width="48" height="4" rx="2" fill="rgba(255,255,255,0.14)" />
            <g transform="translate(92, 20)">
              {[0, 1, 2, 3].map((r) =>
                [0, 1, 2, 3].map((c) => (
                  <rect
                    key={`${r}-${c}`}
                    x={c * 10}
                    y={r * 10}
                    width="7"
                    height="7"
                    rx="1.5"
                    fill={(r + c) % 2 === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(52,211,153,0.45)'}
                  />
                ))
              )}
            </g>
          </g>
          <defs>
            <linearGradient id="glassCard" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.14)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.02)" />
            </linearGradient>
          </defs>
        </svg>
      )}

      {variant === 'zk-rings' && (
        <svg viewBox="0 0 320 150" className="relative z-10 w-full h-full">
          <circle
            cx="142"
            cy="75"
            r="38"
            fill="none"
            stroke="url(#ringMetal)"
            strokeWidth="12"
          />
          <circle
            cx="182"
            cy="75"
            r="38"
            fill="none"
            stroke="url(#ringMetal2)"
            strokeWidth="12"
          />
          <defs>
            <linearGradient id="ringMetal" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E4E4E7" />
              <stop offset="50%" stopColor="#52525B" />
              <stop offset="100%" stopColor="#18181B" />
            </linearGradient>
            <linearGradient id="ringMetal2" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#A1A1AA" />
              <stop offset="60%" stopColor="#27272A" />
              <stop offset="100%" stopColor="#71717A" />
            </linearGradient>
          </defs>
        </svg>
      )}

      {variant === 'neural-lens' && (
        <svg viewBox="0 0 320 150" className="relative z-10 w-full h-full">
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d={`M 20 ${96 - i * 8} C 95 ${25 + i * 12}, 195 ${128 - i * 10}, 300 ${48 + i * 6}`}
              fill="none"
              stroke={i === 2 ? 'rgba(255,255,255,0.6)' : 'rgba(161,161,170,0.22)'}
              strokeWidth={i === 2 ? '3.5' : '1.4'}
            />
          ))}
        </svg>
      )}

      {!compact && (
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#0B0E14] to-transparent pointer-events-none z-20" />
      )}
    </div>
  );
}
