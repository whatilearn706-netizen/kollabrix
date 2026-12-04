'use client';

import React from 'react';
import { ProjectCategory } from '@/types/database';

export type BlueprintArchetype = 'radar' | 'ledger' | 'terminal' | 'graph' | 'grid';

/**
 * Selects a domain-authentic monochrome wireframe visual archetype from a project's metadata.
 */
export function resolveBlueprintArchetype(
  title: string,
  category?: ProjectCategory | string
): BlueprintArchetype {
  const haystack = `${title} ${category || ''}`.toLowerCase();
  if (
    haystack.includes('uav') ||
    haystack.includes('drone') ||
    haystack.includes('robot') ||
    haystack.includes('radar') ||
    haystack.includes('iot') ||
    haystack.includes('hardware')
  ) {
    return 'radar';
  }
  if (
    haystack.includes('mess') ||
    haystack.includes('pay') ||
    haystack.includes('ledger') ||
    haystack.includes('rebate') ||
    haystack.includes('social')
  ) {
    return 'ledger';
  }
  if (
    haystack.includes('slot') ||
    haystack.includes('gpu') ||
    haystack.includes('queue') ||
    haystack.includes('bench') ||
    haystack.includes('developer tools') ||
    haystack.includes('cli') ||
    haystack.includes('compiler')
  ) {
    return 'terminal';
  }
  if (
    haystack.includes('graph') ||
    haystack.includes('note') ||
    haystack.includes('ai/ml') ||
    haystack.includes('neural') ||
    haystack.includes('llm')
  ) {
    return 'graph';
  }
  return 'grid';
}

interface ProjectBlueprintPreviewProps {
  title: string;
  category?: ProjectCategory | string;
  variant?: 'spotlight' | 'card';
}

/**
 * Renders an atmospheric matte-obsidian SVG wireframe preview tailored to the project archetype.
 */
export function ProjectBlueprintPreview({
  title,
  category,
  variant = 'card',
}: ProjectBlueprintPreviewProps) {
  const archetype = resolveBlueprintArchetype(title, category);
  const isSpotlight = variant === 'spotlight';

  return (
    <div
      aria-hidden="true"
      className={`relative w-full h-full overflow-hidden bg-[#06080D] flex items-center justify-center select-none ${
        isSpotlight ? 'rounded-2xl border border-white/[0.08]' : ''
      }`}
    >
      {/* Subtle Blueprint Grid Background */}
      <div
        className="absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />

      {archetype === 'radar' && (
        <svg viewBox="0 0 320 140" className="relative z-10 w-full h-full max-h-[160px] px-4">
          <circle cx="160" cy="70" r="52" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <circle cx="160" cy="70" r="32" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="160" cy="70" r="10" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />
          <line x1="70" y1="70" x2="250" y2="70" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <line x1="160" y1="12" x2="160" y2="128" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <path
            d="M 160 70 C 195 25, 232 45, 206 96"
            fill="none"
            stroke="rgba(255,255,255,0.72)"
            strokeWidth="1.6"
          />
          <circle cx="206" cy="96" r="3.5" fill="#34D399" />
          <circle cx="160" cy="70" r="2.5" fill="#FFFFFF" />
          <rect x="20" y="18" width="52" height="14" rx="4" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)" />
          <rect x="26" y="23" width="28" height="3.5" rx="1.5" fill="rgba(255,255,255,0.45)" />
        </svg>
      )}

      {archetype === 'ledger' && (
        <svg viewBox="0 0 320 140" className="relative z-10 w-full h-full max-h-[140px] px-4">
          {/* Left Ledger Rows */}
          <rect x="18" y="24" width="154" height="92" rx="8" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.12)" />
          <line x1="18" y1="44" x2="172" y2="44" stroke="rgba(255,255,255,0.1)" />
          <rect x="28" y="32" width="46" height="4" rx="2" fill="rgba(255,255,255,0.45)" />
          <rect x="128" y="32" width="30" height="4" rx="2" fill="rgba(52,211,153,0.7)" />
          <rect x="28" y="56" width="84" height="4" rx="2" fill="rgba(255,255,255,0.22)" />
          <rect x="132" y="56" width="26" height="4" rx="2" fill="rgba(255,255,255,0.25)" />
          <rect x="28" y="74" width="68" height="4" rx="2" fill="rgba(255,255,255,0.2)" />
          <rect x="132" y="74" width="26" height="4" rx="2" fill="rgba(255,255,255,0.25)" />
          <rect x="28" y="92" width="92" height="4" rx="2" fill="rgba(255,255,255,0.18)" />
          {/* Right Analytics Bar Strip */}
          <rect x="186" y="24" width="116" height="92" rx="8" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.12)" />
          {[32, 48, 40, 62, 54, 72].map((h, i) => (
            <rect
              key={i}
              x={200 + i * 16}
              y={104 - h}
              width="9"
              height={h}
              rx="2"
              fill={i === 5 ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.16)'}
            />
          ))}
        </svg>
      )}

      {archetype === 'terminal' && (
        <svg viewBox="0 0 320 140" className="relative z-10 w-full h-full max-h-[140px] px-4">
          {/* Left Shell Window */}
          <rect x="18" y="24" width="94" height="92" rx="8" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.14)" />
          <text x="30" y="54" fill="rgba(255,255,255,0.8)" fontSize="13" fontFamily="monospace">
            &gt;_
          </text>
          <rect x="30" y="70" width="62" height="4" rx="2" fill="rgba(255,255,255,0.25)" />
          <rect x="30" y="82" width="46" height="4" rx="2" fill="rgba(52,211,153,0.65)" />
          <rect x="30" y="94" width="54" height="4" rx="2" fill="rgba(255,255,255,0.18)" />
          {/* Right Compute Queue Grid */}
          <rect x="124" y="24" width="178" height="92" rx="8" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.12)" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => {
            const col = idx % 4;
            const row = Math.floor(idx / 4);
            const isHighlighted = idx === 1;
            return (
              <g key={idx}>
                <rect
                  x={136 + col * 40}
                  y={38 + row * 34}
                  width="32"
                  height="24"
                  rx="4"
                  fill={isHighlighted ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.03)'}
                  stroke={isHighlighted ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.12)'}
                />
                {isHighlighted && (
                  <text x="142" y="53" fill="#FFFFFF" fontSize="8" fontFamily="monospace">
                    GPU
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {archetype === 'graph' && (
        <svg viewBox="0 0 320 140" className="relative z-10 w-full h-full max-h-[140px] px-4">
          <g stroke="rgba(255,255,255,0.22)" strokeWidth="1.2">
            <line x1="72" y1="68" x2="128" y2="38" />
            <line x1="72" y1="68" x2="128" y2="98" />
            <line x1="128" y1="38" x2="188" y2="56" />
            <line x1="128" y1="98" x2="188" y2="56" />
            <line x1="188" y1="56" x2="246" y2="42" />
            <line x1="188" y1="56" x2="240" y2="100" />
            <line x1="128" y1="38" x2="128" y2="98" />
          </g>
          {[
            { x: 72, y: 68, r: 8, active: false },
            { x: 128, y: 38, r: 9, active: true },
            { x: 128, y: 98, r: 7, active: false },
            { x: 188, y: 56, r: 10, active: true },
            { x: 246, y: 42, r: 8, active: false },
            { x: 240, y: 100, r: 7, active: false },
          ].map((node, i) => (
            <circle
              key={i}
              cx={node.x}
              cy={node.y}
              r={node.r}
              fill="#090B10"
              stroke={node.active ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.3)'}
              strokeWidth="1.4"
            />
          ))}
        </svg>
      )}

      {archetype === 'grid' && (
        <svg viewBox="0 0 320 140" className="relative z-10 w-full h-full max-h-[140px] px-4">
          <rect x="24" y="22" width="272" height="96" rx="8" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.12)" />
          <line x1="24" y1="42" x2="296" y2="42" stroke="rgba(255,255,255,0.1)" />
          <circle cx="38" cy="32" r="2.5" fill="rgba(255,255,255,0.3)" />
          <circle cx="48" cy="32" r="2.5" fill="rgba(255,255,255,0.3)" />
          <circle cx="58" cy="32" r="2.5" fill="rgba(255,255,255,0.3)" />
          <rect x="36" y="54" width="112" height="50" rx="5" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.14)" />
          <rect x="160" y="54" width="124" height="22" rx="4" fill="rgba(255,255,255,0.06)" />
          <rect x="160" y="82" width="90" height="22" rx="4" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.1)" />
        </svg>
      )}
    </div>
  );
}
