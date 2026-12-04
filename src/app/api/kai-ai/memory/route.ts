import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthenticatedKaiUser,
  getKaiAdminClient,
  loadUserMemoryFacts,
} from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Lightweight per-user KAI AI memory preferences & facts endpoint.
 */
export async function GET() {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const memory = await loadUserMemoryFacts(user.id, 150);
  return NextResponse.json(memory);
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = getKaiAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Storage unavailable' }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const current = await loadUserMemoryFacts(user.id, 150);
  let enabled = current.enabled;
  let facts = [...current.facts];

  if (typeof body?.enabled === 'boolean') {
    enabled = body.enabled;
  }

  if (typeof body?.addFact === 'string' && body.addFact.trim()) {
    const clean = body.addFact.replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!facts.some((f) => f.text.toLowerCase() === clean.toLowerCase())) {
      facts = [{ id: `mem-${Date.now()}`, text: clean, createdAt: new Date().toISOString() }, ...facts].slice(0, 150);
    }
  }

  if (typeof body?.removeFactId === 'string' && body.removeFactId) {
    facts = facts.filter((f) => f.id !== body.removeFactId);
  }

  await admin.from('kai_user_memory').upsert(
    {
      user_id: user.id,
      enabled,
      facts,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  return NextResponse.json({ enabled, facts });
}

export async function DELETE() {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = getKaiAdminClient();
  if (admin) {
    const current = await loadUserMemoryFacts(user.id);
    await admin.from('kai_user_memory').upsert(
      {
        user_id: user.id,
        enabled: current.enabled,
        facts: [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
  }

  return NextResponse.json({ ok: true, facts: [] });
}
