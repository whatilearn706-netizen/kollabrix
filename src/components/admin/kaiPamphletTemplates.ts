export type PamphletTheme = 'new_year_gold' | 'new_year_ivory' | 'classic_titanium';
export type PamphletLayout = '4x2' | '2x2' | '5x4';

export interface PrintableQrCard {
  code: string;
  shop_name: string;
  pass_days: number;
  pass_tier?: 'go' | 'pro';
  qrDataUrl: string;
  claimUrl: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDisplaySite(origin: string): string {
  const clean = origin.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
  return `${clean || 'kollabrix.in'}/kai-ai`;
}

/**
 * Generates an A4 print-ready HTML sheet of professional New Year 2027 / Classic Tellver QR pamphlets
 * with zero raw voucher codes printed below the QR.
 */
export function buildPrintablePamphletHtml(params: {
  cards: PrintableQrCard[];
  theme: PamphletTheme;
  layout: PamphletLayout;
  origin: string;
}): string {
  const { cards, theme, layout, origin } = params;
  const siteLabel = escapeHtml(formatDisplaySite(origin));
  const isNewYearGold = theme === 'new_year_gold';
  const isNewYearIvory = theme === 'new_year_ivory';
  const isNewYear = isNewYearGold || isNewYearIvory;

  const cols = layout === '2x2' ? 2 : layout === '4x2' ? 2 : 4;
  const isCompact = layout === '5x4';
  const isLarge = layout === '2x2';

  const cardBg = isNewYearGold
    ? 'radial-gradient(circle at 50% 42%, #1b2238 0%, #090c15 72%)'
    : isNewYearIvory
      ? 'linear-gradient(160deg, #fffef9 0%, #fbf5e6 100%)'
      : 'linear-gradient(165deg, #121318 0%, #07080a 100%)';

  const textMain = isNewYearIvory ? '#0f172a' : '#f8fafc';
  const textMuted = isNewYearIvory ? '#475569' : '#cbd5e1';
  const accentGold = isNewYearIvory ? '#b45309' : '#facc15';
  const accentSoft = isNewYearGold
    ? 'rgba(250, 204, 21, 0.14)'
    : isNewYearIvory
      ? 'rgba(180, 83, 9, 0.1)'
      : 'rgba(228, 228, 231, 0.12)';
  const accentBorder = isNewYearGold
    ? 'rgba(250, 204, 21, 0.48)'
    : isNewYearIvory
      ? 'rgba(180, 83, 9, 0.42)'
      : 'rgba(228, 228, 231, 0.3)';
  const pillBg = isNewYear
    ? 'linear-gradient(135deg, #facc15 0%, #d97706 100%)'
    : 'linear-gradient(135deg, #e4e4e7 0%, #a1a1aa 100%)';
  const pillColor = '#09090b';

  const sparkleSvg = isNewYear
    ? `<svg class="sparkle-tr" viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
         <path d="M32 6 L35 26 L55 29 L35 32 L32 52 L29 32 L9 29 L29 26 Z" fill="${accentGold}" fill-opacity="0.22"/>
         <circle cx="50" cy="14" r="2.2" fill="${accentGold}" fill-opacity="0.45"/>
         <circle cx="14" cy="48" r="1.6" fill="${accentGold}" fill-opacity="0.35"/>
       </svg>`
    : '';

  const wingPrimary = isNewYearIvory ? '#09090B' : '#FFFFFF';
  const wingSecondary = isNewYearIvory ? '#475569' : '#94A3B8';
  const prismWingPath =
    'M -65.970 2.000 A 66 66 0 1 1 65.894 -3.736 A 13 13 0 0 1 52.915 10.000 L 21.5 10.000 A 10.5 10.5 0 0 1 11.0 -0.5 L 11.0 -4.5 A 10.5 10.5 0 0 1 21.5 -15.0 L 37.081 -15.0 A 40 40 0 0 0 -39.950 2.000 Z';

  const cardsHtml = cards
    .map((c, idx) => {
      const safeShop = escapeHtml(c.shop_name);
      const isProGift = c.pass_tier === 'pro';
      const prismSvg = `<svg width="${isLarge ? 20 : isCompact ? 13 : 16}" height="${isLarge ? 20 : isCompact ? 13 : 16}" viewBox="26 26 148 148" fill="none" aria-hidden="true" style="display:inline-block;flex-shrink:0;">
        <defs>
          <clipPath id="tvClip${idx}"><rect x="0" y="-80" width="85" height="160"/></clipPath>
          <mask id="tvM0_${idx}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
            <rect x="0" y="0" width="200" height="200" fill="white"/>
            <g transform="translate(100 100) rotate(135)"><g clip-path="url(#tvClip${idx})"><path d="${prismWingPath}" fill="black" stroke="black" stroke-width="12" stroke-linejoin="round"/></g></g>
          </mask>
          <mask id="tvM1_${idx}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
            <rect x="0" y="0" width="200" height="200" fill="white"/>
            <g transform="translate(100 100) rotate(-45)"><g clip-path="url(#tvClip${idx})"><path d="${prismWingPath}" fill="black" stroke="black" stroke-width="12" stroke-linejoin="round"/></g></g>
          </mask>
        </defs>
        <g mask="url(#tvM0_${idx})"><path d="${prismWingPath}" transform="translate(100 100) rotate(-45)" fill="${wingPrimary}"/></g>
        <g mask="url(#tvM1_${idx})"><path d="${prismWingPath}" transform="translate(100 100) rotate(135)" fill="${wingSecondary}"/></g>
      </svg>`;
      return `
      <div class="pamphlet">
        <div class="inner-frame">
          ${sparkleSvg}
          <div class="header-row">
            <div class="brand-lockup">
              ${prismSvg}
              <span class="brand-mark">Tellver</span>
              <span class="ny-tag">${
                isProGift
                  ? 'T1 PRO · ₹1,099'
                  : isNewYear
                    ? 'NEW YEAR 2027'
                    : 'T1 GO · STUDY AI'
              }</span>
            </div>
            <span class="gift-pill">${c.pass_days} DAYS ${isProGift ? 'PRO' : 'FREE'}</span>
          </div>

          <div class="hero-copy">
            ${
              isProGift
                ? `<div class="headline">${isCompact ? '₹1,099 T1 Pro Gift ✨' : 'T1 Pro AI Plan Unlocked (Worth ₹1,099)'}</div>`
                : isNewYear
                  ? `<div class="headline">${isCompact ? '2027 Study Gift ✨' : 'A Smart New Year 2027 Gift for Your Family'}</div>`
                  : `<div class="headline">${isCompact ? 'Free Study AI Gift' : 'Your Personal Study & Daily AI Helper'}</div>`
            }
            ${
              !isCompact
                ? `<div class="subline">${
                    isProGift
                      ? 'Pro reasoning, live web search, photo solving &amp; Hindi/English AI'
                      : 'Homework, exam prep, photo solving &amp; Hindi/English help'
                  }</div>`
                : ''
            }
          </div>

          <div class="qr-stage">
            <div class="qr-card">
              <img src="${c.qrDataUrl}" alt="Scan with Camera" />
            </div>
            <div class="scan-label">SCAN WITH PHONE CAMERA</div>
          </div>

          ${
            !isCompact
              ? isProGift
                ? `<ul class="benefits">
                     <li>Pro AI reasoning for study, coding, business &amp; homework photos</li>
                     <li>Live web search + custom AI visuals in Hindi, Hinglish &amp; English</li>
                     <li>1-Time ₹1,099 Value Shop Gift · ₹0 Cost, Zero Auto-Charge</li>
                   </ul>`
                : `<ul class="benefits">
                     <li>Click photo of any Math/Science question → step-by-step solve</li>
                     <li>Easy answers in English, Hindi &amp; Hinglish</li>
                     <li>1-Time Special Gift · 100% Free, No Card Needed</li>
                   </ul>`
              : `<div class="mini-pts">${isProGift ? '✓ T1 Pro AI · ✓ Live Search &amp; Visuals' : '✓ Photo Homework Solve · ✓ Hindi &amp; English'}</div>`
          }

          <div class="footer-strip">
            <span class="shop-from">Gift from <strong>${safeShop}</strong></span>
            <span class="site-url">${siteLabel}</span>
          </div>
        </div>
      </div>`;
    })
    .join('');

  const qrSize = isLarge ? '148px' : isCompact ? '84px' : '106px';
  const cardPad = isLarge ? '16px' : isCompact ? '7px' : '11px';

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Tellver ${isNewYear ? 'New Year 2027 ' : ''}QR Pamphlets (${cards.length})</title>
  <style>
    @page { size: A4; margin: 7mm; }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
    }
    body { margin: 0; background: #f4f4f5; color: #09090b; }
    .toolbar {
      position: sticky; top: 0; z-index: 20;
      padding: 12px 18px; background: #09090b; color: #fff;
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      border-bottom: 1px solid rgba(255,255,255,0.12);
    }
    .toolbar small { color: #a1a1aa; display: block; margin-top: 2px; }
    .toolbar button {
      background: linear-gradient(135deg, #facc15 0%, #eab308 100%);
      color: #09090b; border: none; border-radius: 999px;
      padding: 9px 18px; font-weight: 800; font-size: 13px; cursor: pointer;
    }
    .sheet {
      max-width: 210mm; margin: 12px auto; background: #fff; padding: 6px;
      display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: 6px;
    }
    .pamphlet {
      border: 1.25px dashed #a1a1aa;
      padding: 3px;
      border-radius: 14px;
      background: #fff;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .inner-frame {
      position: relative;
      overflow: hidden;
      height: 100%;
      border-radius: 11px;
      padding: ${cardPad};
      background: ${cardBg};
      color: ${textMain};
      border: 1.5px solid ${accentBorder};
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: ${isLarge ? '10px' : isCompact ? '4px' : '7px'};
    }
    .sparkle-tr { position: absolute; top: 6px; right: 6px; pointer-events: none; }
    .header-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; position: relative; z-index: 1; }
    .brand-lockup { display: flex; align-items: center; gap: 6px; }
    .brand-mark { font-weight: 800; font-size: ${isLarge ? '18px' : isCompact ? '12px' : '15px'}; letter-spacing: -0.03em; }
    .ny-tag {
      font-size: ${isCompact ? '7.5px' : '8.5px'};
      font-weight: 700; letter-spacing: 0.08em;
      padding: 2px 6px; border-radius: 999px;
      background: ${accentSoft};
      color: ${accentGold};
      border: 1px solid ${accentBorder};
    }
    .gift-pill {
      background: ${pillBg};
      color: ${pillColor};
      font-size: ${isCompact ? '8px' : '9.5px'};
      font-weight: 800; letter-spacing: 0.03em;
      padding: ${isCompact ? '2px 6px' : '3px 9px'};
      border-radius: 999px;
      white-space: nowrap;
    }
    .hero-copy { text-align: center; position: relative; z-index: 1; }
    .headline {
      font-weight: 800;
      font-size: ${isLarge ? '16px' : isCompact ? '10.5px' : '12.5px'};
      line-height: 1.25;
      letter-spacing: -0.015em;
    }
    .subline {
      font-size: ${isLarge ? '11px' : '9.2px'};
      color: ${textMuted};
      margin-top: 2px;
      line-height: 1.3;
    }
    .qr-stage { text-align: center; position: relative; z-index: 1; }
    .qr-card {
      display: inline-block;
      background: #ffffff;
      padding: ${isLarge ? '8px' : isCompact ? '4px' : '6px'};
      border-radius: ${isCompact ? '8px' : '12px'};
      border: 2px solid ${accentBorder};
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22);
    }
    .qr-card img { width: ${qrSize}; height: ${qrSize}; display: block; }
    .scan-label {
      margin-top: 4px;
      font-size: ${isCompact ? '7.5px' : '8.8px'};
      font-weight: 800;
      letter-spacing: 0.09em;
      color: ${accentGold};
    }
    .benefits {
      list-style: none; padding: 0; margin: 0;
      display: flex; flex-direction: column; gap: ${isLarge ? '4px' : '2.5px'};
      font-size: ${isLarge ? '11px' : '9px'};
      line-height: 1.3;
      color: ${textMuted};
    }
    .benefits li::before { content: "✦ "; color: ${accentGold}; font-weight: 800; }
    .mini-pts { font-size: 7.5px; color: ${textMuted}; text-align: center; line-height: 1.25; }
    .footer-strip {
      display: flex; justify-content: space-between; align-items: center; gap: 6px;
      padding-top: ${isCompact ? '3px' : '5px'};
      border-top: 1px solid ${accentBorder};
      font-size: ${isLarge ? '10.5px' : isCompact ? '7.5px' : '8.8px'};
    }
    .shop-from { color: ${textMain}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .site-url { font-weight: 700; color: ${accentGold}; white-space: nowrap; }
    @media print {
      body { background: #fff; }
      .toolbar { display: none; }
      .sheet { max-width: none; margin: 0; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>${cards.length} Tellver ${isNewYear ? 'New Year 2027 Gift' : 'Titanium'} Pamphlets</strong>
      <small>Turn ON "Background graphics" in Print dialog for rich dark/gold colors · Cut along dashed outer borders</small>
    </div>
    <button onclick="window.print()">Print / Save Print-Ready PDF</button>
  </div>
  <div class="sheet">${cardsHtml}</div>
</body>
</html>`;
}
