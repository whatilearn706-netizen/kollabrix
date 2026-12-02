import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { verifyAdminSession } from '@/lib/admin/adminAuth';
import { getKaiAdminClient } from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Ambiguity-free uppercase alphabet (no O/0/I/1)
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
 * Admin Control Center API for KΛI Shops, Unique 1-Time QRs, Claimed User Details & Removal.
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
    const [{ data: shops, error: shopErr }, { data: allPassesRaw, error: passErr }, { count: activeSubsCount }] =
      await Promise.all([
        admin.from('kai_shops').select('*').order('created_at', { ascending: false }),
        admin
          .from('kai_shop_qr_passes')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(500),
        admin
          .from('kai_subscriptions')
          .select('*', { count: 'exact', head: true })
          .in('plan', ['shop_pass', 'shop_pro_pass'])
          .eq('status', 'active'),
      ]);

    if (shopErr) return NextResponse.json({ error: shopErr.message }, { status: 500 });
    if (passErr) return NextResponse.json({ error: passErr.message }, { status: 500 });

    const allPasses = allPassesRaw || [];
    const shopCounts = new Map<string, { total: number; claimed: number; unused: number }>();
    for (const p of allPasses) {
      const prev = shopCounts.get(p.shop_id) || { total: 0, claimed: 0, unused: 0 };
      prev.total += 1;
      if (p.claimed_at && !p.is_revoked) prev.claimed += 1;
      else if (!p.claimed_at && !p.is_revoked) prev.unused += 1;
      shopCounts.set(p.shop_id, prev);
    }

    const filteredPasses = shopIdFilter
      ? allPasses.filter((p) => p.shop_id === shopIdFilter)
      : allPasses;

    // Enrich claimed users with Profile Name + Gmail/Email
    const claimedUserIds = Array.from(
      new Set(filteredPasses.map((p) => p.claimed_by).filter((id): id is string => Boolean(id)))
    );
    const nameByUser = new Map<string, string>();
    const emailByUser = new Map<string, string>();

    if (claimedUserIds.length > 0) {
      try {
        const { data: profiles } = await admin
          .from('profiles')
          .select('user_id, display_name, full_name, username')
          .in('user_id', claimedUserIds);
        for (const pr of profiles || []) {
          const n = String(pr.display_name || pr.full_name || pr.username || '').trim();
          if (n) nameByUser.set(pr.user_id, n);
        }
      } catch {}

      try {
        const { data: usersPage } = await admin.auth.admin.listUsers({ perPage: 1000 });
        for (const u of usersPage?.users || []) {
          if (u.email) emailByUser.set(u.id, u.email);
          if (!nameByUser.has(u.id)) {
            const metaName = String(
              u.user_metadata?.display_name || u.user_metadata?.full_name || u.user_metadata?.name || ''
            ).trim();
            if (metaName) nameByUser.set(u.id, metaName);
          }
        }
      } catch {}
    }

    const enrichedPasses = filteredPasses.map((p) => ({
      ...p,
      claimed_name: p.claimed_by ? nameByUser.get(p.claimed_by) || null : null,
      claimed_email: p.claimed_email || (p.claimed_by ? emailByUser.get(p.claimed_by) || null : null),
    }));

    const enrichedShops = (shops || []).map((s) => ({
      ...s,
      stats: shopCounts.get(s.id) || { total: 0, claimed: 0, unused: 0 },
    }));

    return NextResponse.json({
      shops: enrichedShops,
      passes: enrichedPasses,
      summary: {
        totalShops: enrichedShops.length,
        totalQrs: allPasses.length,
        claimedQrs: allPasses.filter((p) => Boolean(p.claimed_at) && !p.is_revoked).length,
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
    const passTier = body?.passTier === 'pro' ? 'pro' : 'go';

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
        pass_tier: passTier,
        is_active: true,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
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

    // Generate guaranteed globally unique codes that never collide with existing DB rows
    const { data: existingRows } = await admin.from('kai_shop_qr_passes').select('code');
    const existingSet = new Set((existingRows || []).map((r) => r.code));
    const uniqueCodes = new Set<string>();
    while (uniqueCodes.size < count) {
      const candidate = makePassCode();
      if (!existingSet.has(candidate)) {
        uniqueCodes.add(candidate);
      }
    }

    const requestedTier = body?.passTier === 'pro' ? 'pro' : body?.passTier === 'go' ? 'go' : null;
    const effectiveTier = requestedTier || (shop.pass_tier === 'pro' ? 'pro' : 'go');
    const effectiveDays = Math.min(30, Math.max(1, Number(body?.passDays || shop.pass_days || 15)));

    const rows = Array.from(uniqueCodes).map((code) => ({
      code,
      shop_id: shop.id,
      shop_name: shop.name,
      batch_label: batchLabel,
      pass_days: effectiveDays,
      pass_tier: effectiveTier,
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

  if (action === 'revoke_code' || action === 'remove_code') {
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code) return NextResponse.json({ error: 'Missing code' }, { status: 400 });

    const { data: passRow } = await admin
      .from('kai_shop_qr_passes')
      .select('code, claimed_by')
      .eq('code', code)
      .maybeSingle();

    if (!passRow) {
      return NextResponse.json({ error: 'QR pass not found.' }, { status: 404 });
    }

    // Cancel any active Shop Pass subscription & device lock linked to this code
    if (passRow.claimed_by) {
      await admin
        .from('kai_subscriptions')
        .update({ plan: 'free', status: 'cancelled', pass_code: null, source_shop_name: null, updated_at: new Date().toISOString() })
        .eq('user_id', passRow.claimed_by)
        .eq('pass_code', code);
      await admin.from('kai_shop_device_locks').delete().eq('first_code', code);
    }

    // Cleanly delete unused or removed record (or mark revoked)
    const { error: delErr } = await admin.from('kai_shop_qr_passes').delete().eq('code', code);
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
