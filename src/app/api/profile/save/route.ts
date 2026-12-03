import { NextRequest, NextResponse } from 'next/server';
import {
  getStrictServiceClient,
  resolveVerifiedSupabaseUser,
} from '@/lib/security/serverAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { user: verifiedUser } = await resolveVerifiedSupabaseUser(request);
    if (!verifiedUser) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      );
    }

    const payload = await request.json();
    const isOwnerOrAdmin = verifiedUser.email?.toLowerCase() === 'goyalmayank142@gmail.com';
    const targetUserId = isOwnerOrAdmin && payload?.user_id ? String(payload.user_id) : verifiedUser.id;

    if (!isOwnerOrAdmin && payload?.user_id && payload.user_id !== verifiedUser.id) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You can only modify your own profile.' },
        { status: 403 }
      );
    }

    const supabaseAdmin = getStrictServiceClient();
    if (!supabaseAdmin) {
      return NextResponse.json(
        { success: false, error: 'Database service credentials unavailable' },
        { status: 503 }
      );
    }

    // Fetch existing authoritative DB row + Auth metadata so privileged flags cannot be self-granted
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('user_id, role, is_suspended, status, suspension_reason')
      .eq('user_id', targetUserId)
      .maybeSingle();

    const sanitizedPayload = { ...(payload || {}), user_id: targetUserId };

    if (!isOwnerOrAdmin) {
      // Never let a non-admin lift their own suspension or grant admin/verification flags
      delete sanitizedPayload.is_suspended;
      delete sanitizedPayload.suspension_reason;
      delete sanitizedPayload.status;
      delete sanitizedPayload.college_verified;
      delete sanitizedPayload.college_verified_at;
      delete sanitizedPayload.faculty_verified;

      // Preserve existing role (or allow initial 'student' role only; teacher role requires verified faculty)
      const isAlreadyFaculty =
        existingProfile?.role === 'teacher' ||
        verifiedUser.user_metadata?.faculty_verified === true;
      if (sanitizedPayload.role === 'admin') {
        delete sanitizedPayload.role;
      } else if (sanitizedPayload.role === 'teacher' && !isAlreadyFaculty) {
        sanitizedPayload.role = existingProfile?.role || 'student';
      }
    }

    // Ensure non-admin new profiles start active, while existing suspension is preserved server-side
    if (!existingProfile) {
      if (sanitizedPayload.is_suspended === undefined || sanitizedPayload.is_suspended === null) {
        sanitizedPayload.is_suspended = false;
      }
      if (!sanitizedPayload.status) {
        sanitizedPayload.status = 'active';
      }
    }
    if (sanitizedPayload.is_portfolio_public === undefined || sanitizedPayload.is_portfolio_public === null) {
      sanitizedPayload.is_portfolio_public = true;
    }

    // Capture custom faculty attributes safely (faculty_verified/college_verified only writable by admin)
    const customFacultyFields: Record<string, any> = {};
    if (sanitizedPayload.faculty_department !== undefined) {
      customFacultyFields.faculty_department = sanitizedPayload.faculty_department;
      if (!sanitizedPayload.course && sanitizedPayload.faculty_department) {
        sanitizedPayload.course = sanitizedPayload.faculty_department;
      }
      delete sanitizedPayload.faculty_department;
    }
    if (sanitizedPayload.faculty_designation !== undefined) {
      customFacultyFields.faculty_designation = sanitizedPayload.faculty_designation;
      if (!sanitizedPayload.preferred_roles || sanitizedPayload.preferred_roles.length === 0) {
        sanitizedPayload.preferred_roles = [sanitizedPayload.faculty_designation];
      }
      delete sanitizedPayload.faculty_designation;
    }
    if (isOwnerOrAdmin && sanitizedPayload.faculty_verified !== undefined) {
      customFacultyFields.faculty_verified = sanitizedPayload.faculty_verified;
      delete sanitizedPayload.faculty_verified;
    }

    const isStudentVerified = isOwnerOrAdmin && Boolean(sanitizedPayload.college_verified);
    const verifiedTimestamp = sanitizedPayload.college_verified_at || new Date().toISOString();

    // Whitelist only valid columns present in the Supabase 'profiles' table
    const VALID_PROFILES_COLUMNS = new Set([
      'user_id',
      'username',
      'display_name',
      'avatar_url',
      'bio',
      'college',
      'course',
      'academic_year',
      'skills',
      'interests',
      'preferred_roles',
      'github_url',
      'portfolio_url',
      'is_portfolio_public',
      ...(isOwnerOrAdmin ? ['is_suspended', 'suspension_reason', 'status'] : []),
      'role',
      'updated_at',
    ]);

    const dbPayload: Record<string, any> = {};
    for (const [key, val] of Object.entries(sanitizedPayload)) {
      if (VALID_PROFILES_COLUMNS.has(key)) {
        dbPayload[key] = val;
      }
    }

    let data: any = null;
    let error: any = null;

    if (existingProfile) {
      const updateRes = await supabaseAdmin
        .from('profiles')
        .update(dbPayload)
        .eq('user_id', dbPayload.user_id)
        .select()
        .maybeSingle();
      data = updateRes.data;
      error = updateRes.error;
    } else {
      const insertRes = await supabaseAdmin
        .from('profiles')
        .insert(dbPayload)
        .select()
        .maybeSingle();
      data = insertRes.data;
      error = insertRes.error;
    }

    // Graceful schema-resilience retry if custom fields encounter schema cache mismatch
    if (
      error &&
      (error.message.includes('column') ||
        error.message.includes('schema cache') ||
        error.code === '42703' ||
        error.code === 'PGRST204')
    ) {
      const minimalPayload: Record<string, any> = {
        user_id: dbPayload.user_id,
        display_name: dbPayload.display_name,
        username: dbPayload.username,
        college: dbPayload.college,
        course: dbPayload.course,
        academic_year: dbPayload.academic_year,
        updated_at: new Date().toISOString(),
      };
      if (existingProfile) {
        const retryRes = await supabaseAdmin
          .from('profiles')
          .update(minimalPayload)
          .eq('user_id', dbPayload.user_id)
          .select()
          .maybeSingle();
        data = retryRes.data;
        error = retryRes.error;
      } else {
        const retryRes = await supabaseAdmin
          .from('profiles')
          .insert(minimalPayload)
          .select()
          .maybeSingle();
        data = retryRes.data;
        error = retryRes.error;
      }
    }

    // Safely sync custom faculty & verification attributes into auth user metadata for permanent persistence
    const metadataUpdates: Record<string, any> = { ...customFacultyFields };
    if (isStudentVerified) {
      metadataUpdates.college_verified = true;
      metadataUpdates.college_verified_at = verifiedTimestamp;
    }
    if (sanitizedPayload.user_id && Object.keys(metadataUpdates).length > 0) {
      try {
        await supabaseAdmin.auth.admin.updateUserById(sanitizedPayload.user_id, {
          user_metadata: metadataUpdates,
        });
      } catch (metaErr) {
        console.warn('User metadata sync note:', metaErr);
      }
    }

    // Safely sync verified student status to platform_settings registry so all pages recognize it immediately
    if (sanitizedPayload.user_id && isStudentVerified) {
      try {
        const { data: pData } = await supabaseAdmin
          .from('platform_settings')
          .select('value')
          .eq('key', 'linkedin_college_verifications')
          .maybeSingle();

        const currentList: any[] = Array.isArray(pData?.value) ? pData.value : [];
        const existingEntry = currentList.find(
          (item: any) =>
            item.userId === sanitizedPayload.user_id ||
            (sanitizedPayload.username && item.username?.toLowerCase() === sanitizedPayload.username.toLowerCase())
        );
        const cleanList = currentList.filter(
          (item: any) =>
            item.userId !== sanitizedPayload.user_id &&
            item.username?.toLowerCase() !== (sanitizedPayload.username || '').toLowerCase()
        );
        const preservedRollNo =
          (sanitizedPayload.student_roll_no || '').toString().trim() ||
          existingEntry?.rollNumber ||
          existingEntry?.studentRollNumber ||
          '';

        cleanList.unshift({
          userId: sanitizedPayload.user_id,
          username: sanitizedPayload.username || existingEntry?.username || '',
          displayName: sanitizedPayload.display_name || existingEntry?.displayName || '',
          college: sanitizedPayload.college || existingEntry?.college || 'Collegiate Institution',
          ...(preservedRollNo ? { rollNumber: preservedRollNo } : {}),
          course: sanitizedPayload.course || existingEntry?.course || '',
          academicYear: sanitizedPayload.academic_year || existingEntry?.academicYear || '',
          verifiedAt: sanitizedPayload.college_verified_at || existingEntry?.verifiedAt || new Date().toISOString(),
          verificationMethod: existingEntry?.verificationMethod || 'path_b_face_id',
          status: 'approved',
          collegeVerified: true,
        });

        await supabaseAdmin
          .from('platform_settings')
          .upsert(
            { key: 'linkedin_college_verifications', value: cleanList, updated_at: new Date().toISOString() },
            { onConflict: 'key' }
          );
      } catch (regErr) {
        console.warn('Student verification registry sync note:', regErr);
      }
    }

    if (error) {
      console.error('Server profile save error:', error);
      // If error is schema cache or column, don't fail the user - auth metadata and universal registry were already synced
      if (
        error.message?.includes('column') ||
        error.message?.includes('schema cache') ||
        error.code === '42703' ||
        error.code === 'PGRST204'
      ) {
        console.warn('Profile DB save schema warning ignored gracefully:', error.message);
        return NextResponse.json({ success: true, profile: { ...dbPayload, ...customFacultyFields } });
      }
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, profile: { ...data, ...customFacultyFields } });
  } catch (err: any) {
    console.error('Profile save exception:', err);
    return NextResponse.json({ success: false, error: err.message || 'Failed to save profile' }, { status: 500 });
  }
}
