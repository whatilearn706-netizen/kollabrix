export type PamphletTheme = 'new_year_gold' | 'new_year_ivory' | 'classic_titanium';
export type PamphletLayout = '4x2' | '2x2' | '5x4';
export type FlyerLayout = '1x2' | '2x2';

export interface PrintableQrCard {
  code: string;
  shop_name: string;
  pass_days: number;
  pass_tier?: 'go' | 'pro';
  qrDataUrl: string;
  claimUrl: string;
}

export const PRINT_FONT_HEAD = `
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet" />
`;

export const PRINT_FONT_STACK = `'Plus Jakarta Sans', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`;

const PRISM_WING_PATH =
  'M -65.970 2.000 A 66 66 0 1 1 65.894 -3.736 A 13 13 0 0 1 52.915 10.000 L 21.5 10.000 A 10.5 10.5 0 0 1 11.0 -0.5 L 11.0 -4.5 A 10.5 10.5 0 0 1 21.5 -15.0 L 37.081 -15.0 A 40 40 0 0 0 -39.950 2.000 Z';

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatDisplaySite(origin: string): string {
  const clean = origin.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
  return `${clean || 'kollabrix.in'}/kai-ai`;
}

export function buildDialoguePrismSvg(uid: string | number, size: number, isLight: boolean): string {
  const wingPrimary = isLight ? '#09090B' : '#FFFFFF';
  const wingSecondary = isLight ? '#475569' : '#94A3B8';
  return `<svg width="${size}" height="${size}" viewBox="26 26 148 148" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;">
    <defs>
      <clipPath id="tvClip_${uid}"><rect x="0" y="-80" width="85" height="160"/></clipPath>
      <mask id="tvM0_${uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
        <rect x="0" y="0" width="200" height="200" fill="white"/>
        <g transform="translate(100 100) rotate(135)"><g clip-path="url(#tvClip_${uid})"><path d="${PRISM_WING_PATH}" fill="black" stroke="black" stroke-width="12" stroke-linejoin="round"/></g></g>
      </mask>
      <mask id="tvM1_${uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
        <rect x="0" y="0" width="200" height="200" fill="white"/>
        <g transform="translate(100 100) rotate(-45)"><g clip-path="url(#tvClip_${uid})"><path d="${PRISM_WING_PATH}" fill="black" stroke="black" stroke-width="12" stroke-linejoin="round"/></g></g>
      </mask>
    </defs>
    <g mask="url(#tvM0_${uid})"><path d="${PRISM_WING_PATH}" transform="translate(100 100) rotate(-45)" fill="${wingPrimary}"/></g>
    <g mask="url(#tvM1_${uid})"><path d="${PRISM_WING_PATH}" transform="translate(100 100) rotate(135)" fill="${wingSecondary}"/></g>
  </svg>`;
}

export function buildFestiveSparkleSvg(accentGold: string, size = 44): string {
  return `<svg class="sparkle-tr" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
    <path d="M32 6 L35 26 L55 29 L35 32 L32 52 L29 32 L9 29 L29 26 Z" fill="${accentGold}" fill-opacity="0.22"/>
    <circle cx="50" cy="14" r="2.2" fill="${accentGold}" fill-opacity="0.45"/>
    <circle cx="14" cy="48" r="1.6" fill="${accentGold}" fill-opacity="0.35"/>
  </svg>`;
}

export function getThemeTokens(theme: PamphletTheme) {
  const isGold = theme === 'new_year_gold';
  const isIvory = theme === 'new_year_ivory';
  const isNewYear = isGold || isIvory;

  return {
    isGold,
    isIvory,
    isNewYear,
    cardBg: isGold
      ? 'radial-gradient(circle at 50% 35%, #1c2440 0%, #090c15 76%)'
      : isIvory
        ? 'linear-gradient(160deg, #fffef8 0%, #fdf3dc 100%)'
        : 'linear-gradient(165deg, #13151b 0%, #07080b 100%)',
    textMain: isIvory ? '#0f172a' : '#f8fafc',
    textMuted: isIvory ? '#334155' : '#cbd5e1',
    accentGold: isIvory ? '#b45309' : '#facc15',
    accentSoft: isGold ? 'rgba(250, 204, 21, 0.14)' : isIvory ? 'rgba(180, 83, 9, 0.11)' : 'rgba(228, 228, 231, 0.12)',
    accentBorder: isGold ? 'rgba(250, 204, 21, 0.48)' : isIvory ? 'rgba(180, 83, 9, 0.42)' : 'rgba(228, 228, 231, 0.3)',
    pillBg: isNewYear
      ? 'linear-gradient(135deg, #facc15 0%, #d97706 100%)'
      : 'linear-gradient(135deg, #e4e4e7 0%, #a1a1aa 100%)',
    pillColor: '#09090b',
    surfaceCard: isIvory ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.05)',
  };
}
