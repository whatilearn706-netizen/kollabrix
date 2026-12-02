'use client';

import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Store,
  QrCode,
  Printer,
  Plus,
  RefreshCw,
  CheckCircle2,
  Trash2,
  Power,
  Sparkles,
  Download,
  Users,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface ShopRow {
  id: string;
  name: string;
  owner_name: string;
  phone: string;
  city: string;
  pass_days: number;
  is_active: boolean;
  created_at: string;
  stats?: { total: number; claimed: number; unused: number };
}

interface QrPassRow {
  code: string;
  shop_id: string;
  shop_name: string;
  batch_label: string;
  pass_days: number;
  is_revoked: boolean;
  claimed_by: string | null;
  claimed_name: string | null;
  claimed_email: string | null;
  claimed_at: string | null;
  created_at: string;
}

interface QrPreviewCard extends QrPassRow {
  claimUrl: string;
  qrDataUrl: string;
}

export function AdminKaiShopsTab({ authToken }: { authToken?: string }) {
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [allPasses, setAllPasses] = useState<QrPassRow[]>([]);
  const [summary, setSummary] = useState({
    totalShops: 0,
    totalQrs: 0,
    claimedQrs: 0,
    unusedQrs: 0,
    activeShopPasses: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');

  // Selected shop for dedicated per-shop QR desk
  const [activeShopId, setActiveShopId] = useState<string | null>(null);

  // Add Shop form (shown on top overview)
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [passDays, setPassDays] = useState(15);
  const [creatingShop, setCreatingShop] = useState(false);

  // Per-shop QR Generator
  const [qrCount, setQrCount] = useState(20);
  const [batchLabel, setBatchLabel] = useState('');
  const [baseOrigin, setBaseOrigin] = useState('https://www.kollabrix.in');
  const [generatingQrs, setGeneratingQrs] = useState(false);
  const [previewCards, setPreviewCards] = useState<QrPreviewCard[]>([]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setBaseOrigin(window.location.origin);
    }
  }, []);

  const headersWithAuth = useCallback(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/kai-shops', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok) {
        setShops(data.shops || []);
        setAllPasses(data.passes || []);
        if (data.summary) setSummary(data.summary);
      } else {
        setStatusMsg(data?.error || 'Could not load KΛI shops.');
      }
    } catch {
      setStatusMsg('Network error loading KΛI shops.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const buildPreviewCards = async (rows: QrPassRow[], origin: string): Promise<QrPreviewCard[]> => {
    const cleanOrigin = origin.replace(/\/+$/, '');
    return Promise.all(
      rows.map(async (row) => {
        const claimUrl = `${cleanOrigin}/kai-ai/claim?pass=${encodeURIComponent(row.code)}`;
        const qrDataUrl = await QRCode.toDataURL(claimUrl, {
          width: 400,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: { dark: '#09090b', light: '#ffffff' },
        });
        return { ...row, claimUrl, qrDataUrl };
      })
    );
  };

  const activeShop = shops.find((s) => s.id === activeShopId) || null;
  const shopPasses = activeShop ? allPasses.filter((p) => p.shop_id === activeShop.id) : [];

  const handleOpenShop = async (shop: ShopRow) => {
    setActiveShopId(shop.id);
    setStatusMsg('');
    const unused = allPasses.filter((p) => p.shop_id === shop.id && !p.claimed_at && !p.is_revoked).slice(0, 40);
    if (unused.length > 0) {
      const cards = await buildPreviewCards(unused, baseOrigin);
      setPreviewCards(cards);
    } else {
      setPreviewCards([]);
    }
  };

  const handleCreateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) return;
    setCreatingShop(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/admin/kai-shops', {
        method: 'POST',
        headers: headersWithAuth(),
        body: JSON.stringify({
          action: 'create_shop',
          name: shopName.trim(),
          ownerName: ownerName.trim(),
          city: city.trim(),
          phone: phone.trim(),
          passDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data?.error || 'Could not create shop.');
        return;
      }
      setShopName('');
      setOwnerName('');
      setCity('');
      setPhone('');
      setStatusMsg(`Added shop "${data.shop?.name}" cleanly.`);
      await loadAll();
    } finally {
      setCreatingShop(false);
    }
  };

  const handleGenerateShopBatch = async () => {
    if (!activeShop) return;
    setGeneratingQrs(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/admin/kai-shops', {
        method: 'POST',
        headers: headersWithAuth(),
        body: JSON.stringify({
          action: 'generate_qrs',
          shopId: activeShop.id,
          count: qrCount,
          batchLabel: batchLabel.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data?.error || 'Failed to generate QR codes.');
        return;
      }
      const cards = await buildPreviewCards(data.passes || [], baseOrigin);
      setPreviewCards(cards);
      setBatchLabel('');
      setStatusMsg(`Generated ${cards.length} brand-new unique 1-time QRs for ${activeShop.name}.`);
      await loadAll();
    } finally {
      setGeneratingQrs(false);
    }
  };

  const handleLoadUnusedForPrint = async () => {
    if (!activeShop) return;
    const unused = shopPasses.filter((p) => !p.claimed_at && !p.is_revoked).slice(0, 40);
    if (unused.length === 0) {
      setStatusMsg('No unused QRs left in this shop — generate a fresh batch above!');
      setPreviewCards([]);
      return;
    }
    const cards = await buildPreviewCards(unused, baseOrigin);
    setPreviewCards(cards);
    setStatusMsg(`Loaded ${cards.length} unused clean QRs ready to print or download.`);
  };

  // Print clean QR pamphlet cards with ZERO raw code text visible under the QR
  const handlePrintCleanPamphlets = () => {
    if (previewCards.length === 0 || typeof window === 'undefined') return;
    const win = window.open('', '_blank', 'width=960,height=780');
    if (!win) {
      setStatusMsg('Pop-up blocked — allow pop-ups in your browser to print.');
      return;
    }
    const cardsHtml = previewCards
      .map(
        (c) => `
      <div class="slip">
        <div class="top">
          <span class="brand">KΛI</span>
          <span class="pill">${c.pass_days} DAYS FREE</span>
        </div>
        <div class="shop">Gift from <strong>${c.shop_name.replace(/</g, '&lt;')}</strong></div>
        <div class="qr-wrap">
          <img src="${c.qrDataUrl}" alt="Scan QR" />
        </div>
        <div class="scan-cta">Scan with Phone Camera</div>
        <ul class="pts">
          <li>Homework &amp; exam doubts step-by-step</li>
          <li>Snap photo of book page or PDF</li>
          <li>Hindi, Hinglish &amp; English study help</li>
        </ul>
      </div>`
      )
      .join('');

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>KΛI Clean QR Pamphlets (${previewCards.length})</title>
  <style>
    @page { size: A4; margin: 8mm; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { margin: 0; background: #fff; color: #09090b; }
    .toolbar { padding: 10px 14px; background: #18181b; color: #fff; display: flex; justify-content: space-between; align-items: center; }
    .toolbar button { background: #fff; color: #09090b; border: none; border-radius: 999px; padding: 8px 16px; font-weight: 700; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding: 8px; }
    .slip { border: 1.5px dashed #71717a; border-radius: 12px; padding: 9px; text-align: center; page-break-inside: avoid; break-inside: avoid; background: #fff; }
    .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
    .brand { font-weight: 800; font-size: 13px; letter-spacing: -0.02em; }
    .pill { background: #09090b; color: #fff; font-size: 9px; font-weight: 700; padding: 2px 6px; border-radius: 999px; }
    .shop { font-size: 10px; color: #3f3f46; margin-bottom: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .qr-wrap img { width: 112px; height: 112px; display: block; margin: 0 auto; }
    .scan-cta { font-size: 9.5px; font-weight: 700; color: #09090b; margin: 4px 0 5px; }
    .pts { list-style: none; padding: 0; margin: 0; font-size: 8.5px; line-height: 1.35; color: #27272a; text-align: left; }
    .pts li::before { content: "✓ "; font-weight: 700; }
    @media print { .toolbar { display: none; } .grid { padding: 0; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${previewCards.length} Clean Single-Use QR Pamphlets</strong> — No code text below QR</span>
    <button onclick="window.print()">Print / Save PDF</button>
  </div>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`);
    win.document.close();
  };

  const handleDownloadCleanQrPng = (card: QrPreviewCard) => {
    const a = document.createElement('a');
    a.href = card.qrDataUrl;
    a.download = `kai-qr-${card.shop_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${card.code.toLowerCase()}.png`;
    a.click();
  };

  const handleToggleShop = async (shop: ShopRow) => {
    await fetch('/api/admin/kai-shops', {
      method: 'POST',
      headers: headersWithAuth(),
      body: JSON.stringify({ action: 'toggle_shop', shopId: shop.id, isActive: !shop.is_active }),
    });
    await loadAll();
  };

  const handleRemoveCode = async (code: string) => {
    const res = await fetch('/api/admin/kai-shops', {
      method: 'POST',
      headers: headersWithAuth(),
      body: JSON.stringify({ action: 'remove_code', code }),
    });
    if (res.ok) {
      setPreviewCards((prev) => prev.filter((c) => c.code !== code));
      setStatusMsg('Pass removed and revoked cleanly.');
      await loadAll();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Store className="w-5 h-5 text-emerald-400" />
            <span>{activeShop ? `${activeShop.name} — Shop QRs & Claims` : 'KΛI Partner Shops & 1-Time QRs'}</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            {activeShop
              ? `Generate unique 1-time QRs strictly for ${activeShop.name}, print clean QR pamphlets, and manage claimed customers.`
              : 'Add shops below, then open any shop to generate clean 1-time QR pamphlets and see every customer who claimed it.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeShop && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setActiveShopId(null);
                setPreviewCards([]);
                setStatusMsg('');
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              All Shops
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-200 text-xs">
          {statusMsg}
        </div>
      )}

      {!activeShop ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: 'Partner Shops', value: summary.totalShops, icon: Store },
              { label: 'Total QRs Made', value: summary.totalQrs, icon: QrCode },
              { label: 'Unused Ready', value: summary.unusedQrs, icon: Sparkles },
              { label: 'Claimed (1-Time)', value: summary.claimedQrs, icon: CheckCircle2 },
              { label: 'Active 15-Day Passes', value: summary.activeShopPasses, icon: Users },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="rounded-2xl border border-charcoal-800 bg-charcoal-900/70 p-3.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>{card.label}</span>
                    <Icon className="w-3.5 h-3.5 text-zinc-400" />
                  </div>
                  <div className="text-2xl font-bold text-white mt-1">{card.value}</div>
                </div>
              );
            })}
          </div>

          {/* Add New Shop Card Only */}
          <form
            onSubmit={handleCreateShop}
            className="rounded-2xl border border-charcoal-800 bg-charcoal-900/60 p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>Add New Shop</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Shop Name (e.g. Goyal Grocery)"
                className="px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Owner Name (optional)"
                className="px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Area / City"
                className="px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={passDays}
                  onChange={(e) => setPassDays(Number(e.target.value || 15))}
                  className="w-20 px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none"
                />
                <span className="text-xs text-zinc-400">days free pass</span>
              </div>
            </div>
            <Button type="submit" disabled={creatingShop} size="sm">
              {creatingShop ? 'Adding...' : 'Add Shop'}
            </Button>
          </form>

          {/* Registered Shops — Click into individual shop to manage QRs */}
          <div className="rounded-2xl border border-charcoal-800 bg-charcoal-900/60 overflow-hidden">
            <div className="px-4 py-3 border-b border-charcoal-800 text-xs font-bold uppercase tracking-wider text-zinc-400">
              Registered Shops (Click a Shop to Generate &amp; View QRs)
            </div>
            <div className="divide-y divide-charcoal-800">
              {shops.map((s) => (
                <div key={s.id} className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-white flex items-center gap-2">
                      <span>{s.name}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          s.is_active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {s.is_active ? 'ACTIVE' : 'PAUSED'}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      {[s.owner_name, s.city, `${s.pass_days}-day pass`].filter(Boolean).join(' · ')} ·{' '}
                      {s.stats?.claimed ?? 0}/{s.stats?.total ?? 0} claimed ({s.stats?.unused ?? 0} unused)
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => void handleOpenShop(s)}>
                      <QrCode className="w-3.5 h-3.5 mr-1.5" />
                      <span>Open Shop QRs</span>
                      <ChevronRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void handleToggleShop(s)}>
                      <Power className="w-3.5 h-3.5 mr-1" />
                      {s.is_active ? 'Pause' : 'Enable'}
                    </Button>
                  </div>
                </div>
              ))}
              {shops.length === 0 && (
                <div className="px-4 py-8 text-center text-xs text-zinc-500">
                  No shops added yet. Add your shop above first.
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        /* Individual Shop Workspace */
        <div className="space-y-6">
          {/* Shop Stats Bar */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-charcoal-800 bg-charcoal-900/70 p-3.5">
              <div className="text-xs text-zinc-400">Total QRs Made</div>
              <div className="text-2xl font-bold text-white mt-1">{shopPasses.length}</div>
            </div>
            <div className="rounded-2xl border border-charcoal-800 bg-charcoal-900/70 p-3.5">
              <div className="text-xs text-zinc-400">Unused Ready</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">
                {shopPasses.filter((p) => !p.claimed_at && !p.is_revoked).length}
              </div>
            </div>
            <div className="rounded-2xl border border-charcoal-800 bg-charcoal-900/70 p-3.5">
              <div className="text-xs text-zinc-400">Customers Claimed</div>
              <div className="text-2xl font-bold text-sky-400 mt-1">
                {shopPasses.filter((p) => Boolean(p.claimed_at) && !p.is_revoked).length}
              </div>
            </div>
          </div>

          {/* Per-Shop Unique QR Generator */}
          <div className="rounded-2xl border border-charcoal-800 bg-charcoal-900/60 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <QrCode className="w-4 h-4 text-sky-400" />
              <span>Generate Unique 1-Time QRs for {activeShop.name}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={qrCount}
                  onChange={(e) => setQrCount(Math.min(100, Math.max(1, Number(e.target.value || 1))))}
                  className="w-24 px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none"
                />
                <span className="text-xs text-zinc-400">unique 1-use QRs</span>
              </div>
              <input
                type="text"
                value={batchLabel}
                onChange={(e) => setBatchLabel(e.target.value)}
                placeholder="Batch Label (optional)"
                className="px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none"
              />
              <input
                type="text"
                value={baseOrigin}
                onChange={(e) => setBaseOrigin(e.target.value)}
                placeholder="https://www.kollabrix.in"
                className="px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void handleGenerateShopBatch()} disabled={generatingQrs}>
                {generatingQrs ? 'Generating...' : `Generate ${qrCount} Unique QR${qrCount > 1 ? 's' : ''}`}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void handleLoadUnusedForPrint()}>
                Load Unused QRs
              </Button>
            </div>
          </div>

          {/* Clean Printable QR Preview (NO code text under QR!) */}
          {previewCards.length > 0 && (
            <div className="rounded-2xl border border-emerald-500/30 bg-charcoal-900/80 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Clean QRs Ready for Pamphlet ({previewCards.length} Unique 1-Time QRs)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    No raw code printed under the QR. Print the A4 sheet or click Download PNG to put onto your own pamphlet design.
                  </p>
                </div>
                <Button size="sm" onClick={handlePrintCleanPamphlets}>
                  <Printer className="w-4 h-4 mr-1.5" />
                  Print A4 Pamphlets
                </Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 max-h-[380px] overflow-y-auto pr-1">
                {previewCards.map((c) => (
                  <div
                    key={c.code}
                    className="rounded-xl bg-white text-zinc-950 p-2.5 text-center border border-dashed border-zinc-400 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span>KΛI</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-zinc-950 text-white text-[9px]">
                        {c.pass_days}D FREE
                      </span>
                    </div>
                    <img src={c.qrDataUrl} alt="Shop QR" className="w-28 h-28 mx-auto" />
                    <button
                      type="button"
                      onClick={() => handleDownloadCleanQrPng(c)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-700 hover:text-zinc-950 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download PNG</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Shop's Customers & QR Codes Table (Profile Name + Gmail + Remove) */}
          <div className="rounded-2xl border border-charcoal-800 bg-charcoal-900/60 overflow-hidden">
            <div className="px-4 py-3 border-b border-charcoal-800 text-xs font-bold uppercase tracking-wider text-zinc-400">
              {activeShop.name} — Customers Who Claimed &amp; QR Codes ({shopPasses.length})
            </div>
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-left text-xs">
                <thead className="bg-charcoal-950/70 text-zinc-400 border-b border-charcoal-800">
                  <tr>
                    <th className="py-2.5 px-4">Customer (Profile Name + Gmail)</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Batch</th>
                    <th className="py-2.5 px-4">QR ID</th>
                    <th className="py-2.5 px-4 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal-800/70 text-zinc-200">
                  {shopPasses.map((p) => (
                    <tr key={p.code}>
                      <td className="py-2.5 px-4">
                        {p.claimed_at ? (
                          <div>
                            <div className="font-semibold text-white">
                              {p.claimed_name || 'Student User'}
                            </div>
                            <div className="text-[11px] text-zinc-400">{p.claimed_email || '—'}</div>
                          </div>
                        ) : (
                          <span className="text-zinc-500">Not claimed yet</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        {p.claimed_at ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
                            Claimed
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-zinc-700/60 text-zinc-200 font-semibold">
                            Ready (1 use)
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-zinc-400">{p.batch_label || '—'}</td>
                      <td className="py-2.5 px-4 font-mono text-zinc-400">{p.code}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleRemoveCode(p.code)}
                          className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 cursor-pointer font-medium"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {shopPasses.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-zinc-500">
                        No QRs generated for {activeShop.name} yet. Click Generate above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
