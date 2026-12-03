import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { hashHackathonPassword } from '@/lib/security/hackathonSecurity';
import {
  getStrictServiceClient,
  isVerifiedFacultyUser,
  resolveVerifiedSupabaseUser,
} from '@/lib/security/serverAuth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(request);
    const client = getStrictServiceClient();

    const body = await request.json();
    const { hackathonId, newPassword, isJoinActive, resultsPublished, status } = body;

    if (!user || !hackathonId) {
      return NextResponse.json(
        { error: 'Authentication required: You must be signed in to modify hackathon settings.' },
        { status: 401 }
      );
    }

    if (!isSupabaseConfigured() || !client) {
      return NextResponse.json({ error: 'Database unavailable.' }, { status: 503 });
    }

    // 1. Verify caller owns the hackathon or is verified faculty/admin
    const { data: hackathon, error: fetchErr } = await client
      .from('hackathons')
      .select('id, creator_id')
      .eq('id', hackathonId)
      .single();

    const isOwner = Boolean(hackathon && hackathon.creator_id === user.id);
    const isAdminOrFaculty =
      user.email?.toLowerCase() === 'goyalmayank142@gmail.com' ||
      (await isVerifiedFacultyUser(user.id));

    if (fetchErr || !hackathon || (!isOwner && !isAdminOrFaculty)) {
      return NextResponse.json(
        { error: 'Unauthorized: Only the authentic hackathon organizer can rotate access credentials or update lifecycle state.' },
        { status: 403 }
      );
    }

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (typeof isJoinActive === 'boolean') {
      updates.is_join_active = isJoinActive;
    }

    if (typeof resultsPublished === 'boolean') {
      updates.results_published = resultsPublished;
    }

    if (status && ['Draft', 'Published', 'Archived', 'Ended', 'Completed'].includes(status)) {
      updates.status = status;
      // If manually archived/concluded, ensure results are visible to participants
      if (status === 'Archived' && typeof resultsPublished !== 'boolean') {
        updates.results_published = true;
      }
    }

    if (newPassword && newPassword.trim().length >= 4) {
      const hashed = hashHackathonPassword(newPassword.trim());
      updates.password_hash = hashed.hash;
      updates.password_salt = hashed.salt;
    }

    const { error: updateErr } = await client
      .from('hackathons')
      .update(updates)
      .eq('id', hackathonId);

    if (updateErr) {
      throw new Error(updateErr.message);
    }

    return NextResponse.json({
      success: true,
      message: 'Hackathon access security settings updated successfully.',
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error while rotating credentials.' },
      { status: 500 }
    );
  }
}
