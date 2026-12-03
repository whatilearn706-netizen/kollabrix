import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
} from '@/lib/supabase/isConfigured';
import { DEFAULT_SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/serviceKey';
import {
  getMasterControlSubkey,
  updateMasterControlSubkey,
} from '@/lib/admin/masterConfigStorage';
import { ensureBinaryUidForUser } from '@/lib/arena/binaryUid';
import type { UserArenaStats } from '@/app/api/arena/rating/route';
import type { StoredArenaIdentity } from '@/app/api/arena/identity/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export type PresenceStatus = 'online' | 'in_lobby' | 'in_match' | 'offline';

export interface FriendRequestEntry {
  fromUserId: string;
  createdAt: string;
}

export interface LobbyInviteEntry {
  inviteId: string;
  fromUserId: string;
  fromName: string;
  fromAvatarId: string;
  fromElo: number;
  toUserId: string;
  mode: string;
  stack: string;
  roomCode?: string;
  status: 'pending' | 'accepted' | 'declined';
  guestName?: string;
  guestAvatarId?: string;
  guestElo?: number;
  guestReady?: boolean;
  createdAt: number;
  expiresAt: number;
}

interface UserPresence {
  status: PresenceStatus;
  name?: string;
  avatarId?: string;
  elo?: number;
  college?: string;
  matchStartedAt?: number;
  updatedAt: number;
}

interface SocialGraphState {
  friendships: Record<string, string[]>;
  requests: Record<string, FriendRequestEntry[]>;
  invites: LobbyInviteEntry[];
  reservations: Record<string, Array<{ fromUserId: string; fromName: string; createdAt: number }>>;
  presence: Record<string, UserPresence>;
}

const DEFAULT_GRAPH: SocialGraphState = {
  friendships: {},
  requests: {},
  invites: [],
  reservations: {},
  presence: {},
};

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    DEFAULT_SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY;
  return createClient(url, key, { auth: { persistSession: false } });
}

function isSyntheticUserId(userId: string): boolean {
  return (
    userId.startsWith('usr_seed_') ||
    userId.startsWith('usr_') ||
    userId.startsWith('guest-') ||
    userId.startsWith('p-')
  );
}

function myFriendIdsRaw(graph: SocialGraphState, userId: string): string[] {
  return userId && Array.isArray(graph.friendships[userId]) ? graph.friendships[userId] : [];
}

function resolveLiveStatus(p?: UserPresence): { status: PresenceStatus; matchMinutes: number } {
  if (!p || !p.updatedAt) return { status: 'offline', matchMinutes: 0 };
  const ageMs = Date.now() - p.updatedAt;
  if (p.status === 'in_match' && ageMs < 120_000) {
    const mins = Math.max(1, Math.floor((Date.now() - (p.matchStartedAt || p.updatedAt)) / 60_000));
    return { status: 'in_match', matchMinutes: mins };
  }
  if ((p.status === 'online' || p.status === 'in_lobby') && ageMs < 60_000) {
    return { status: p.status, matchMinutes: 0 };
  }
  return { status: 'offline', matchMinutes: 0 };
}

const STATUS_WEIGHT: Record<PresenceStatus, number> = {
  online: 0,
  in_lobby: 1,
  in_match: 2,
  offline: 3,
};

export async function GET(request: NextRequest) {
  try {
    const { resolveVerifiedSupabaseUser } = await import('@/lib/security/serverAuth');
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const userId = user.id;
    const q = (searchParams.get('q') || '').trim().toLowerCase();

    const [assignedUid, graphRaw, allRatings, allIdentitiesRaw] = await Promise.all([
      userId ? ensureBinaryUidForUser(userId) : Promise.resolve(''),
      getMasterControlSubkey<SocialGraphState>('arena_social_graph_v1', DEFAULT_GRAPH, true),
      getMasterControlSubkey<Record<string, UserArenaStats>>('arena_user_ratings', {}, true),
      getMasterControlSubkey<Record<string, StoredArenaIdentity>>('arena_user_identities', {}, true),
    ]);
    let allIdentities = allIdentitiesRaw;

    const graph: SocialGraphState = {
      friendships: graphRaw?.friendships || {},
      requests: graphRaw?.requests || {},
      invites: Array.isArray(graphRaw?.invites) ? graphRaw.invites : [],
      reservations: graphRaw?.reservations || {},
      presence: graphRaw?.presence || {},
    };

    let profiles: Array<{
      user_id: string;
      username?: string | null;
      display_name?: string | null;
      college?: string | null;
      role?: string | null;
      is_suspended?: boolean | null;
      status?: string | null;
    }> = [];

    if (isSupabaseConfigured()) {
      const supabase = getAdminClient();
      const { data } = await supabase
        .from('profiles')
        .select('user_id, username, display_name, college, role, is_suspended, status')
        .or('is_suspended.is.null,is_suspended.eq.false')
        .limit(120);
      if (Array.isArray(data)) profiles = data;
    }

    const profileMap = new Map<string, (typeof profiles)[number]>();
    for (const p of profiles) {
      if (p.user_id && !p.is_suspended && p.status !== 'suspended' && p.role !== 'faculty') {
        profileMap.set(p.user_id, p);
      }
    }

    // Ensure active candidates & friends without a binaryUid yet get sequential binary IDs starting at "1"
    const allNeededUids = new Set<string>([
      ...(userId ? [userId] : []),
      ...myFriendIdsRaw(graph, userId),
    ]);
    for (const p of profiles) {
      if (p.user_id && !p.is_suspended && p.status !== 'suspended' && p.role !== 'faculty' && !isSyntheticUserId(p.user_id)) {
        allNeededUids.add(p.user_id);
      }
    }
    for (const uid of Object.keys(graph.presence)) {
      if (!isSyntheticUserId(uid)) allNeededUids.add(uid);
    }

    let assignedAny = false;
    for (const uid of Array.from(allNeededUids)) {
      if (!allIdentities[uid]?.binaryUid) {
        await ensureBinaryUidForUser(uid);
        assignedAny = true;
      }
    }
    if (assignedAny) {
      allIdentities = await getMasterControlSubkey<Record<string, StoredArenaIdentity>>(
        'arena_user_identities',
        {},
        true
      );
    }

    const buildUserCard = (uid: string) => {
      const p = profileMap.get(uid);
      const idn = allIdentities[uid];
      const rat = allRatings[uid];
      const pres = graph.presence[uid];
      const live = resolveLiveStatus(pres);
      const name = (idn?.callsign || pres?.name || p?.display_name || p?.username || 'Contender').trim();
      const college = (pres?.college || p?.college || 'Kollabrix').trim();
      const elo = typeof rat?.elo === 'number' ? rat.elo : pres?.elo || 1200;
      const avatarId = idn?.avatarId || pres?.avatarId || 'walker';
      const binaryUid = idn?.binaryUid || '';
      return {
        userId: uid,
        binaryUid,
        name,
        college,
        elo,
        avatarId,
        status: live.status,
        matchMinutes: live.matchMinutes,
      };
    };

    const myFriendIds = userId ? graph.friendships[userId] || [] : [];
    const friendSet = new Set(myFriendIds);

    const friends = myFriendIds
      .map(buildUserCard)
      .sort((a, b) => STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status] || b.elo - a.elo);

    const incomingRequests = (userId ? graph.requests[userId] || [] : []).map((req) => ({
      ...buildUserCard(req.fromUserId),
      createdAt: req.createdAt,
    }));

    // Build searchable / recommended contenders (excluding self and existing friends)
    const candidateIds = new Set<string>();
    for (const p of profiles) {
      if (p.user_id && p.user_id !== userId && !friendSet.has(p.user_id) && !isSyntheticUserId(p.user_id)) {
        candidateIds.add(p.user_id);
      }
    }
    for (const uid of Object.keys(graph.presence)) {
      if (uid !== userId && !friendSet.has(uid) && !isSyntheticUserId(uid)) {
        candidateIds.add(uid);
      }
    }

    const recommended = Array.from(candidateIds)
      .map((uid) => {
        const card = buildUserCard(uid);
        const pendingOutgoing = (graph.requests[uid] || []).some((r) => r.fromUserId === userId);
        return { ...card, pendingOutgoing };
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.binaryUid === q ||
          c.binaryUid.includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.userId.toLowerCase().includes(q) ||
          c.college.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status] || b.elo - a.elo)
      .slice(0, 12);

    const now = Date.now();
    const incomingInvites = graph.invites.filter(
      (inv) => inv.toUserId === userId && inv.status === 'pending' && inv.expiresAt > now
    );
    const outgoingInvite =
      graph.invites.find(
        (inv) => inv.fromUserId === userId && inv.expiresAt > now && inv.status !== 'declined'
      ) || null;
    const joinedInvite =
      graph.invites.find(
        (inv) => inv.toUserId === userId && inv.status === 'accepted' && inv.expiresAt > now
      ) || null;

    const reservations = (userId ? graph.reservations[userId] || [] : []).filter(
      (r) => now - r.createdAt < 300_000
    );

    return NextResponse.json(
      {
        success: true,
        myBinaryUid: assignedUid || allIdentities[userId]?.binaryUid || '',
        friends,
        requests: incomingRequests,
        recommended,
        invites: incomingInvites,
        outgoingInvite,
        joinedInvite,
        reservations,
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load social graph' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { resolveVerifiedSupabaseUser } = await import('@/lib/security/serverAuth');
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const action = String(body?.action || '').trim();
    const reqUserId = String(body?.userId || '').trim();
    if (reqUserId && reqUserId !== user.id) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }
    const userId = user.id;

    const graphRaw = await getMasterControlSubkey<SocialGraphState>(
      'arena_social_graph_v1',
      DEFAULT_GRAPH,
      true
    );
    const graph: SocialGraphState = {
      friendships: { ...(graphRaw?.friendships || {}) },
      requests: { ...(graphRaw?.requests || {}) },
      invites: Array.isArray(graphRaw?.invites) ? [...graphRaw.invites] : [],
      reservations: { ...(graphRaw?.reservations || {}) },
      presence: { ...(graphRaw?.presence || {}) },
    };

    const now = Date.now();
    // Prune expired invites (> 2 mins past expiry)
    graph.invites = graph.invites.filter((inv) => inv.expiresAt + 120_000 > now);

    if (action === 'heartbeat') {
      const status = (['online', 'in_lobby', 'in_match'].includes(body?.status)
        ? body.status
        : 'online') as PresenceStatus;
      graph.presence[userId] = {
        status,
        name: body?.name ? String(body.name) : graph.presence[userId]?.name,
        avatarId: body?.avatarId ? String(body.avatarId) : graph.presence[userId]?.avatarId,
        elo: typeof body?.elo === 'number' ? body.elo : graph.presence[userId]?.elo,
        college: body?.college ? String(body.college) : graph.presence[userId]?.college,
        matchStartedAt:
          status === 'in_match'
            ? graph.presence[userId]?.matchStartedAt || now
            : undefined,
        updatedAt: now,
      };
      await updateMasterControlSubkey('arena_social_graph_v1', graph);
      return NextResponse.json({ success: true });
    }

    if (action === 'send_request') {
      const targetUserId = String(body?.targetUserId || '').trim();
      if (!targetUserId || targetUserId === userId) {
        return NextResponse.json({ success: false, error: 'Invalid target user' }, { status: 400 });
      }
      const existingFriends = graph.friendships[userId] || [];
      if (existingFriends.includes(targetUserId)) {
        return NextResponse.json({ success: true, alreadyFriends: true });
      }
      const targetReqs = graph.requests[targetUserId] || [];
      if (!targetReqs.some((r) => r.fromUserId === userId)) {
        graph.requests[targetUserId] = [
          { fromUserId: userId, createdAt: new Date().toISOString() },
          ...targetReqs,
        ];
      }
      await updateMasterControlSubkey('arena_social_graph_v1', graph);
      return NextResponse.json({ success: true });
    }

    if (action === 'accept_request') {
      const fromUserId = String(body?.fromUserId || '').trim();
      if (!fromUserId) {
        return NextResponse.json({ success: false, error: 'Missing fromUserId' }, { status: 400 });
      }
      graph.requests[userId] = (graph.requests[userId] || []).filter(
        (r) => r.fromUserId !== fromUserId
      );
      const myList = new Set(graph.friendships[userId] || []);
      myList.add(fromUserId);
      graph.friendships[userId] = Array.from(myList);

      const theirList = new Set(graph.friendships[fromUserId] || []);
      theirList.add(userId);
      graph.friendships[fromUserId] = Array.from(theirList);

      await updateMasterControlSubkey('arena_social_graph_v1', graph);
      return NextResponse.json({ success: true });
    }

    if (action === 'decline_request') {
      const fromUserId = String(body?.fromUserId || '').trim();
      graph.requests[userId] = (graph.requests[userId] || []).filter(
        (r) => r.fromUserId !== fromUserId
      );
      await updateMasterControlSubkey('arena_social_graph_v1', graph);
      return NextResponse.json({ success: true });
    }

    if (action === 'send_invite') {
      const targetUserId = String(body?.targetUserId || '').trim();
      if (!targetUserId || targetUserId === userId) {
        return NextResponse.json({ success: false, error: 'Invalid invite target' }, { status: 400 });
      }
      // Replace any previous invite from this host
      graph.invites = graph.invites.filter((i) => i.fromUserId !== userId);
      const invite: LobbyInviteEntry = {
        inviteId: `inv_${now}_${Math.random().toString(36).slice(2, 7)}`,
        fromUserId: userId,
        fromName: String(body?.hostName || 'Challenger'),
        fromAvatarId: String(body?.hostAvatarId || 'walker'),
        fromElo: Number(body?.hostElo || 1200),
        toUserId: targetUserId,
        mode: String(body?.mode || 'blitz'),
        stack: String(body?.stack || 'python'),
        roomCode: body?.roomCode ? String(body.roomCode) : undefined,
        status: 'pending',
        createdAt: now,
        expiresAt: now + 35_000,
      };
      graph.invites.push(invite);
      await updateMasterControlSubkey('arena_social_graph_v1', graph);
      return NextResponse.json({ success: true, invite });
    }

    if (action === 'respond_invite') {
      const inviteId = String(body?.inviteId || '').trim();
      const accept = Boolean(body?.accept);
      const idx = graph.invites.findIndex((i) => i.inviteId === inviteId && i.toUserId === userId);
      if (idx === -1) {
        return NextResponse.json({ success: false, error: 'Invite expired or not found' }, { status: 404 });
      }
      graph.invites[idx] = {
        ...graph.invites[idx],
        status: accept ? 'accepted' : 'declined',
        guestName: body?.guestName ? String(body.guestName) : undefined,
        guestAvatarId: body?.guestAvatarId ? String(body.guestAvatarId) : undefined,
        guestElo: typeof body?.guestElo === 'number' ? body.guestElo : undefined,
        guestReady: accept ? false : undefined,
        expiresAt: accept ? now + 300_000 : now,
      };
      await updateMasterControlSubkey('arena_social_graph_v1', graph);
      return NextResponse.json({ success: true, invite: graph.invites[idx] });
    }

    if (action === 'set_ready') {
      const inviteId = String(body?.inviteId || '').trim();
      const ready = Boolean(body?.ready);
      const idx = graph.invites.findIndex((i) => i.inviteId === inviteId && i.toUserId === userId);
      if (idx !== -1) {
        graph.invites[idx] = { ...graph.invites[idx], guestReady: ready };
        await updateMasterControlSubkey('arena_social_graph_v1', graph);
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'start_friend_match') {
      const targetUserId = String(body?.targetUserId || '').trim();
      const roomCode = String(body?.roomCode || '').trim().toUpperCase();
      if (roomCode) {
        const idx = graph.invites.findIndex(
          (i) => i.fromUserId === userId && (!targetUserId || i.toUserId === targetUserId)
        );
        if (idx !== -1) {
          graph.invites[idx] = { ...graph.invites[idx], roomCode, expiresAt: now + 300_000 };
          await updateMasterControlSubkey('arena_social_graph_v1', graph);
        }
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'leave_lobby') {
      const inviteId = String(body?.inviteId || '').trim();
      const partnerUserId = String(body?.partnerUserId || '').trim();
      graph.invites = graph.invites.filter((i) => {
        if (inviteId && i.inviteId === inviteId) return false;
        if (
          partnerUserId &&
          ((i.fromUserId === userId && i.toUserId === partnerUserId) ||
            (i.toUserId === userId && i.fromUserId === partnerUserId))
        ) {
          return false;
        }
        if (!inviteId && !partnerUserId && (i.fromUserId === userId || i.toUserId === userId)) {
          return false;
        }
        return true;
      });
      await updateMasterControlSubkey('arena_social_graph_v1', graph);
      return NextResponse.json({ success: true });
    }

    if (action === 'reserve_friend') {
      const targetUserId = String(body?.targetUserId || '').trim();
      const fromName = String(body?.fromName || 'A friend');
      if (targetUserId) {
        const list = graph.reservations[targetUserId] || [];
        graph.reservations[targetUserId] = [
          { fromUserId: userId, fromName, createdAt: now },
          ...list.filter((r) => r.fromUserId !== userId),
        ];
        await updateMasterControlSubkey('arena_social_graph_v1', graph);
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Social action failed' },
      { status: 500 }
    );
  }
}
