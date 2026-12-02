import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { verifyAdminSession } from '@/lib/admin/adminAuth';
import { getKaiAdminClient } from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Ambiguity-free uppercase alphabet (no O/0/I/1) for clean printed paper codes
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makePassCode(): string {
  const bytes = crypto.randomBytes(6);
  let out = 'KAI-';
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

/**
 * Admin Control Center API for KΛI Shops & Single-Use QR Pamphlet Batches.
 */
export async function GET(request: NextRequest) {
  const auth = await verifyAdminSession(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 403 });
  }

  const admin = getKaiAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 500 });
  }

  const shopIdFilter = request.nextUrl.searchParams.get('shopId') || '';

  try {
    const [{ data: shops, error: shopErr }, { data: passes, error: passErr }, { count: activeSubsCount }] =
      await Promise.all([
        admin.from('kai_shops').select('*').order('created_at', { ascending: false }),
        shopIdFilter
          ? admin
              .from('kai_shop_qr_passes')
              .select('*')
              .eq('shop_id', shopIdFilter)
              .order('created_at', { ascending: false })
              .limit(300)
          : admin
              .from('kai_shop_qr_passes')
              .select('*')
              .order('created_at', { ascending: false })
              .limit(300),
        admin
          .from('kai_subscriptions')
          .select('*', { count: 'exact', head: true })
          .eq('plan', 'shop_pass')
          .eq('status', 'active'),
      ]);

    if (shopErr) {
      return NextResponse.json({ error: shopErr.message }, { status: 500 });
    }
    if (passErr) {
      return NextResponse.json({ error: passErr.message }, { status: 500 });
    }

    const allPasses = passes || [];
    const shopCounts = new Map<string, { total: number; claimed: number; unused: number }>();
    for (const p of allPasses) {
      const prev = shopCounts.get(p.shop_id) || { total: 0, claimed: 0, unused: 0 };
      prev.total += 1;
      if (p.claimed_at) prev.claimed += 1;
      else if (!p.is_revoked) prev.unused += 1;
      shopCounts.set(p.shop_id, prev);
    }

    const enrichedShops = (shops || []).map((s) => ({
      ...s,
      stats: shopCounts.get(s.id) || { total: 0, claimed: 0, unused: 0 },
    }));

    return NextResponse.json({
      shops: enrichedShops,
      passes: allPasses,
      summary: {
        totalShops: enrichedShops.length,
        totalQrs: allPasses.length,
        claimedQrs: allPasses.filter((p) => Boolean(p.claimed_at)).length,
        unusedQrs: allPasses.filter((p) => !p.claimed_at && !p.is_revoked).length,
        activeShopPasses: activeSubsCount || 0,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to load shops.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await verifyAdminSession(request);
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 403 });
  }

  const admin = getKaiAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 500 });
  }

  const body = await request.json().catch(() => null);
  const action = String(body?.action || '');

  if (action === 'create_shop') {
    const name = String(body?.name || '').trim().slice(0, 80);
    const ownerName = String(body?.ownerName || '').trim().slice(0, 60);
    const phone = String(body?.phone || '').trim().slice(0, 20);
    const city = String(body?.city || '').trim().slice(0, 50);
    const passDays = Math.min(30, Math.max(1, Number(body?.passDays || 15)));

    if (!name) {
      return NextResponse.json({ error: 'Shop name is required.' }, { status: 400 });
    }

    const { data, error } = await admin
      .from('kai_shops')
      .insert({
        name,
        owner_name: ownerName,
        phone,
        city,
        pass_days: passDays,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, shop: data });
  }

  if (action === 'toggle_shop') {
    const shopId = String(body?.shopId || '').trim();
    const isActive = Boolean(body?.isActive);
    if (!shopId) return NextResponse.json({ error: 'Missing shopId' }, { status: 400 });

    const { error } = await admin
      .from('kai_shops')
      .update({ is_active: isActive })
      .eq('id', shopId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === 'generate_qrs') {
    const shopId = String(body?.shopId || '').trim();
    const count = Math.min(100, Math.max(1, Math.round(Number(body?.count || 20))));
    const batchLabel =
      String(body?.batchLabel || '').trim().slice(0, 40) ||
      `Batch ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;

    if (!shopId) {
      return NextResponse.json({ error: 'Select a shop first.' }, { status: 400 });
    }

    const { data: shop, error: shopErr } = await admin
      .from('kai_shops')
      .select('*')
      .eq('id', shopId)
      .single();

    if (shopErr || !shop) {
      return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });
    }

    const uniqueCodes = new Set<string>();
    while (uniqueCodes.size < count) {
      uniqueCodes.add(makePassCode());
    }

    const rows = Array.from(uniqueCodes).map((code) => ({
      code,
      shop_id: shop.id,
      shop_name: shop.name,
      batch_label: batchLabel,
      pass_days: shop.pass_days || 15,
    }));

    const { data: inserted, error: insErr } = await admin
      .from('kai_shop_qr_passes')
      .insert(rows)
      .select();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      shop,
      batchLabel,
      passes: inserted || rows,
    });
  }

  if (action === 'revoke_code') {
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code) return NextResponse.json({ error: 'Missing code' }, { status: 400 });

    const { error } = await admin
      .from('kai_shop_qr_passes')
      .update({ is_revoked: true })
      .eq('code', code)
      .is('claimed_at', null);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
