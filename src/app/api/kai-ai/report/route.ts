import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedKaiUser, getKaiAdminClient } from '@/lib/kai-ai/supabaseAdmin';
import { removeReportedCachedAnswer } from '@/lib/kai-ai/cacheEngine';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Stores user safety/quality flags for AI responses (required for Play Store compliance).
 */
export async function POST(request: NextRequest) {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const messageContent = String(body?.messageContent || '').trim().slice(0, 4000);
  const reason = String(body?.reason || 'inaccurate_or_unsafe').trim().slice(0, 120);
  const threadId = body?.threadId ? String(body.threadId).slice(0, 80) : null;

  if (!messageContent) {
    return NextResponse.json({ error: 'Missing message content' }, { status: 400 });
  }

  const admin = getKaiAdminClient();
  if (admin) {
    await admin.from('kai_reports').insert({
      user_id: user.id,
      thread_id: threadId,
      message_content: messageContent,
      reason,
    });
    void removeReportedCachedAnswer(messageContent);
  }

  return NextResponse.json({ ok: true });
}
