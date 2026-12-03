import { NextRequest, NextResponse } from 'next/server';
import { getStrictServiceClient, resolveVerifiedSupabaseUser } from '@/lib/security/serverAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getAdminClient() {
  return getStrictServiceClient();
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required to delete this team.' }, { status: 401 });
    }
    const userId = user.id;

    const body = await request.json();
    const { hackathonId, teamId } = body;

    if (!hackathonId || !teamId) {
      return NextResponse.json({ error: 'Hackathon ID and Team ID are required.' }, { status: 400 });
    }

    const admin = getAdminClient();
    if (!admin) {
      return NextResponse.json({ error: 'Database unavailable.' }, { status: 503 });
    }

    // 0. Authorization Enforcement: Verify caller is the team leader or event organizer
    const { data: teamData } = await admin
      .from('hackathon_teams')
      .select('leader_id, hackathon_id')
      .eq('id', teamId)
      .maybeSingle();

    if (!teamData) {
      return NextResponse.json({ error: 'Team not found.' }, { status: 404 });
    }

    const { data: hackathonData } = await admin
      .from('hackathons')
      .select('organizer_id')
      .eq('id', hackathonId)
      .maybeSingle();

    const isLeader = teamData.leader_id === userId;
    const isOrganizer = hackathonData?.organizer_id === userId;

    if (!isLeader && !isOrganizer) {
      return NextResponse.json(
        { error: 'Unauthorized: Only the team leader or event organizer can delete this team.' },
        { status: 403 }
      );
    }

    // 1. Delete all team submissions
    try {
      await admin.from('hackathon_submissions').delete().eq('team_id', teamId);
    } catch (e) {
      console.warn('Submissions deletion warning:', e);
    }

    // 2. Delete all team members
    try {
      await admin.from('hackathon_team_members').delete().eq('team_id', teamId);
    } catch (e) {
      console.warn('Team members deletion warning:', e);
    }

    // 3. Delete the team itself
    const { error: deleteTeamErr } = await admin.from('hackathon_teams').delete().eq('id', teamId);
    if (deleteTeamErr) {
      console.warn('Hackathon team delete warning:', deleteTeamErr.message);
    }

    // 4. Also clean up any mirror project in projects table
    try {
      await admin.from('project_members').delete().eq('project_id', teamId);
      await admin.from('projects').delete().eq('id', teamId);
    } catch (e) {
      console.warn('Project mirror delete notice:', e);
    }

    return NextResponse.json({ success: true, message: 'Team successfully removed from hackathon.' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error removing team.' }, { status: 500 });
  }
}
