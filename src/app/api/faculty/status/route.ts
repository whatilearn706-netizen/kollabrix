import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { parseFacultySettings } from '@/lib/admin/facultyPasscodes';
import { getPrivateServerConfigSubkey } from '@/lib/admin/masterConfigStorage';
import { getStrictServiceClient, resolveVerifiedSupabaseUser } from '@/lib/security/serverAuth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(request);

    if (!user) {
      return NextResponse.json({ isFaculty: false, isRevoked: false, authenticated: false });
    }

    const client = getStrictServiceClient();
    if (!isSupabaseConfigured() || !client) {
      return NextResponse.json({ isFaculty: false, isRevoked: false, authenticated: true });
    }

    // 1. Check if user is in revoked list in private server config or platform_settings
    let rawSettings: any = null;
    try {
      rawSettings = await getPrivateServerConfigSubkey<any>('facultySettings', null);
    } catch {}

    if (!rawSettings) {
      const { data: settingData } = await client
        .from('platform_settings')
        .select('value')
        .eq('key', 'faculty_access_passcodes')
        .maybeSingle();
      rawSettings = settingData?.value;
    }

    const { revokedUserIds } = parseFacultySettings(rawSettings);
    const isRevoked = revokedUserIds.includes(user.id);

    if (isRevoked) {
      return NextResponse.json({
        isFaculty: false,
        isRevoked: true,
        authenticated: true,
        message: 'Your faculty privileges have been revoked by a platform administrator.',
      });
    }

    // 2. Fetch authoritative profile from database
    const { data: profile } = await client
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();

    const isFaculty = profile?.role === 'teacher';

    return NextResponse.json({
      isFaculty,
      isRevoked: false,
      authenticated: true,
      role: profile?.role || 'student',
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error checking faculty status' },
      { status: 500 }
    );
  }
}
