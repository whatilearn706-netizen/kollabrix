import {
  buildDialoguePrismSvg,
  buildFestiveSparkleSvg,
  escapeHtml,
  formatDisplaySite,
  getThemeTokens,
  PRINT_FONT_HEAD,
  PRINT_FONT_STACK,
  type FlyerLayout,
  type PamphletTheme,
  type PrintableQrCard,
} from '@/components/admin/kaiBrandPrintHelper';

function buildSharedOfferBoxesHtml(isCompact: boolean, isIvory: boolean) {
  const proBorder = isIvory ? '#b45309' : '#facc15';
  const proBg = isIvory ? 'rgba(250, 204, 21, 0.16)' : 'rgba(250, 204, 21, 0.12)';
  const goBg = isIvory ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.06)';
  return `
  <div class="offer-grid ${isCompact ? 'compact' : ''}">
    <div class="offer-box" style="background:${goBg};">
      <div class="offer-top">
        <span class="spend-tag">BILL ₹500+</span>
        <span class="tier-worth">WORTH ₹229 · FREE</span>
      </div>
      <div class="offer-title">Tellver T1 Go (15 Days)</div>
      <div class="offer-hi">₹500+ की खरीदारी पर ₹229 वाला प्लान 15 दिन मुफ़्त</div>
      <ul class="offer-pts">
        <li>55 Qs/Day · Photo Homework Solve (फोटो से सवाल हल)</li>
        <li>Hindi, Hinglish &amp; English · 2 AI Visuals</li>
      </ul>
    </div>
    <div class="offer-box vip" style="background:${proBg};border-color:${proBorder};">
      <div class="offer-top">
        <span class="spend-tag vip-tag">BILL ₹2,500+</span>
        <span class="tier-worth vip-worth">WORTH ₹1,099 · FREE</span>
      </div>
      <div class="offer-title">Tellver T1 Pro (30 Days)</div>
      <div class="offer-hi">₹2,500+ की खरीदारी पर ₹1,099 वाला Pro प्लान मुफ़्त</div>
      <ul class="offer-pts">
        <li>Pro Brain Reasoning · Live Web Search (लाइव सर्च)</li>
        <li>20 Uploads/Day + 6 Pro AI Visuals (बोर्ड व बिज़नेस AI)</li>
      </ul>
    </div>
  </div>`;
}

/**
 * Generates an A4 Hanging / Counter Display Poster (English + Hindi)
 * highlighting ₹229 Free on ₹500+ and ₹1,099 Free on ₹2,500+ for New Year 2027.
 */
export function buildShopCounterPosterHtml(params: {
  shopName: string;
  theme: PamphletTheme;
  origin: string;
}): string {
  const safeShop = escapeHtml(params.shopName.trim() || 'KanhaiyaLal RadhaKishan Store');
  const siteLabel = escapeHtml(formatDisplaySite(params.origin));
  const t = getThemeTokens(params.theme);
  const prism = buildDialoguePrismSvg('poster_hdr', 38, t.isIvory);
  const sparkle = buildFestiveSparkleSvg(t.accentGold, 72);

  return `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>Counter Poster - ${safeShop}</title>
  ${PRINT_FONT_HEAD}
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ${PRINT_FONT_STACK}; background: #e5e7eb; color: ${t.textMain}; }
    .toolbar {
      position: sticky; top: 0; z-index: 20; background: #09090b; color: #fff;
      padding: 10px 18px; display: flex; justify-content: space-between; align-items: center;
      border-bottom: 1px solid #27272a; font-size: 13px;
    }
    .toolbar button { background: #facc15; color: #09090b; border: 0; border-radius: 999px; padding: 8px 16px; font-weight: 800; cursor: pointer; }
    .page {
      width: 194mm; min-height: 279mm; margin: 12px auto; padding: 14mm 12mm;
      background: ${t.cardBg}; border-radius: 18px; border: 3px solid ${t.accentBorder};
      position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; gap: 14px;
    }
    .sparkle-tr { position: absolute; top: 14px; right: 16px; }
    .hdr { display: flex; align-items: center; justify-content: space-between; border-bottom: 1.5px solid ${t.accentBorder}; padding-bottom: 12px; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand-name { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; }
    .ny-pill { background: ${t.pillBg}; color: ${t.pillColor}; font-weight: 800; font-size: 13px; padding: 6px 14px; border-radius: 999px; }
    .hero { text-align: center; }
    .shop-banner {
      display: inline-block; padding: 6px 18px; border-radius: 999px; border: 1.5px solid ${t.accentBorder};
      background: ${t.accentSoft}; color: ${t.accentGold}; font-size: 16px; font-weight: 800; margin-bottom: 8px;
    }
    h1 { margin: 4px 0; font-size: 32px; line-height: 1.15; font-weight: 800; letter-spacing: -0.02em; }
    .hero-hi { font-size: 20px; font-weight: 700; color: ${t.accentGold}; margin-top: 4px; }
    .hero-sub { font-size: 14px; color: ${t.textMuted}; margin-top: 6px; }
    .offer-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .offer-box { border: 2px solid ${t.accentBorder}; border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 6px; }
    .offer-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; }
    .spend-tag { background: #18181b; color: #f8fafc; font-size: 12px; font-weight: 800; padding: 4px 10px; border-radius: 999px; border: 1px solid ${t.accentBorder}; }
    .vip-tag { background: #facc15; color: #09090b; border-color: #eab308; }
    .tier-worth { font-size: 12px; font-weight: 800; color: ${t.accentGold}; }
    .offer-title { font-size: 20px; font-weight: 800; margin-top: 2px; }
    .offer-hi { font-size: 13.5px; font-weight: 700; color: ${t.textMuted}; line-height: 1.35; }
    .offer-pts { margin: 4px 0 0; padding-left: 16px; font-size: 12.5px; line-height: 1.45; color: ${t.textMuted}; }
    .benefits-panel {
      border: 1.5px solid ${t.accentBorder}; border-radius: 14px; padding: 12px 16px; background: ${t.surfaceCard};
    }
    .benefits-title { font-size: 14px; font-weight: 800; color: ${t.accentGold}; margin-bottom: 6px; }
    .ben-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; font-size: 13px; color: ${t.textMain}; }
    .counter-cta {
      border: 2px dashed ${t.accentGold}; border-radius: 14px; padding: 14px 16px; text-align: center; background: ${t.accentSoft};
    }
    .cta-en { font-size: 17px; font-weight: 800; }
    .cta-hi { font-size: 15px; font-weight: 700; color: ${t.accentGold}; margin-top: 3px; }
    .rule-note { font-size: 12px; color: ${t.textMuted}; margin-top: 5px; }
    .ftr { display: flex; justify-content: space-between; align-items: center; border-top: 1.5px solid ${t.accentBorder}; padding-top: 10px; font-size: 13px; }
    @media print { body { background: #fff; } .toolbar { display: none; } .page { margin: 0; border-radius: 0; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>Counter Hanging Poster (A4 English + Hindi)</strong> · Turn ON "Background graphics" before printing</span>
    <button onclick="window.print()">Print / Save Poster PDF</button>
  </div>
  <div class="page">
    ${sparkle}
    <div class="hdr">
      <div class="brand">${prism}<span class="brand-name">Tellver</span></div>
      <span class="ny-pill">HAPPY NEW YEAR 2027 · नव वर्ष 2027</span>
    </div>
    <div class="hero">
      <div class="shop-banner">${safeShop}</div>
      <h1>Free Student &amp; Family AI Study Gift</h1>
      <div class="hero-hi">नव वर्ष 2027 पर बच्चों की पढ़ाई व परिवार के लिए मुफ़्त AI उपहार!</div>
      <div class="hero-sub">Shop at ${safeShop} and unlock Tellver T1 Go or T1 Pro free — zero card, zero auto-charge.</div>
    </div>
    ${buildSharedOfferBoxesHtml(false, t.isIvory)}
    <div class="benefits-panel">
      <div class="benefits-title">What Your Child &amp; Family Get · बच्चों और परिवार को क्या फ़ायदा मिलेगा:</div>
      <div class="ben-grid">
        <div>✦ <strong>Photo Math/Science Solve:</strong> किताब के सवाल की फोटो खींचें और तुरंत आसान हल पाएं</div>
        <div>✦ <strong>Hindi, Hinglish &amp; English:</strong> अपनी सरल भाषा में पढ़ाई, नोट्स और होमवर्क मदद</div>
        <div>✦ <strong>Board Exam &amp; Career Prep:</strong> कक्षा 1–12, कॉलेज, बिज़नेस और रोज़मर्रा के कामों में सहायक</div>
        <div>✦ <strong>No Auto-Billing:</strong> 100% मुफ़्त दुकान उपहार · कोई बैंक कार्ड या ऑटो-पैसे नहीं कटेंगे</div>
      </div>
    </div>
    <div class="counter-cta">
      <div class="cta-en">ASK AT BILLING COUNTER FOR YOUR 1-TIME FREE QR CARD</div>
      <div class="cta-hi">बिल बनवाने के बाद काउंटर से अपना फ़्री QR कार्ड ज़रूर प्राप्त करें</div>
      <div class="rule-note">⚠ 1 QR works ONCE only — Scan directly from the student's phone camera (एक QR सिर्फ़ 1 बार · सीधे बच्चे के फ़ोन से स्कैन करें)</div>
    </div>
    <div class="ftr">
      <span>Official New Year Gift Partner: <strong>${safeShop}</strong></span>
      <span style="font-weight:800;color:${t.accentGold};">${siteLabel}</span>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Generates Take-Home Bilingual Blank-Box Offset Flyers (English + Hindi)
 * with a clean pure-white 3.6cm QR Sticker Paste Box so shopkeepers can paste Go/Pro stickers.
 */
export function buildBilingualBlankFlyerHtml(params: {
  shopName: string;
  theme: PamphletTheme;
  layout: FlyerLayout;
  origin: string;
}): string {
  const safeShop = escapeHtml(params.shopName.trim() || 'KanhaiyaLal RadhaKishan Store');
  const siteLabel = escapeHtml(formatDisplaySite(params.origin));
  const t = getThemeTokens(params.theme);
  const isTwoUp = params.layout === '1x2';
  const count = isTwoUp ? 2 : 4;

  const cards = Array.from({ length: count })
    .map((_, i) => {
      const prism = buildDialoguePrismSvg(`fl_${i}`, isTwoUp ? 20 : 16, t.isIvory);
      return `
      <div class="flyer">
        <div class="flyer-inner">
          <div class="f-hdr">
            <div class="f-brand">${prism}<span>Tellver</span></div>
            <span class="f-ny">NEW YEAR 2027 · नव वर्ष उपहार</span>
          </div>
          <div class="f-shop">Gift from <strong>${safeShop}</strong></div>
          <div class="f-headline">
            <div>Smart AI Study Gift · बच्चों की पढ़ाई का स्मार्ट साथी</div>
          </div>
          <div class="f-body">
            <div class="f-offers">
              ${buildSharedOfferBoxesHtml(true, t.isIvory)}
              <div class="f-ben">
                <span>✦ फोटो से गणित/विज्ञान का हल (Photo Solve)</span>
                <span>✦ सरल हिंदी, इंग्लिश व हिंग्लिश जवाब</span>
                <span>✦ 100% Free Gift · Zero Auto-Charge</span>
              </div>
            </div>
            <div class="f-qr-col">
              <div class="qr-paste-box">
                <span>PASTE 1-TIME<br/>SHOP QR STICKER<br/>यहाँ स्टिकर लगाएँ</span>
              </div>
              <div class="scan-warn">एक QR सिर्फ़ 1 बार<br/>बच्चे के फ़ोन से स्कैन करें</div>
            </div>
          </div>
          <div class="f-ftr">
            <span>Scan ONCE on student phone camera</span>
            <strong style="color:${t.accentGold};">${siteLabel}</strong>
          </div>
        </div>
      </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>Bilingual Blank Flyers - ${safeShop}</title>
  ${PRINT_FONT_HEAD}
  <style>
    @page { size: A4 ${isTwoUp ? 'portrait' : 'landscape'}; margin: 6mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ${PRINT_FONT_STACK}; background: #e5e7eb; }
    .toolbar {
      position: sticky; top: 0; z-index: 20; background: #09090b; color: #fff;
      padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; font-size: 13px;
    }
    .toolbar button { background: #facc15; color: #09090b; border: 0; border-radius: 999px; padding: 8px 16px; font-weight: 800; cursor: pointer; }
    .sheet {
      max-width: ${isTwoUp ? '210mm' : '297mm'}; margin: 10px auto; background: #fff; padding: 5px;
      display: grid; grid-template-columns: ${isTwoUp ? '1fr' : '1fr 1fr'}; gap: 6px;
    }
    .flyer { border: 1.25px dashed #9ca3af; padding: 3px; border-radius: 12px; background: #fff; page-break-inside: avoid; }
    .flyer-inner {
      background: ${t.cardBg}; color: ${t.textMain}; border: 1.5px solid ${t.accentBorder}; border-radius: 10px;
      padding: ${isTwoUp ? '12px 14px' : '9px 11px'}; display: flex; flex-direction: column; gap: ${isTwoUp ? '8px' : '5px'};
    }
    .f-hdr { display: flex; justify-content: space-between; align-items: center; }
    .f-brand { display: flex; align-items: center; gap: 6px; font-weight: 800; font-size: ${isTwoUp ? '17px' : '14px'}; }
    .f-ny { background: ${t.pillBg}; color: ${t.pillColor}; font-size: ${isTwoUp ? '10px' : '8.5px'}; font-weight: 800; padding: 2px 9px; border-radius: 999px; }
    .f-shop { font-size: ${isTwoUp ? '12px' : '10px'}; color: ${t.accentGold}; text-align: center; }
    .f-headline { text-align: center; font-weight: 800; font-size: ${isTwoUp ? '15px' : '12px'}; }
    .f-body { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: center; }
    .offer-grid.compact { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .offer-box { border: 1.2px solid ${t.accentBorder}; border-radius: 9px; padding: ${isTwoUp ? '7px' : '5px'}; }
    .offer-top { display: flex; justify-content: space-between; align-items: center; gap: 4px; flex-wrap: wrap; }
    .spend-tag { background: #18181b; color: #fff; font-size: 8.5px; font-weight: 800; padding: 1.5px 6px; border-radius: 999px; }
    .vip-tag { background: #facc15; color: #09090b; }
    .tier-worth { font-size: 8.5px; font-weight: 800; color: ${t.accentGold}; }
    .offer-title { font-size: ${isTwoUp ? '12.5px' : '10.5px'}; font-weight: 800; margin-top: 2px; }
    .offer-hi { font-size: ${isTwoUp ? '9.5px' : '8px'}; color: ${t.textMuted}; margin-top: 1px; line-height: 1.25; }
    .offer-pts { margin: 3px 0 0; padding-left: 12px; font-size: ${isTwoUp ? '9px' : '7.5px'}; color: ${t.textMuted}; line-height: 1.25; }
    .f-ben { display: flex; flex-wrap: wrap; gap: 6px 10px; margin-top: 6px; font-size: ${isTwoUp ? '10px' : '8.5px'}; color: ${t.textMuted}; }
    .f-qr-col { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .qr-paste-box {
      width: ${isTwoUp ? '38mm' : '33mm'}; height: ${isTwoUp ? '38mm' : '33mm'};
      background: #ffffff; border: 2px dashed ${t.accentGold}; border-radius: 10px;
      display: flex; align-items: center; justify-content: center; text-align: center;
      color: #64748b; font-size: 9px; font-weight: 700; line-height: 1.3; padding: 6px;
    }
    .scan-warn { font-size: 8.5px; font-weight: 700; color: ${t.accentGold}; text-align: center; line-height: 1.25; }
    .f-ftr { display: flex; justify-content: space-between; border-top: 1px solid ${t.accentBorder}; padding-top: 4px; font-size: 9.5px; color: ${t.textMuted}; }
    @media print { body { background: #fff; } .toolbar { display: none; } .sheet { margin: 0; padding: 0; max-width: none; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${count} Bilingual Blank-Box Pamphlets / A4</strong> · Print cheap bulk sheets, paste 1-Time QR stickers in the white box</span>
    <button onclick="window.print()">Print / Save Flyers PDF</button>
  </div>
  <div class="sheet">${cards}</div>
</body>
</html>`;
}

/**
 * Generates a crisp 20-per-A4 Matte QR Sticker Sheet with Go (₹500+) vs Pro (₹2,500+) badges.
 */
export function buildQrStickerSheetHtml(params: { cards: PrintableQrCard[]; origin: string }): string {
  const siteLabel = escapeHtml(formatDisplaySite(params.origin));
  const stickers = params.cards
    .map((c, idx) => {
      const isPro = c.pass_tier === 'pro';
      const prism = buildDialoguePrismSvg(`stk_${idx}`, 12, true);
      return `
      <div class="stk">
        <div class="stk-top">
          <span class="stk-brand">${prism}<span>Tellver</span></span>
          <span class="stk-pill ${isPro ? 'pro' : ''}">${isPro ? 'PRO ₹1,099 · ₹2500+' : 'GO ₹229 · ₹500+'}</span>
        </div>
        <div class="stk-qr"><img src="${c.qrDataUrl}" alt="1-Time QR" /></div>
        <div class="stk-warn">1-Scan Only · छात्र के फ़ोन से</div>
        <div class="stk-shop">${escapeHtml(c.shop_name)}</div>
        <div class="stk-site">${siteLabel}</div>
      </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>QR Sticker Sheet (20/A4)</title>
  ${PRINT_FONT_HEAD}
  <style>
    @page { size: A4 portrait; margin: 6mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ${PRINT_FONT_STACK}; background: #f4f4f5; color: #09090b; }
    .toolbar { position: sticky; top: 0; z-index: 20; background: #09090b; color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
    .toolbar button { background: #facc15; color: #09090b; border: 0; border-radius: 999px; padding: 8px 16px; font-weight: 800; cursor: pointer; }
    .grid { max-width: 210mm; margin: 10px auto; background: #fff; padding: 5px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .stk { border: 1.25px dashed #94a3b8; border-radius: 8px; padding: 6px; text-align: center; background: #fff; page-break-inside: avoid; }
    .stk-top { display: flex; justify-content: space-between; align-items: center; gap: 3px; }
    .stk-brand { display: flex; align-items: center; gap: 3px; font-weight: 800; font-size: 10px; }
    .stk-pill { background: #e2e8f0; color: #09090b; font-size: 7.5px; font-weight: 800; padding: 2px 5px; border-radius: 999px; }
    .stk-pill.pro { background: #facc15; }
    .stk-qr { background: #fff; padding: 4px; margin: 2px auto; }
    .stk-qr img { width: 88px; height: 88px; display: block; margin: 0 auto; }
    .stk-warn { font-size: 7.5px; font-weight: 800; color: #b45309; }
    .stk-shop { font-size: 7px; font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .stk-site { font-size: 6.5px; color: #475569; }
    @media print { body { background: #fff; } .toolbar { display: none; } .grid { margin: 0; padding: 0; max-width: none; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${params.cards.length} Matte QR Stickers</strong> · Cut &amp; stick onto your blank bilingual pamphlets</span>
    <button onclick="window.print()">Print Sticker Sheet</button>
  </div>
  <div class="grid">${stickers}</div>
</body>
</html>`;
}
