import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { checkIpRateLimit, getClientIp } from '@/lib/security/ipRateLimit';
import {
  getAuthenticatedKaiUser,
  getKaiAdminClient,
  getKaiUserSubscription,
} from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const DEV_COOKIE_NAME = 'kai_shop_dev';
const CLAIMED_COOKIE_NAME = 'kai_shop_claimed';

function getCookieSecret(): string {
  const secret =
    process.env.KAI_SHOP_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.GEMINI_API_KEY ||
    '';
  if (!secret) {
    throw new Error('Shop pass signing secret missing');
  }
  return secret;
}

function hmacSign(value: string): string {
  return crypto.createHmac('sha256', getCookieSecret()).update(value).digest('hex').slice(0, 24);
}

function signCookiePayload(val: string): string {
  return `${val}.${hmacSign(val)}`;
}

function verifySignedCookie(raw?: string): string | null {
  if (!raw || !raw.includes('.')) return null;
  const idx = raw.lastIndexOf('.');
  const val = raw.slice(0, idx);
  const sig = raw.slice(idx + 1);
  if (!val || !sig) return null;
  const expected = hmacSign(val);
  try {
    if (crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return val;
  } catch {}
  return null;
}

function sha256(val: string): string {
  return crypto.createHash('sha256').update(`${getCookieSecret()}:${val}`).digest('hex');
}

function resolveDeviceContext(request: NextRequest, clientDeviceToken?: string) {
  const cookieDev = verifySignedCookie(request.cookies.get(DEV_COOKIE_NAME)?.value);
  const claimedFlag = verifySignedCookie(request.cookies.get(CLAIMED_COOKIE_NAME)?.value);
  const devId = cookieDev || clientDeviceToken || crypto.randomUUID();
  const isNewCookie = !cookieDev;
  return {
    devId,
    hasStableDeviceId: Boolean(cookieDev || (clientDeviceToken && clientDeviceToken.length >= 12)),
    isNewCookie,
    cookieClaimed: claimedFlag === 'claimed_v1',
    deviceHash: sha256(devId),
    ipHash: sha256(getClientIp(request)),
  };
}

/**
 * Checks whether a Shop QR code & current phone/browser are eligible before claiming.
 */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = checkIpRateLimit(`shop-pass-get:${ip}`, 25, 10 * 60 * 1000, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many lookups. Please wait a few minutes.' }, { status: 429 });
  }

  const code = String(request.nextUrl.searchParams.get('code') || '')
    .trim()
    .toUpperCase();
  const clientDev = String(request.nextUrl.searchParams.get('dev') || '').trim().slice(0, 80);

  const ctx = resolveDeviceContext(request, clientDev);
  const admin = getKaiAdminClient();

  let dbDeviceLocked = ctx.cookieClaimed;
  if (!dbDeviceLocked && admin && clientDev) {
    try {
      const { data: lockRow } = await admin
        .from('kai_shop_device_locks')
        .select('device_hash')
        .eq('device_hash', sha256(clientDev))
        .maybeSingle();
      if (lockRow) dbDeviceLocked = true;
    } catch {}
  }

  let accountStatus: 'guest' | 'free' | 'account_claimed' | 'paid_plan' = 'guest';
  const user = await getAuthenticatedKaiUser();
  if (user?.id && admin) {
    const sub = await getKaiUserSubscription(user.id);
    if (sub.plan === 'go' || sub.plan === 'pro') {
      accountStatus = 'paid_plan';
    } else if (sub.plan === 'shop_pass' || sub.plan === 'shop_pro_pass') {
      accountStatus = 'account_claimed';
    } else {
      const { data: prevClaim } = await admin
        .from('kai_shop_qr_passes')
        .select('code')
        .eq('claimed_by', user.id)
        .limit(1)
        .maybeSingle();
      accountStatus = prevClaim ? 'account_claimed' : 'free';
    }
  } else if (user?.id) {
    accountStatus = 'free';
  }

  let status:
    | 'no_code'
    | 'ready'
    | 'used'
    | 'revoked'
    | 'expired'
    | 'invalid'
    | 'device_locked'
    | 'account_claimed'
    | 'paid_plan' = code ? 'invalid' : 'no_code';
  let shopName = '';
  let passDays = 15;
  let passTier: 'go' | 'pro' = 'go';

  if (dbDeviceLocked) {
    status = 'device_locked';
  } else if (code && admin) {
    const { data: pass } = await admin
      .from('kai_shop_qr_passes')
      .select('code, shop_id, shop_name, pass_days, pass_tier, is_revoked, claimed_at, expires_at')
      .eq('code', code)
      .maybeSingle();

    if (!pass) {
      status = 'invalid';
    } else {
      shopName = pass.shop_name;
      passDays = pass.pass_days || 15;
      passTier = pass.pass_tier === 'pro' ? 'pro' : 'go';
      const { data: shop } = await admin
        .from('kai_shops')
        .select('is_active')
        .eq('id', pass.shop_id)
        .maybeSingle();

      if (pass.claimed_at) {
        status = 'used';
      } else if (pass.is_revoked || shop?.is_active === false) {
        status = 'revoked';
      } else if (pass.expires_at && new Date(pass.expires_at).getTime() < Date.now()) {
        status = 'expired';
      } else if (accountStatus === 'account_claimed') {
        status = 'account_claimed';
      } else if (accountStatus === 'paid_plan') {
        status = 'paid_plan';
      } else {
        status = 'ready';
      }
    }
  }

  const res = NextResponse.json({
    code,
    status,
    eligible: status === 'ready',
    deviceLocked: dbDeviceLocked,
    loggedIn: Boolean(user?.id),
    accountStatus,
    shopName,
    passDays,
    passTier,
  });

  if (ctx.isNewCookie) {
    res.cookies.set(DEV_COOKIE_NAME, signCookiePayload(ctx.devId), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 365 * 24 * 60 * 60,
    });
  }
  return res;
}

/**
 * Claims a single-use Shop QR Pass for the signed-in user and locks the phone/browser against reuse.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const body = await request.json().catch(() => null);
  const code = String(body?.code || '').trim().toUpperCase();
  const clientDev = String(body?.deviceToken || '').trim().slice(0, 80);

  const ctx = resolveDeviceContext(request, clientDev);

  if (!ctx.hasStableDeviceId) {
    return NextResponse.json(
      { error: 'Valid browser/device session required to claim this Shop Pass.' },
      { status: 400 }
    );
  }

  if (ctx.cookieClaimed) {
    return NextResponse.json(
      {
        error: 'A free Shop Pass has already been claimed on this phone.',
        code: 'DEVICE_ALREADY_CLAIMED',
        deviceLocked: true,
      },
      { status: 403 }
    );
  }

  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json(
      { error: 'Please log in or create an account to activate your 15-day pass.', code: 'AUTH_REQUIRED' },
      { status: 401 }
    );
  }

  const claimRl = checkIpRateLimit(`shop-pass-claim:${user.id}:${ip}`, 8, 15 * 60 * 1000, 15 * 60 * 1000);
  if (!claimRl.allowed) {
    return NextResponse.json(
      { error: 'Too many claim attempts. Please try again later.' },
      { status: 429 }
    );
  }

  if (!code || code.length < 5) {
    return NextResponse.json({ error: 'Please scan or enter a valid Shop QR code.' }, { status: 400 });
  }

  const admin = getKaiAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Service temporarily unavailable.' }, { status: 500 });
  }

  // Enforce device lock on BOTH cookie devId AND client token hash if they cleared cookies
  if (clientDev && ctx.devId !== clientDev) {
    const clientHash = sha256(clientDev);
    const { data: prevDevLock } = await admin
      .from('kai_shop_device_locks')
      .select('device_hash')
      .eq('device_hash', clientHash)
      .maybeSingle();
    if (prevDevLock) {
      const lockedRes = NextResponse.json(
        {
          error: 'A free Shop Pass has already been claimed on this phone.',
          code: 'DEVICE_ALREADY_CLAIMED',
          deviceLocked: true,
        },
        { status: 403 }
      );
      lockedRes.cookies.set(CLAIMED_COOKIE_NAME, signCookiePayload('claimed_v1'), {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 365 * 24 * 60 * 60,
      });
      return lockedRes;
    }
  }

  const { data, error } = await admin.rpc('claim_kai_shop_pass', {
    p_code: code,
    p_user_id: user.id,
    p_email: user.email || null,
    p_device_hash: ctx.deviceHash,
    p_ip_hash: ctx.ipHash,
  });

  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) {
    return NextResponse.json({ error: 'Could not verify QR pass right now.' }, { status: 500 });
  }

  if (!row.ok) {
    const failRes = NextResponse.json(
      {
        error: row.message || 'Could not claim this QR code.',
        code: row.error_code || 'CLAIM_FAILED',
        deviceLocked: row.error_code === 'DEVICE_ALREADY_CLAIMED',
      },
      { status: row.error_code === 'DEVICE_ALREADY_CLAIMED' || row.error_code === 'ACCOUNT_ALREADY_CLAIMED' ? 403 : 400 }
    );
    if (row.error_code === 'DEVICE_ALREADY_CLAIMED') {
      failRes.cookies.set(CLAIMED_COOKIE_NAME, signCookiePayload('claimed_v1'), {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 365 * 24 * 60 * 60,
      });
    }
    return failRes;
  }

  // Also record client device token hash alongside cookie devId if different
  if (clientDev && ctx.devId !== clientDev) {
    await admin
      .from('kai_shop_device_locks')
      .upsert(
        {
          device_hash: sha256(clientDev),
          first_code: code,
          first_user_id: user.id,
        },
        { onConflict: 'device_hash' }
      )
      .then(() => {});
  }

  const okRes = NextResponse.json({
    ok: true,
    shopName: row.shop_name,
    passDays: row.pass_days || 15,
    passTier: row.pass_tier === 'pro' ? 'pro' : 'go',
    expiresAt: row.expires_at,
  });

  okRes.cookies.set(DEV_COOKIE_NAME, signCookiePayload(ctx.devId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 365 * 24 * 60 * 60,
  });
  okRes.cookies.set(CLAIMED_COOKIE_NAME, signCookiePayload('claimed_v1'), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 365 * 24 * 60 * 60,
  });
  return okRes;
}
