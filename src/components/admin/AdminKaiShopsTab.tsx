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
  Ban,
  Power,
  Sparkles,
  Copy,
  Check,
  Users,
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
  const [passes, setPasses] = useState<QrPassRow[]>([]);
  const [summary, setSummary] = useState({
    totalShops: 0,
    totalQrs: 0,
    claimedQrs: 0,
    unusedQrs: 0,
    activeShopPasses: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');

  // New Shop form
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [passDays, setPassDays] = useState(15);
  const [creatingShop, setCreatingShop] = useState(false);

  // Batch QR Generator
  const [selectedShopId, setSelectedShopId] = useState('');
  const [qrCount, setQrCount] = useState(20);
  const [batchLabel, setBatchLabel] = useState('');
  const [baseOrigin, setBaseOrigin] = useState('https://www.kollabrix.in');
  const [generatingQrs, setGeneratingQrs] = useState(false);
  const [previewCards, setPreviewCards] = useState<QrPreviewCard[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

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
        setPasses(data.passes || []);
        if (data.summary) setSummary(data.summary);
        if (!selectedShopId && data.shops?.[0]?.id) {
          setSelectedShopId(data.shops[0].id);
        }
      } else {
        setStatusMsg(data?.error || 'Could not load KΛI shops.');
      }
    } catch {
      setStatusMsg('Network error loading KΛI shops.');
    } finally {
      setLoading(false);
    }
  }, [authToken, selectedShopId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const buildPreviewCards = async (rows: QrPassRow[], origin: string): Promise<QrPreviewCard[]> => {
    const cleanOrigin = origin.replace(/\/+$/, '');
    return Promise.all(
      rows.map(async (row) => {
        const claimUrl = `${cleanOrigin}/kai-ai/claim?pass=${encodeURIComponent(row.code)}`;
        const qrDataUrl = await QRCode.toDataURL(claimUrl, {
          width: 240,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#09090b', light: '#ffffff' },
        });
        return { ...row, claimUrl, qrDataUrl };
      })
    );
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
      if (data.shop?.id) setSelectedShopId(data.shop.id);
      setStatusMsg(`Added shop "${data.shop?.name}" cleanly.`);
      await loadAll();
    } finally {
      setCreatingShop(false);
    }
  };

  const handleGenerateBatch = async () => {
    if (!selectedShopId) {
      setStatusMsg('Create or select a shop first.');
      return;
    }
    setGeneratingQrs(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/admin/kai-shops', {
        method: 'POST',
        headers: headersWithAuth(),
        body: JSON.stringify({
          action: 'generate_qrs',
          shopId: selectedShopId,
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
      setStatusMsg(`Generated ${cards.length} single-use QR pamphlets for ${data.shop?.name}.`);
      await loadAll();
    } finally {
      setGeneratingQrs(false);
    }
  };

  const handleLoadUnusedForPrint = async (shopId: string) => {
    const unused = passes.filter((p) => p.shop_id === shopId && !p.claimed_at && !p.is_revoked).slice(0, 40);
    if (unused.length === 0) {
      setStatusMsg('No unused QR pamphlets left for this shop — generate a new batch!');
      return;
    }
    const cards = await buildPreviewCards(unused, baseOrigin);
    setPreviewCards(cards);
    setStatusMsg(`Loaded ${cards.length} unused QR pamphlets ready for printing.`);
  };

  const handlePrintPamphlets = () => {
    if (previewCards.length === 0 || typeof window === 'undefined') return;
    const win = window.open('', '_blank', 'width=960,height=780');
    if (!win) {
      setStatusMsg('Pop-up blocked — allow pop-ups in your browser to open the print sheet.');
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
          <img src="${c.qrDataUrl}" alt="${c.code}" />
        </div>
        <div class="code">${c.code}</div>
        <ul class="pts">
          <li>Photo bhejo → Math/Science step-by-step solve</li>
          <li>Hindi, Hinglish & English Study Helper</li>
          <li>1-Time Scan Offer · Scan with Camera</li>
        </ul>
      </div>`
      )
      .join('');

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>KΛI Shop QR Pamphlets (${previewCards.length})</title>
  <style>
    @page { size: A4; margin: 8mm; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { margin: 0; background: #fff; color: #09090b; }
    .toolbar { padding: 10px 14px; background: #18181b; color: #fff; display: flex; justify-content: space-between; align-items: center; }
    .toolbar button { background: #fff; color: #09090b; border: none; border-radius: 999px; padding: 8px 16px; font-weight: 700; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding: 8px; }
    .slip { border: 1.5px dashed #71717a; border-radius: 10px; padding: 8px; text-align: center; page-break-inside: avoid; break-inside: avoid; background: #fff; }
    .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px; }
    .brand { font-weight: 800; font-size: 13px; letter-spacing: -0.02em; }
    .pill { background: #09090b; color: #fff; font-size: 9px; font-weight: 700; padding: 2px 6px; border-radius: 999px; }
    .shop { font-size: 10px; color: #3f3f46; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .qr-wrap img { width: 104px; height: 104px; display: block; margin: 0 auto; }
    .code { font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; margin: 3px 0 4px; }
    .pts { list-style: none; padding: 0; margin: 0; font-size: 8.5px; line-height: 1.35; color: #27272a; text-align: left; }
    .pts li::before { content: "✓ "; font-weight: 700; }
    @media print { .toolbar { display: none; } .grid { padding: 0; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${previewCards.length} Unique 1-Time Shop QR Pamphlets</strong> — Cut along dashed lines</span>
    <button onclick="window.print()">Print / Save PDF</button>
  </div>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`);
    win.document.close();
  };

  const handleToggleShop = async (shop: ShopRow) => {
    await fetch('/api/admin/kai-shops', {
      method: 'POST',
      headers: headersWithAuth(),
      body: JSON.stringify({ action: 'toggle_shop', shopId: shop.id, isActive: !shop.is_active }),
    });
    await loadAll();
  };

  const handleRevokeCode = async (code: string) => {
    await fetch('/api/admin/kai-shops', {
      method: 'POST',
      headers: headersWithAuth(),
      body: JSON.stringify({ action: 'revoke_code', code }),
    });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Store className="w-5 h-5 text-emerald-400" />
            <span>KΛI Shop Passes &amp; 1-Time QR Pamphlets</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Create your shop, generate batches of unique 1-time QR slips (55 Qs/day · 12 uploads/day · 2 images · 15 days), and print ready-to-cut sheets.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void loadAll()} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-200 text-xs">
          {statusMsg}
        </div>
      )}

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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Create Shop */}
        <form
          onSubmit={handleCreateShop}
          className="rounded-2xl border border-charcoal-800 bg-charcoal-900/60 p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-400" />
            <span>1. Add New Shop</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

        {/* Generate Batch of Unique QRs */}
        <div className="rounded-2xl border border-charcoal-800 bg-charcoal-900/60 p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <QrCode className="w-4 h-4 text-sky-400" />
            <span>2. Generate Unique 1-Time QR Pamphlets</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={selectedShopId}
              onChange={(e) => setSelectedShopId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none"
            >
              <option value="">Select shop...</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.pass_days}d)
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={100}
                value={qrCount}
                onChange={(e) => setQrCount(Math.min(100, Math.max(1, Number(e.target.value || 20))))}
                className="w-24 px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none"
              />
              <span className="text-xs text-zinc-400">unique slips</span>
            </div>
            <input
              type="text"
              value={batchLabel}
              onChange={(e) => setBatchLabel(e.target.value)}
              placeholder="Batch Label (optional, e.g. Dec Week 1)"
              className="px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none"
            />
            <input
              type="text"
              value={baseOrigin}
              onChange={(e) => setBaseOrigin(e.target.value)}
              placeholder="Domain URL (https://www.kollabrix.in)"
              className="px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void handleGenerateBatch()} disabled={generatingQrs || !selectedShopId}>
              {generatingQrs ? 'Generating...' : `Generate ${qrCount} Unique QRs`}
            </Button>
            {selectedShopId && (
              <Button size="sm" variant="outline" onClick={() => void handleLoadUnusedForPrint(selectedShopId)}>
                Load Unused Batch to Print
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Printable Preview Sheet */}
      {previewCards.length > 0 && (
        <div className="rounded-2xl border border-emerald-500/30 bg-charcoal-900/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                Ready to Print ({previewCards.length} Unique 1-Time QR Pamphlets)
              </h3>
              <p className="text-xs text-zinc-400">
                Every card below has a separate single-use QR. Print on A4 and cut along dashed lines.
              </p>
            </div>
            <Button size="sm" onClick={handlePrintPamphlets}>
              <Printer className="w-4 h-4 mr-1.5" />
              Print A4 Pamphlet Sheet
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
                <div className="text-[10px] text-zinc-600 truncate">{c.shop_name}</div>
                <img src={c.qrDataUrl} alt={c.code} className="w-24 h-24 mx-auto" />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(c.claimUrl).catch(() => {});
                    setCopiedCode(c.code);
                    setTimeout(() => setCopiedCode(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-bold hover:text-emerald-700 cursor-pointer"
                >
                  <span>{c.code}</span>
                  {copiedCode === c.code ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Shops List */}
      {shops.length > 0 && (
        <div className="rounded-2xl border border-charcoal-800 bg-charcoal-900/60 overflow-hidden">
          <div className="px-4 py-3 border-b border-charcoal-800 text-xs font-bold uppercase tracking-wider text-zinc-400">
            Registered Shops
          </div>
          <div className="divide-y divide-charcoal-800">
            {shops.map((s) => (
              <div key={s.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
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
                  <Button size="sm" variant="outline" onClick={() => void handleLoadUnusedForPrint(s.id)}>
                    <Printer className="w-3.5 h-3.5 mr-1" />
                    Print Unused
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void handleToggleShop(s)}>
                    <Power className="w-3.5 h-3.5 mr-1" />
                    {s.is_active ? 'Pause' : 'Enable'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Codes Table */}
      <div className="rounded-2xl border border-charcoal-800 bg-charcoal-900/60 overflow-hidden">
        <div className="px-4 py-3 border-b border-charcoal-800 text-xs font-bold uppercase tracking-wider text-zinc-400">
          Generated 1-Time QR Codes (Latest {passes.length})
        </div>
        <div className="overflow-x-auto max-h-[340px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-charcoal-950/70 text-zinc-400 border-b border-charcoal-800">
              <tr>
                <th className="py-2.5 px-4">Code</th>
                <th className="py-2.5 px-4">Shop</th>
                <th className="py-2.5 px-4">Batch</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Claimed By</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal-800/70 text-zinc-200">
              {passes.map((p) => (
                <tr key={p.code}>
                  <td className="py-2 px-4 font-mono font-semibold text-white">{p.code}</td>
                  <td className="py-2 px-4">{p.shop_name}</td>
                  <td className="py-2 px-4 text-zinc-400">{p.batch_label || '—'}</td>
                  <td className="py-2 px-4">
                    {p.claimed_at ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
                        Claimed
                      </span>
                    ) : p.is_revoked ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 font-semibold">
                        Revoked
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-zinc-700/60 text-zinc-200 font-semibold">
                        Ready (1 use)
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-4 text-zinc-400">{p.claimed_email || '—'}</td>
                  <td className="py-2 px-4 text-right">
                    {!p.claimed_at && !p.is_revoked && (
                      <button
                        type="button"
                        onClick={() => void handleRevokeCode(p.code)}
                        className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Ban className="w-3 h-3" />
                        <span>Revoke</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {passes.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-zinc-500">
                    No QR pamphlets generated yet. Add your shop above and click Generate 20 Unique QRs.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
