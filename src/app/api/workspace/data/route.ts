import { NextRequest, NextResponse } from 'next/server';
import { checkIpRateLimit, getClientIp } from '@/lib/security/ipRateLimit';
import { getStrictServiceClient, resolveVerifiedSupabaseUser } from '@/lib/security/serverAuth';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

/** Service-role client for reading data */
function getServiceClient() {
  return getStrictServiceClient();
}

/**
 * Verify the caller's Supabase identity via Bearer token or SSR cookies.
 */
async function getAuthenticatedUserId(request: NextRequest): Promise<string | null> {
  const { user } = await resolveVerifiedSupabaseUser(request);
  return user?.id ?? null;
}

/**
 * Check whether the given userId is the owner or a member of the project.
 * Always fails closed when database/records cannot be verified.
 */
async function isProjectMember(projectId: string, userId: string): Promise<boolean> {
  try {
    const client = getServiceClient();
    if (!client) return false;

    const [{ data: project, error: projErr }, { data: memberRow }] = await Promise.all([
      client.from('projects').select('owner_id, members').eq('id', projectId).maybeSingle(),
      client
        .from('project_members')
        .select('user_id')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

    if (projErr || !project) {
      return false;
    }

    if (project.owner_id === userId || Boolean(memberRow)) return true;

    const members: any[] = Array.isArray(project.members) ? project.members : [];
    return members.some((m) => (typeof m === 'string' ? m === userId : m?.user_id === userId));
  } catch {
    return false;
  }
}

// ── GET: Read workspace data — requires valid session ──────────────────────────
export async function GET(request: NextRequest) {
  // Auth gate
  const userId = await getAuthenticatedUserId(request);
  if (!userId) {
    return NextResponse.json(
      { error: 'Authentication required to access workspace data.' },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get('projectId')?.trim();

  if (!projectId || !/^[a-zA-Z0-9_\-\.]{1,64}$/.test(projectId)) {
    return NextResponse.json({ error: 'Invalid or missing projectId' }, { status: 400 });
  }

  // Membership check
  const isMember = await isProjectMember(projectId, userId);
  if (!isMember) {
    return NextResponse.json(
      { error: 'Access denied: you are not a member of this project.' },
      { status: 403 }
    );
  }

  const settingKey = `workspace_data_${projectId}`;

  if (isSupabaseConfigured()) {
    try {
      const client = getServiceClient();
      if (!client) {
        return NextResponse.json(
          { error: 'Database service unavailable.' },
          { status: 503 }
        );
      }
      const { data: row } = await client
        .from('platform_settings')
        .select('value, updated_at')
        .eq('key', settingKey)
        .maybeSingle();

      if (row?.value) {
        return NextResponse.json({
          success: true,
          fromDb: true,
          data: row.value,
          updatedAt: row.updated_at,
        });
      }
    } catch (err: any) {
      console.warn('Could not read workspace data from Supabase:', err.message);
    }
  }

  return NextResponse.json({
    success: true,
    fromDb: false,
    data: null,
  });
}

// ── POST: Write workspace data — requires valid session + rate limit ───────────
export async function POST(request: NextRequest) {
  try {
    // Auth gate
    const userId = await getAuthenticatedUserId(request);
    if (!userId) {
      return NextResponse.json(
        { error: 'Authentication required to save workspace data.' },
        { status: 401 }
      );
    }

    // Rate limit: max 120 writes per user per minute (keyed by userId, collegiate NAT friendly)
    const rateCheck = checkIpRateLimit(`workspace-write:${userId}`, 120, 60 * 1000, 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many workspace save requests. Please slow down.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { projectId, data } = body;

    if (!projectId || typeof projectId !== 'string' || !/^[a-zA-Z0-9_\-\.]{1,64}$/.test(projectId.trim())) {
      return NextResponse.json({ error: 'Invalid projectId format' }, { status: 400 });
    }

    if (!data || typeof data !== 'object') {
      return NextResponse.json({ error: 'Missing or invalid data payload' }, { status: 400 });
    }

    // Security Defense: Limit payload size to 300KB to prevent storage exhaustion attacks
    const payloadStr = JSON.stringify(data);
    if (payloadStr.length > 300000) {
      return NextResponse.json({ error: 'Payload exceeds maximum allowed limit of 300KB' }, { status: 413 });
    }

    // Membership check — only project members can overwrite workspace data
    const isMember = await isProjectMember(projectId.trim(), userId);
    if (!isMember) {
      return NextResponse.json(
        { error: 'Access denied: you are not a member of this project.' },
        { status: 403 }
      );
    }

    const settingKey = `workspace_data_${projectId.trim()}`;
    let savedToDb = false;

    if (isSupabaseConfigured()) {
      try {
        const client = getServiceClient();
        if (!client) {
          return NextResponse.json(
            { error: 'Database service unavailable.' },
            { status: 503 }
          );
        }
        const { error } = await client.from('platform_settings').upsert({
          key: settingKey,
          value: data,
          updated_at: new Date().toISOString(),
        });

        if (!error) {
          savedToDb = true;
        } else {
          console.warn('Supabase upsert error in workspace/data:', error.message);
        }
      } catch (err: any) {
        console.warn('Exception during workspace data save:', err.message);
      }
    }

    return NextResponse.json({
      success: true,
      savedToDb,
      savedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to save workspace data' }, { status: 500 });
  }
}
