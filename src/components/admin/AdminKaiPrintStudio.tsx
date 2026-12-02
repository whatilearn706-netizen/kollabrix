'use client';

import React, { useState } from 'react';
import { Download, FileText, Printer, QrCode, Sticker } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';
import {
  type FlyerLayout,
  type PamphletLayout,
  type PamphletTheme,
  type PrintableQrCard,
} from '@/components/admin/kaiBrandPrintHelper';
import {
  buildBilingualBlankFlyerHtml,
  buildQrStickerSheetHtml,
  buildShopCounterPosterHtml,
} from '@/components/admin/kaiShopPosterTemplates';
import { buildPrintablePamphletHtml } from '@/components/admin/kaiPamphletTemplates';

interface AdminKaiPrintStudioProps {
  defaultShopName: string;
  baseOrigin: string;
  pamphletTheme: PamphletTheme;
  onThemeChange: (t: PamphletTheme) => void;
  pamphletLayout: PamphletLayout;
  onLayoutChange: (l: PamphletLayout) => void;
  previewCards: PrintableQrCard[];
  onDownloadCleanQrPng: (card: PrintableQrCard) => void;
  onStatusMsg: (msg: string) => void;
}

function openPrintPopup(html: string, onStatusMsg: (msg: string) => void) {
  if (typeof window === 'undefined') return;
  const win = window.open('', '_blank', 'width=1080,height=860');
  if (!win) {
    onStatusMsg('Pop-up blocked — allow pop-ups in your browser to open Print Studio.');
    return;
  }
  win.document.write(html);
  win.document.close();
}

export function AdminKaiPrintStudio({
  defaultShopName,
  baseOrigin,
  pamphletTheme,
  onThemeChange,
  pamphletLayout,
  onLayoutChange,
  previewCards,
  onDownloadCleanQrPng,
  onStatusMsg,
}: AdminKaiPrintStudioProps) {
  const [printShopTitle, setPrintShopTitle] = useState(
    defaultShopName || 'KanhaiyaLal RadhaKishan Store',
  );
  const [flyerLayout, setFlyerLayout] = useState<FlyerLayout>('2x2');

  const effectiveShopName = printShopTitle.trim() || defaultShopName || 'KanhaiyaLal RadhaKishan Store';
  const isRoyal = pamphletTheme === 'new_year_gold';
  const isIvory = pamphletTheme === 'new_year_ivory';
  const cleanSite = baseOrigin.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
  const sample = previewCards[0];

  return (
    <div className="rounded-2xl border border-amber-400/35 bg-charcoal-900/85 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">
            Happy New Year 2027 · Bilingual Print Studio (English + Hindi)
          </h3>
          <p className="text-xs text-zinc-400">
            Print your counter hanging poster, blank-box offset flyers (to paste 1-time QR stickers), or QR-embedded pamphlets.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              openPrintPopup(
                buildShopCounterPosterHtml({ shopName: effectiveShopName, theme: pamphletTheme, origin: baseOrigin }),
                onStatusMsg,
              )
            }
          >
            <FileText className="w-3.5 h-3.5 mr-1.5" />
            Counter Hanging Poster (A4)
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              openPrintPopup(
                buildBilingualBlankFlyerHtml({
                  shopName: effectiveShopName,
                  theme: pamphletTheme,
                  layout: flyerLayout,
                  origin: baseOrigin,
                }),
                onStatusMsg,
              )
            }
          >
            <Printer className="w-3.5 h-3.5 mr-1.5" />
            Blank-Box Flyers ({flyerLayout === '1x2' ? '2/A4' : '4/A4'})
          </Button>
          {previewCards.length > 0 && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  openPrintPopup(
                    buildQrStickerSheetHtml({ cards: previewCards, origin: baseOrigin }),
                    onStatusMsg,
                  )
                }
              >
                <Sticker className="w-3.5 h-3.5 mr-1.5" />
                QR Sticker Sheet ({previewCards.length})
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  openPrintPopup(
                    buildPrintablePamphletHtml({
                      cards: previewCards,
                      theme: pamphletTheme,
                      layout: pamphletLayout,
                      origin: baseOrigin,
                    }),
                    onStatusMsg,
                  )
                }
              >
                <QrCode className="w-3.5 h-3.5 mr-1.5" />
                Print {previewCards.length} Unique-QR Pamphlets
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Store Name on Printout + Theme + Layouts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Store Name Printed on Poster / Flyer
          </label>
          <input
            type="text"
            value={printShopTitle}
            onChange={(e) => setPrintShopTitle(e.target.value)}
            placeholder="KanhaiyaLal RadhaKishan Store"
            className="w-full px-3 py-1.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-white focus:outline-none focus:border-amber-400"
          />
        </div>
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            New Year Theme
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'new_year_gold' as const, label: '✨ Royal Gold 2027' },
              { id: 'new_year_ivory' as const, label: '🥂 Ivory Print (Ink Saver)' },
              { id: 'classic_titanium' as const, label: '⚡ Classic Titanium' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onThemeChange(opt.id)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer transition-all ${
                  pamphletTheme === opt.id
                    ? 'bg-amber-400 text-zinc-950 border-amber-300'
                    : 'bg-charcoal-950 text-zinc-300 border-charcoal-800 hover:border-zinc-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Blank Flyer / Pamphlet Cut Size
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: '1x2' as const, label: '2 Big Blank Flyers / A4' },
              { id: '2x2' as const, label: '4 Bag Blank Flyers / A4' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFlyerLayout(f.id)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                  flyerLayout === f.id
                    ? 'bg-sky-400 text-zinc-950 border-sky-300'
                    : 'bg-charcoal-950 text-zinc-300 border-charcoal-800'
                }`}
              >
                {f.label}
              </button>
            ))}
            {previewCards.length > 0 &&
              [
                { id: '4x2' as const, label: '8 QR Cards/A4' },
                { id: '2x2' as const, label: '4 QR Cards/A4' },
                { id: '5x4' as const, label: '20 Mini/A4' },
              ].map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => onLayoutChange(sz.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                    pamphletLayout === sz.id
                      ? 'bg-white text-zinc-950 border-white'
                      : 'bg-charcoal-950 text-zinc-300 border-charcoal-800'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* Live Bilingual Card Preview + Individual QR PNGs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pt-1">
        <div className="lg:col-span-5">
          <div className="text-[11px] font-semibold text-zinc-400 mb-2">
            Live Bilingual Preview ({effectiveShopName})
          </div>
          <div
            className={`rounded-2xl p-4 border space-y-2.5 shadow-xl ${
              isRoyal
                ? 'bg-gradient-to-b from-[#171d33] to-[#080b13] border-amber-400/45 text-white'
                : isIvory
                  ? 'bg-[#FFFDF7] border-amber-600/45 text-zinc-900'
                  : 'bg-[#0D0E12] border-white/20 text-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KaiBrandEmblem size="sm" isLight={isIvory} />
                <span className="font-extrabold text-sm">Tellver</span>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full border border-amber-400/40 text-amber-400">
                  NEW YEAR 2027
                </span>
              </div>
              <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-zinc-950">
                ₹229 &amp; ₹1,099 FREE
              </span>
            </div>
            <div className="text-center text-xs font-bold text-amber-400">
              {effectiveShopName} · नव वर्ष 2027 उपहार
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div className="rounded-lg border border-white/15 bg-white/5 p-2">
                <div className="font-bold">BILL ₹500+</div>
                <div className="text-amber-300 font-extrabold">T1 Go (₹229 FREE)</div>
                <div className="opacity-80">15 दिन मुफ़्त पढ़ाई AI</div>
              </div>
              <div className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-2">
                <div className="font-bold">BILL ₹2,500+</div>
                <div className="text-amber-300 font-extrabold">T1 Pro (₹1,099 FREE)</div>
                <div className="opacity-80">Pro AI + Live Search</div>
              </div>
            </div>
            {sample ? (
              <div className="text-center pt-1">
                <div className="inline-block bg-white p-1.5 rounded-xl border border-amber-400/50">
                  <img src={sample.qrDataUrl} alt="Sample Shop QR" className="w-24 h-24" />
                </div>
                <div className="text-[9px] font-bold text-amber-400 mt-1">
                  1-TIME SCAN · सीधे बच्चे के फ़ोन से स्कैन करें
                </div>
              </div>
            ) : (
              <div className="text-center py-4 rounded-xl border-2 border-dashed border-amber-400/50 bg-white text-zinc-600 text-[10px] font-bold">
                PASTE 1-TIME SHOP QR STICKER HERE<br />यहाँ दुकानदार अपना स्टिकर QR चिपकाएँ
              </div>
            )}
            <div className="pt-2 border-t border-amber-400/25 flex justify-between text-[10px] opacity-85">
              <span>{effectiveShopName}</span>
              <span className="font-bold text-amber-400">{cleanSite || 'kollabrix.in'}/kai-ai</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-2">
          {previewCards.length > 0 ? (
            <>
              <div className="text-[11px] font-semibold text-zinc-400">
                All {previewCards.length} Clean Unique 1-Time QRs (Download PNG or Print Sticker Sheet above)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                {previewCards.map((c) => (
                  <div
                    key={c.code}
                    className="rounded-xl bg-white text-zinc-950 p-2 text-center border border-dashed border-zinc-400 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[9px] font-bold">
                      <span>{c.pass_tier === 'pro' ? 'PRO ₹1,099' : 'GO ₹229'}</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-zinc-950 text-white text-[8px]">
                        {c.pass_days}D
                      </span>
                    </div>
                    <img src={c.qrDataUrl} alt="Shop QR" className="w-16 h-16 mx-auto" />
                    <button
                      type="button"
                      onClick={() => onDownloadCleanQrPng(c)}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-700 hover:text-zinc-950 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>PNG</span>
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-charcoal-800 bg-charcoal-950/60 p-4 text-xs text-zinc-400 space-y-2">
              <div className="font-bold text-white">2-Step Low-Cost Shop Printing Workflow:</div>
              <div>1. Click <strong>Counter Hanging Poster (A4)</strong> to print 1 glossy poster to hang near your billing counter.</div>
              <div>2. Click <strong>Blank-Box Flyers (4/A4)</strong> to print cheap bulk English+Hindi pamphlets with a blank sticker box.</div>
              <div>3. Open your shop above → click <strong>Generate / Load Unused QRs</strong> → click <strong>QR Sticker Sheet</strong> to print 20 matte 1-time QR stickers per page!</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
