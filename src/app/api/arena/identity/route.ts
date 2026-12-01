import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
} from '@/lib/supabase/isConfigured';
import { DEFAULT_SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/serviceKey';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  getMasterControlSubkey,
  updateMasterControlSubkey,
} from '@/lib/admin/masterConfigStorage';
import { ensureBinaryUidForUser } from '@/lib/arena/binaryUid';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export interface StoredArenaIdentity {
  callsign: string;
  avatarId: string;
  customAvatarUrl?: string;
  binaryUid?: string;
  updatedAt: string;
}

const RESERVED_CALLSIGNS = new Set([
  'admin',
  'administrator',
  'kollabrix',
  'system',
  'support',
  'moderator',
  'mod',
  'superuser',
  'official',
  'bot',
  'arena',
  'colosseum',
  'guest',
]);

function isGuestUserId(userId?: string | null): boolean {
  if (!userId) return true;
  const trimmed = userId.trim();
  return !trimmed || trimmed.startsWith('guest-') || trimmed.startsWith('p-');
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    DEFAULT_SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY;
  return createClient(url, key, { auth: { persistSession: false } });
}

function extractAuthToken(request: NextRequest): string {
  const authHeader = request.headers.get('authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  try {
    const cookies = request.cookies.getAll();
    for (const c of cookies) {
      if (c.name.includes('-auth-token') || c.name.startsWith('sb-')) {
        try {
          const raw = decodeURIComponent(c.value);
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed[0]) return parsed[0];
          if (parsed?.access_token) return parsed.access_token;
        } catch {
          if (c.value && c.value.length > 40) return c.value;
        }
      }
    }
  } catch {}
  return '';
}

async function resolveAuthenticatedUserId(request: NextRequest, claimedUserId?: string): Promise<string | null> {
  const token = extractAuthToken(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

  if (token && isSupabaseConfigured()) {
    try {
      const authClient = createClient(url, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false },
      });
      const { data } = await authClient.auth.getUser(token);
      if (data?.user?.id) return data.user.id;
    } catch {}
  }

  if (isSupabaseConfigured()) {
    try {
      const ssrClient = createServerSupabaseClient();
      const { data } = await ssrClient.auth.getUser();
      if (data?.user?.id) return data.user.id;
    } catch {}
  }

  const cookieUserId = request.cookies.get('linkora_user_id')?.value;
  if (cookieUserId && !isGuestUserId(cookieUserId)) {
    return cookieUserId;
  }

  const headerUserId = request.headers.get('x-user-id');
  if (headerUserId && claimedUserId && headerUserId === claimedUserId && !isGuestUserId(headerUserId)) {
    return headerUserId;
  }

  return null;
}

async function checkCallsignAvailability(
  rawCallsign: string,
  userId?: string | null
): Promise<{ available: boolean; error?: string }> {
  const trimmed = rawCallsign.trim();
  if (trimmed.length < 3 || trimmed.length > 25) {
    return { available: false, error: 'Username must be between 3 and 25 characters.' };
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) {
    return {
      available: false,
      error: 'Only letters, numbers, underscores, hyphens and dots allowed.',
    };
  }

  const lower = trimmed.toLowerCase();
  if (RESERVED_CALLSIGNS.has(lower)) {
    return { available: false, error: 'This name is reserved by system administration.' };
  }

  const currentUid = !isGuestUserId(userId) ? userId!.trim() : '';

  // 1. Check uniqueness across claimed Arena identities
  const allIdentities = await getMasterControlSubkey<Record<string, StoredArenaIdentity>>(
    'arena_user_identities',
    {},
    true
  );

  const conflictingOwner = Object.entries(allIdentities).find(
    ([ownerId, entry]) =>
      ownerId !== currentUid && entry?.callsign && entry.callsign.toLowerCase() === lower
  );

  if (conflictingOwner) {
    return {
      available: false,
      error: 'This username is already taken by another user.',
    };
  }

  // 2. Check uniqueness across Kollabrix profiles table
  if (isSupabaseConfigured()) {
    const supabase = getAdminClient();
    let userQuery = supabase.from('profiles').select('user_id').ilike('username', trimmed).limit(1);
    if (currentUid) userQuery = userQuery.neq('user_id', currentUid);
    const { data: conflictUser } = await userQuery.maybeSingle();

    if (conflictUser) {
      return {
        available: false,
        error: 'This username is already taken by another user.',
      };
    }

    let displayQuery = supabase
      .from('profiles')
      .select('user_id')
      .ilike('display_name', trimmed)
      .limit(1);
    if (currentUid) displayQuery = displayQuery.neq('user_id', currentUid);
    const { data: conflictDisplay } = await displayQuery.maybeSingle();

    if (conflictDisplay) {
      return {
        available: false,
        error: 'This username is already taken by another user.',
      };
    }
  }

  return { available: true };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId')?.trim();
    const callsign = searchParams.get('callsign')?.trim();

    if (callsign !== undefined && callsign !== '') {
      const check = await checkCallsignAvailability(callsign, userId);
      return NextResponse.json(
        { success: true, available: check.available, error: check.error || null },
        { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
      );
    }

    if (isGuestUserId(userId)) {
      return NextResponse.json({ success: true, identity: null, binaryUid: '', guest: true });
    }

    const binaryUid = await ensureBinaryUidForUser(userId!);
    const allIdentities = await getMasterControlSubkey<Record<string, StoredArenaIdentity>>(
      'arena_user_identities',
      {},
      true
    );

    const existing = allIdentities[userId!] || null;
    return NextResponse.json(
      {
        success: true,
        identity: existing ? { ...existing, binaryUid: existing.binaryUid || binaryUid } : null,
        binaryUid,
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to read identity' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const userId = String(body?.userId || '').trim();
    const rawCallsign = String(body?.callsign || '').trim();
    const avatarId = String(body?.avatarId || 'walker').trim() || 'walker';
    const rawCustomUrl =
      typeof body?.customAvatarUrl === 'string' ? body.customAvatarUrl.trim() : '';
    const customAvatarUrl =
      (rawCustomUrl.startsWith('data:image/') || rawCustomUrl.startsWith('https://')) &&
      rawCustomUrl.length <= 200000
        ? rawCustomUrl
        : '';

    if (isGuestUserId(userId)) {
      return NextResponse.json(
        { success: false, error: 'Please sign in to claim a unique Arena name and save your stats.' },
        { status: 401 }
      );
    }

    const authUserId = await resolveAuthenticatedUserId(request, userId);
    if (!authUserId || authUserId !== userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Please sign in with your account to save identity.' },
        { status: 401 }
      );
    }

    const check = await checkCallsignAvailability(rawCallsign, userId);
    if (!check.available) {
      const isFormatErr =
        check.error?.includes('between 3 and 25') || check.error?.includes('Only letters');
      return NextResponse.json(
        {
          success: false,
          code: isFormatErr ? 'INVALID_CALLSIGN' : 'CALLSIGN_TAKEN',
          error: check.error || 'This name is already taken by another user.',
        },
        { status: isFormatErr ? 400 : 409 }
      );
    }

    const allIdentities = await getMasterControlSubkey<Record<string, StoredArenaIdentity>>(
      'arena_user_identities',
      {},
      true
    );

    const existingBinaryUid =
      allIdentities[userId]?.binaryUid || (await ensureBinaryUidForUser(userId));

    const identity: StoredArenaIdentity = {
      callsign: rawCallsign,
      avatarId,
      customAvatarUrl:
        body?.customAvatarUrl === undefined
          ? allIdentities[userId]?.customAvatarUrl || ''
          : customAvatarUrl,
      binaryUid: existingBinaryUid,
      updatedAt: new Date().toISOString(),
    };

    const nextAll = {
      ...allIdentities,
      [userId]: identity,
    };

    const saveRes = await updateMasterControlSubkey('arena_user_identities', nextAll);
    if (!saveRes.success) {
      return NextResponse.json(
        { success: false, error: saveRes.error || 'Failed to persist Arena identity.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, identity });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save Arena identity.' },
      { status: 500 }
    );
  }
}
