import {
  buildDialoguePrismSvg,
  buildFestiveSparkleSvg,
  escapeHtml,
  formatDisplaySite,
  getThemeTokens,
  PRINT_FONT_HEAD,
  PRINT_FONT_STACK,
  type PamphletLayout,
  type PamphletTheme,
  type PrintableQrCard,
} from '@/components/admin/kaiBrandPrintHelper';

export type { PamphletLayout, PamphletTheme, PrintableQrCard };

/**
 * Generates an A4 print-ready HTML sheet of bilingual (English + Hindi) New Year 2027
 * Tellver QR pamphlets with unique 1-time QRs and zero raw voucher codes printed below.
 */
export function buildPrintablePamphletHtml(params: {
  cards: PrintableQrCard[];
  theme: PamphletTheme;
  layout: PamphletLayout;
  origin: string;
}): string {
  const { cards, theme, layout, origin } = params;
  const siteLabel = escapeHtml(formatDisplaySite(origin));
  const t = getThemeTokens(theme);

  const cols = layout === '2x2' ? 2 : layout === '4x2' ? 2 : 4;
  const isCompact = layout === '5x4';
  const isLarge = layout === '2x2';
  const qrSize = isLarge ? '140px' : isCompact ? '80px' : '102px';
  const cardPad = isLarge ? '14px' : isCompact ? '6px' : '10px';
  const sparkleSvg = t.isNewYear ? buildFestiveSparkleSvg(t.accentGold, 44) : '';

  const cardsHtml = cards
    .map((c, idx) => {
      const safeShop = escapeHtml(c.shop_name);
      const isProGift = c.pass_tier === 'pro';
      const prismSvg = buildDialoguePrismSvg(`pm_${idx}`, isLarge ? 20 : isCompact ? 13 : 16, t.isIvory);
      const spendRule = isProGift
        ? '₹2,500+ Shopping Gift · Worth ₹1,099 FREE'
        : '₹500+ Shopping Gift · Worth ₹229 FREE';

      return `
      <div class="pamphlet">
        <div class="inner-frame">
          ${sparkleSvg}
          <div class="header-row">
            <div class="brand-lockup">
              ${prismSvg}
              <span class="brand-mark">Tellver</span>
              <span class="ny-tag">${isProGift ? 'T1 PRO · ₹1,099' : t.isNewYear ? 'NEW YEAR 2027' : 'T1 GO · ₹229'}</span>
            </div>
            <span class="gift-pill">${c.pass_days}D ${isProGift ? 'PRO FREE' : 'FREE'}</span>
          </div>

          <div class="hero-copy">
            <div class="headline">
              ${
                isProGift
                  ? isCompact
                    ? '₹1,099 T1 Pro मुफ़्त ✨'
                    : 'Happy New Year 2027 · T1 Pro (₹1,099) FREE'
                  : isCompact
                    ? '2027 पढ़ाई उपहार (₹229)'
                    : 'नव वर्ष 2027 उपहार · T1 Go (Worth ₹229) FREE'
              }
            </div>
            ${!isCompact ? `<div class="subline">${spendRule}</div>` : ''}
          </div>

          <div class="qr-stage">
            <div class="qr-card"><img src="${c.qrDataUrl}" alt="Scan with Camera" /></div>
            <div class="scan-label">1-TIME SCAN · छात्र के फ़ोन से स्कैन करें</div>
          </div>

          ${
            !isCompact
              ? isProGift
                ? `<ul class="benefits">
                     <li>Pro AI Reasoning + Live Search (पढ़ाई व बिज़नेस के लिए Pro AI)</li>
                     <li>Photo Solve + 6 AI Visuals in Hindi, Hinglish &amp; English</li>
                     <li>₹2,500+ खरीदारी पर ₹1,099 प्लान मुफ़्त · Zero Auto-Charge</li>
                   </ul>`
                : `<ul class="benefits">
                     <li>फोटो खींचें और गणित/विज्ञान का हल पाएं (Photo Homework Solve)</li>
                     <li>सरल हिंदी, हिंग्लिश व इंग्लिश जवाब + 2 AI Visuals</li>
                     <li>₹500+ खरीदारी पर ₹229 प्लान 15 दिन मुफ़्त · No Card Needed</li>
                   </ul>`
              : `<div class="mini-pts">${isProGift ? '₹2,500+ पर ₹1,099 Pro FREE' : '₹500+ पर ₹229 Go FREE'}</div>`
          }

          <div class="footer-strip">
            <span class="shop-from">Gift: <strong>${safeShop}</strong></span>
            <span class="site-url">${siteLabel}</span>
          </div>
        </div>
      </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>Tellver Bilingual New Year 2027 QR Pamphlets (${cards.length})</title>
  ${PRINT_FONT_HEAD}
  <style>
    @page { size: A4 ${isCompact ? 'landscape' : 'portrait'}; margin: 7mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ${PRINT_FONT_STACK}; background: #e4e4e7; color: ${t.textMain}; }
    .toolbar {
      position: sticky; top: 0; z-index: 50; background: #09090b; color: #fafafa;
      padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #27272a; font-size: 13px;
    }
    .toolbar small { color: #a1a1aa; display: block; margin-top: 2px; }
    .toolbar button {
      background: linear-gradient(135deg, #facc15 0%, #eab308 100%); color: #09090b;
      border: none; border-radius: 999px; padding: 9px 18px; font-weight: 800; font-size: 13px; cursor: pointer;
    }
    .sheet {
      max-width: ${isCompact ? '297mm' : '210mm'}; margin: 12px auto; background: #fff; padding: 6px;
      display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: 6px;
    }
    .pamphlet { border: 1.25px dashed #a1a1aa; padding: 3px; border-radius: 14px; background: #fff; page-break-inside: avoid; break-inside: avoid; }
    .inner-frame {
      position: relative; overflow: hidden; height: 100%; border-radius: 11px; padding: ${cardPad};
      background: ${t.cardBg}; color: ${t.textMain}; border: 1.5px solid ${t.accentBorder};
      display: flex; flex-direction: column; justify-content: space-between; gap: ${isLarge ? '9px' : isCompact ? '3.5px' : '6px'};
    }
    .sparkle-tr { position: absolute; top: 6px; right: 6px; pointer-events: none; }
    .header-row { display: flex; align-items: center; justify-content: space-between; gap: 5px; position: relative; z-index: 1; }
    .brand-lockup { display: flex; align-items: center; gap: 5px; }
    .brand-mark { font-weight: 800; font-size: ${isLarge ? '17px' : isCompact ? '11.5px' : '14px'}; letter-spacing: -0.03em; }
    .ny-tag { font-size: ${isCompact ? '7px' : '8px'}; font-weight: 700; padding: 2px 6px; border-radius: 999px; background: ${t.accentSoft}; color: ${t.accentGold}; border: 1px solid ${t.accentBorder}; }
    .gift-pill { background: ${t.pillBg}; color: ${t.pillColor}; font-size: ${isCompact ? '7.5px' : '9px'}; font-weight: 800; padding: ${isCompact ? '2px 5px' : '3px 8px'}; border-radius: 999px; white-space: nowrap; }
    .hero-copy { text-align: center; position: relative; z-index: 1; }
    .headline { font-weight: 800; font-size: ${isLarge ? '14.5px' : isCompact ? '9.5px' : '11.5px'}; line-height: 1.25; }
    .subline { font-size: ${isLarge ? '10.5px' : '8.8px'}; color: ${t.accentGold}; font-weight: 700; margin-top: 2px; }
    .qr-stage { text-align: center; position: relative; z-index: 1; }
    .qr-card { display: inline-block; background: #fff; padding: ${isLarge ? '7px' : isCompact ? '3.5px' : '5px'}; border-radius: ${isCompact ? '7px' : '11px'}; border: 2px solid ${t.accentBorder}; }
    .qr-card img { width: ${qrSize}; height: ${qrSize}; display: block; }
    .scan-label { margin-top: 3px; font-size: ${isCompact ? '6.8px' : '8px'}; font-weight: 800; letter-spacing: 0.04em; color: ${t.accentGold}; }
    .benefits { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: ${isLarge ? '3.5px' : '2px'}; font-size: ${isLarge ? '10.2px' : '8.5px'}; line-height: 1.28; color: ${t.textMuted}; }
    .benefits li::before { content: "✦ "; color: ${t.accentGold}; font-weight: 800; }
    .mini-pts { font-size: 7px; color: ${t.accentGold}; font-weight: 700; text-align: center; }
    .footer-strip { display: flex; justify-content: space-between; align-items: center; gap: 6px; padding-top: 4px; border-top: 1px solid ${t.accentBorder}; font-size: ${isLarge ? '10px' : isCompact ? '7px' : '8.3px'}; }
    .shop-from { color: ${t.textMain}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .site-url { font-weight: 700; color: ${t.accentGold}; white-space: nowrap; }
    @media print { body { background: #fff; } .toolbar { display: none; } .sheet { max-width: none; margin: 0; padding: 0; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>${cards.length} Bilingual New Year 2027 QR Pamphlets (English + Hindi)</strong>
      <small>Turn ON "Background graphics" in Print dialog · Cut along dashed borders</small>
    </div>
    <button onclick="window.print()">Print / Save Print-Ready PDF</button>
  </div>
  <div class="sheet">${cardsHtml}</div>
</body>
</html>`;
}
