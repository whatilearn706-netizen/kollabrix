import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export interface RibbonProjectMember {
  userId: string;
  name: string;
  avatarUrl: string | null;
}

export interface RibbonProjectMembersInfo {
  members: RibbonProjectMember[];
  currentCount: number;
  maxCount: number | null;
}

/**
 * Returns real project owners & joined members from Supabase for each featured ribbon project.
 * Never fabricates placeholder teammates.
 */
export async function GET(request: NextRequest) {
  const byProject: Record<string, RibbonProjectMembersInfo> = {};

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ success: true, byProject });
  }

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      '';

    const client = createSupabaseClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });

    const idsParam = request.nextUrl.searchParams.get('ids') || '';
    const titlesParam = request.nextUrl.searchParams.get('titles') || '';
    const requestedIds = idsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const requestedTitles = titlesParam
      .split('||')
      .map((s) => s.trim())
      .filter(Boolean);

    let projectsQuery = client
      .from('projects')
      .select(
        `
        id,
        title,
        owner_id,
        current_team_size,
        max_team_size,
        owner:profiles!projects_owner_id_fkey(
          user_id,
          display_name,
          username,
          avatar_url
        )
      `
      )
      .limit(30);

    if (requestedIds.length > 0 && requestedTitles.length > 0) {
      const idFilter = requestedIds.map((id) => `id.eq.${id}`).join(',');
      const titleFilter = requestedTitles.map((t) => `title.ilike.${t}`).join(',');
      projectsQuery = projectsQuery.or(`${idFilter},${titleFilter}`);
    }

    const { data: projectRows } = await projectsQuery;
    const rows = Array.isArray(projectRows) ? projectRows : [];
    const realProjectIds = rows.map((r: any) => r.id).filter(Boolean);

    const membersByProjectId: Record<string, RibbonProjectMember[]> = {};

    if (realProjectIds.length > 0) {
      const { data: memberRows } = await client
        .from('project_members')
        .select(
          `
          project_id,
          user_id,
          profile:profiles!project_members_user_id_fkey(
            user_id,
            display_name,
            username,
            avatar_url
          )
        `
        )
        .in('project_id', realProjectIds);

      if (Array.isArray(memberRows)) {
        for (const m of memberRows as any[]) {
          const pid = m.project_id;
          const prof = Array.isArray(m.profile) ? m.profile[0] : m.profile;
          if (!pid) continue;
          if (!membersByProjectId[pid]) membersByProjectId[pid] = [];
          const uid = prof?.user_id || m.user_id;
          if (!uid || membersByProjectId[pid].some((x) => x.userId === uid)) continue;
          membersByProjectId[pid].push({
            userId: uid,
            name: prof?.display_name || prof?.username || 'Builder',
            avatarUrl: prof?.avatar_url || null,
          });
        }
      }
    }

    for (const p of rows as any[]) {
      const list = [...(membersByProjectId[p.id] || [])];
      const ownerProf = Array.isArray(p.owner) ? p.owner[0] : p.owner;
      const ownerId = ownerProf?.user_id || p.owner_id;
      if (ownerId && !list.some((x) => x.userId === ownerId)) {
        list.unshift({
          userId: ownerId,
          name: ownerProf?.display_name || ownerProf?.username || 'Lead',
          avatarUrl: ownerProf?.avatar_url || null,
        });
      }

      const info: RibbonProjectMembersInfo = {
        members: list,
        currentCount: list.length || Number(p.current_team_size) || 0,
        maxCount: p.max_team_size ? Number(p.max_team_size) : null,
      };

      if (p.id) byProject[p.id] = info;
      if (p.title) byProject[String(p.title).toLowerCase()] = info;
    }

    return NextResponse.json(
      { success: true, byProject },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.warn('Ribbon members fetch error:', err);
    return NextResponse.json({ success: true, byProject });
  }
}
