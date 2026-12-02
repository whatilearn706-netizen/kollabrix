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
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';
import {
  buildPrintablePamphletHtml,
  type PamphletLayout,
  type PamphletTheme,
} from '@/components/admin/kaiPamphletTemplates';

interface ShopRow {
  id: string;
  name: string;
  owner_name: string;
  phone: string;
  city: string;
  pass_days: number;
  pass_tier?: 'go' | 'pro';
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
  pass_tier?: 'go' | 'pro';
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
  const [passTier, setPassTier] = useState<'go' | 'pro'>('go');
  const [creatingShop, setCreatingShop] = useState(false);

  // Per-shop QR Generator
  const [qrCount, setQrCount] = useState(20);
  const [batchTier, setBatchTier] = useState<'go' | 'pro'>('go');
  const [batchDays, setBatchDays] = useState(15);
  const [batchLabel, setBatchLabel] = useState('');
  const [baseOrigin, setBaseOrigin] = useState('https://www.kollabrix.in');
  const [generatingQrs, setGeneratingQrs] = useState(false);
  const [previewCards, setPreviewCards] = useState<QrPreviewCard[]>([]);
  const [pamphletTheme, setPamphletTheme] = useState<PamphletTheme>('new_year_gold');
  const [pamphletLayout, setPamphletLayout] = useState<PamphletLayout>('4x2');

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
        setStatusMsg(data?.error || 'Could not load Tellver shops.');
      }
    } catch {
      setStatusMsg('Network error loading Tellver shops.');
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
    setBatchTier(shop.pass_tier === 'pro' ? 'pro' : 'go');
    setBatchDays(shop.pass_days || 15);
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
          passTier,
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
          passTier: batchTier,
          passDays: batchDays,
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

  // Print professional New Year 2027 / Titanium pamphlets with zero raw code text visible under QR
  const handlePrintCleanPamphlets = () => {
    if (previewCards.length === 0 || typeof window === 'undefined') return;
    const win = window.open('', '_blank', 'width=1024,height=820');
    if (!win) {
      setStatusMsg('Pop-up blocked — allow pop-ups in your browser to print.');
      return;
    }
    const html = buildPrintablePamphletHtml({
      cards: previewCards,
      theme: pamphletTheme,
      layout: pamphletLayout,
      origin: baseOrigin,
    });
    win.document.write(html);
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
            <span>{activeShop ? `${activeShop.name} — Shop QRs & Claims` : 'Tellver Partner Shops & 1-Time QRs'}</span>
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
                <span className="text-xs text-zinc-400">days</span>
                <select
                  value={passTier}
                  onChange={(e) => setPassTier(e.target.value === 'pro' ? 'pro' : 'go')}
                  className="flex-1 px-2.5 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-white focus:outline-none"
                >
                  <option value="go">T1 Go · ₹500+ (₹45 cap)</option>
                  <option value="pro">T1 Pro · ₹2,500+ (₹100 cap)</option>
                </select>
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
                      {[s.owner_name, s.city, s.pass_tier === 'pro' ? 'T1 Pro Gift' : 'T1 Go Gift', `${s.pass_days}-day pass`].filter(Boolean).join(' · ')} ·{' '}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={qrCount}
                  onChange={(e) => setQrCount(Math.min(100, Math.max(1, Number(e.target.value || 1))))}
                  className="w-20 px-3 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-sm text-white focus:outline-none"
                />
                <span className="text-xs text-zinc-400">1-use QRs</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={batchTier}
                  onChange={(e) => setBatchTier(e.target.value === 'pro' ? 'pro' : 'go')}
                  className="flex-1 px-2.5 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-white focus:outline-none"
                >
                  <option value="go">T1 Go (₹500+ Bill · ₹45 cap)</option>
                  <option value="pro">T1 Pro (₹2,500+ · ₹100 cap)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={batchDays}
                  onChange={(e) => setBatchDays(Math.min(30, Math.max(1, Number(e.target.value || 15))))}
                  className="w-16 px-2.5 py-2 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-white focus:outline-none"
                  title="Pass validity in days"
                />
                <span className="text-[11px] text-zinc-400">d</span>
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

          {/* Clean Printable QR Preview (Professional New Year 2027 / Titanium Templates!) */}
          {previewCards.length > 0 && (
            <div className="rounded-2xl border border-amber-400/35 bg-charcoal-900/85 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Pamphlet Designer &amp; Print Studio ({previewCards.length} Unique 1-Time QRs)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Pick a New Year 2027 Gift style and page size — includes your website link and zero ugly codes under the QR.
                  </p>
                </div>
                <Button size="sm" onClick={handlePrintCleanPamphlets}>
                  <Printer className="w-4 h-4 mr-1.5" />
                  Print / Save Pamphlet PDF
                </Button>
              </div>

              {/* Theme & Size Selectors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Pamphlet Theme
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'new_year_gold' as const, label: '✨ New Year 2027 Royal Gold' },
                      { id: 'new_year_ivory' as const, label: '🥂 New Year 2027 Ivory Print' },
                      { id: 'classic_titanium' as const, label: '⚡ Classic Titanium' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPamphletTheme(opt.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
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
                    A4 Paper Size
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: '4x2' as const, label: '8 Handout Pamphlets / A4' },
                      { id: '2x2' as const, label: '4 Large Bag Flyers / A4' },
                      { id: '5x4' as const, label: '20 Mini Slips / A4' },
                    ].map((sz) => (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => setPamphletLayout(sz.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                          pamphletLayout === sz.id
                            ? 'bg-white text-zinc-950 border-white'
                            : 'bg-charcoal-950 text-zinc-300 border-charcoal-800 hover:border-zinc-600'
                        }`}
                      >
                        {sz.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Styled Pamphlet Sample Preview (Card #1) + Quick PNG Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pt-1">
                {(() => {
                  const sample = previewCards[0];
                  const isRoyal = pamphletTheme === 'new_year_gold';
                  const isIvory = pamphletTheme === 'new_year_ivory';
                  const cleanSite = baseOrigin
                    .replace(/^https?:\/\//i, '')
                    .replace(/^www\./i, '')
                    .replace(/\/+$/, '');
                  return (
                    <div className="lg:col-span-5">
                      <div className="text-[11px] font-semibold text-zinc-400 mb-2">
                        Live Pamphlet Design Preview (1 of {previewCards.length})
                      </div>
                      <div
                        className={`rounded-2xl p-4 border space-y-3 shadow-xl ${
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
                            <span className="font-extrabold text-base tracking-tight">Tellver</span>
                            <span
                              className={`text-[9px] font-bold tracking-wider px-2 py-0.5 rounded-full border ${
                                isIvory
                                  ? 'bg-amber-500/10 text-amber-800 border-amber-600/35'
                                  : isRoyal
                                    ? 'bg-amber-400/15 text-amber-300 border-amber-400/40'
                                    : 'bg-white/10 text-zinc-200 border-white/20'
                              }`}
                            >
                              {sample.pass_tier === 'pro'
                                ? 'T1 PRO · ₹1,099'
                                : isRoyal || isIvory
                                  ? 'NEW YEAR 2027'
                                  : 'T1 GO · STUDY AI'}
                            </span>
                          </div>
                          <span
                            className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                              isRoyal || isIvory
                                ? 'bg-gradient-to-r from-amber-300 to-amber-500 text-zinc-950'
                                : 'bg-zinc-200 text-zinc-950'
                            }`}
                          >
                            {sample.pass_days} DAYS {sample.pass_tier === 'pro' ? 'PRO' : 'FREE'}
                          </span>
                        </div>
                        <div className="text-center space-y-0.5">
                          <div className="text-sm font-extrabold tracking-tight">
                            {isRoyal || isIvory
                              ? "A Smart New Year 2027 Gift for Your Family"
                              : 'Your Personal Study & Daily AI Helper'}
                          </div>
                          <div className={`text-[11px] ${isIvory ? 'text-zinc-600' : 'text-zinc-300'}`}>
                            Homework, exam prep, photo solving &amp; Hindi/English help
                          </div>
                        </div>
                        <div className="text-center">
                          <div
                            className={`inline-block bg-white p-2 rounded-xl border-2 ${
                              isRoyal || isIvory ? 'border-amber-400/60' : 'border-zinc-300'
                            }`}
                          >
                            <img src={sample.qrDataUrl} alt="Sample Shop QR" className="w-28 h-28" />
                          </div>
                          <div
                            className={`text-[9.5px] font-extrabold tracking-widest mt-1.5 ${
                              isIvory ? 'text-amber-700' : isRoyal ? 'text-amber-300' : 'text-zinc-200'
                            }`}
                          >
                            SCAN WITH PHONE CAMERA
                          </div>
                        </div>
                        <div className={`space-y-1 text-[11px] ${isIvory ? 'text-zinc-700' : 'text-zinc-300'}`}>
                          <div>✦ Click photo of any Math/Science question → step-by-step solve</div>
                          <div>✦ Easy answers in English, Hindi &amp; Hinglish</div>
                          <div>✦ 1-Time Special Gift · 100% Free, No Card Needed</div>
                        </div>
                        <div
                          className={`pt-2 border-t flex items-center justify-between text-[10.5px] ${
                            isIvory ? 'border-amber-600/25' : isRoyal ? 'border-amber-400/25' : 'border-white/15'
                          }`}
                        >
                          <span>
                            Gift from <strong>{sample.shop_name}</strong>
                          </span>
                          <span className={`font-bold ${isIvory ? 'text-amber-800' : isRoyal ? 'text-amber-300' : 'text-zinc-200'}`}>
                            {cleanSite || 'kollabrix.in'}/kai-ai
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="lg:col-span-7 space-y-2">
                  <div className="text-[11px] font-semibold text-zinc-400">
                    All {previewCards.length} Clean QRs (Or Download Individual PNGs for Custom Designs)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                    {previewCards.map((c) => (
                      <div
                        key={c.code}
                        className="rounded-xl bg-white text-zinc-950 p-2 text-center border border-dashed border-zinc-400 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[9.5px] font-bold">
                          <span>Tellver {c.pass_tier === 'pro' ? 'PRO' : '2027'}</span>
                          <span className="px-1.5 py-0.5 rounded-full bg-zinc-950 text-white text-[8.5px]">
                            {c.pass_days}D {c.pass_tier === 'pro' ? 'PRO' : 'GO'}
                          </span>
                        </div>
                        <img src={c.qrDataUrl} alt="Shop QR" className="w-20 h-20 mx-auto" />
                        <button
                          type="button"
                          onClick={() => handleDownloadCleanQrPng(c)}
                          className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-zinc-700 hover:text-zinc-950 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>PNG</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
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
                      <td className="py-2.5 px-4 text-zinc-400">
                        <span
                          className={`mr-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                            p.pass_tier === 'pro'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-sky-500/15 text-sky-300'
                          }`}
                        >
                          {p.pass_tier === 'pro' ? 'Pro' : 'Go'}
                        </span>
                        {p.batch_label || '—'}
                      </td>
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
