import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthenticatedKaiUser,
  getKaiAdminClient,
  getKaiDailyUsage,
} from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Cloud-synced KAI AI chat threads CRUD (isolated per authenticated user).
 */
export async function GET() {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = getKaiAdminClient();
  const usage = await getKaiDailyUsage(user.id, user.created_at);
  if (!admin) {
    return NextResponse.json({ threads: [], usage });
  }

  try {
    const { data, error } = await admin
      .from('kai_threads')
      .select('id, title, mode, pinned, messages, updated_at')
      .eq('user_id', user.id)
      .order('pinned', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(40);

    if (error) {
      return NextResponse.json({ threads: [], usage });
    }

    const threads = (data || []).map((row) => ({
      id: row.id,
      title: row.title,
      mode: row.mode,
      pinned: Boolean(row.pinned),
      messages: Array.isArray(row.messages) ? row.messages : [],
      updatedAt: row.updated_at,
    }));

    return NextResponse.json({ threads, usage });
  } catch {
    return NextResponse.json({ threads: [], usage });
  }
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const id = String(body?.id || '').trim();
  const title = String(body?.title || 'New Chat').trim().slice(0, 80);
  const mode = String(body?.mode || 'ask').trim();
  const pinned = Boolean(body?.pinned);
  const messages = Array.isArray(body?.messages) ? body.messages.slice(-40) : [];

  if (!id) {
    return NextResponse.json({ error: 'Missing thread id' }, { status: 400 });
  }

  const admin = getKaiAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: true, synced: false });
  }

  try {
    const { data: existing } = await admin
      .from('kai_threads')
      .select('user_id')
      .eq('id', id)
      .maybeSingle();

    if (existing) {
      if (existing.user_id !== user.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      await admin
        .from('kai_threads')
        .update({
          title: title || 'New Chat',
          mode,
          pinned,
          messages,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('user_id', user.id);
    } else {
      await admin.from('kai_threads').insert({
        id,
        user_id: user.id,
        title: title || 'New Chat',
        mode,
        pinned,
        messages,
        updated_at: new Date().toISOString(),
      });
    }
    return NextResponse.json({ ok: true, synced: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const id = String(body?.id || '').trim();
  if (!id) {
    return NextResponse.json({ error: 'Missing thread id' }, { status: 400 });
  }

  const updates: Record<string, any> = {};
  if (typeof body?.title === 'string' && body.title.trim()) {
    updates.title = body.title.trim().slice(0, 80);
  }
  if (typeof body?.pinned === 'boolean') {
    updates.pinned = body.pinned;
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  }

  const admin = getKaiAdminClient();
  if (!admin) return NextResponse.json({ ok: true });

  await admin.from('kai_threads').update(updates).eq('id', id).eq('user_id', user.id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get('id') || '').trim();
  if (!id) {
    return NextResponse.json({ error: 'Missing thread id' }, { status: 400 });
  }

  const admin = getKaiAdminClient();
  if (admin) {
    await admin.from('kai_threads').delete().eq('id', id).eq('user_id', user.id);
  }
  return NextResponse.json({ ok: true });
}
