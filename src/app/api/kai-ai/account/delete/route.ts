import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedKaiUser, getKaiAdminClient } from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Permanently deletes the signed-in user's KAI AI data and optionally their auth account.
 */
export async function POST(request: NextRequest) {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (String(body?.confirm || '').trim().toUpperCase() !== 'DELETE') {
    return NextResponse.json({ error: 'Please type DELETE to confirm.' }, { status: 400 });
  }

  const admin = getKaiAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Account service unavailable.' }, { status: 503 });
  }

  await admin.from('kai_threads').delete().eq('user_id', user.id);
  await admin.from('kai_user_memory').delete().eq('user_id', user.id);
  await admin.from('kai_daily_usage').delete().eq('user_id', user.id);

  const scope = body?.scope === 'data_only' ? 'data_only' : 'full_account';
  if (scope === 'full_account') {
    await admin.auth.admin.deleteUser(user.id).catch(() => {});
  }

  const res = NextResponse.json({ ok: true, scope });
  res.cookies.set('linkora_user_session', '', { path: '/', maxAge: 0 });
  res.cookies.set('linkora_user_id', '', { path: '/', maxAge: 0 });
  res.cookies.set('linkora_user_email', '', { path: '/', maxAge: 0 });
  return res;
}
