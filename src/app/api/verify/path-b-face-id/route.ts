import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import {
  getStrictServiceClient,
  resolveVerifiedSupabaseUser,
  verifyBiometricAttestation,
} from '@/lib/security/serverAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 });
    }

    const payload = await request.json();
    const {
      userId: bodyUserId,
      username: bodyUsername,
      displayName,
      college,
      studentRollNo,
      course,
      academicYear,
      idCardImage,
      biometricToken,
    } = payload;

    if (bodyUserId && bodyUserId !== user.id) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const attestation = verifyBiometricAttestation(biometricToken, user.id);
    if (!attestation.valid || !attestation.matchScore) {
      return NextResponse.json(
        {
          success: false,
          error: 'Valid server-verified biometric match attestation is required.',
        },
        { status: 403 }
      );
    }

    const matchScore = attestation.matchScore;
    const userId = user.id;
    const supabaseAdmin = getStrictServiceClient();
    if (!isSupabaseConfigured() || !supabaseAdmin) {
      return NextResponse.json(
        { success: false, error: 'Verification database unavailable.' },
        { status: 503 }
      );
    }

    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('username')
      .eq('user_id', userId)
      .maybeSingle();
    const username = existingProfile?.username || bodyUsername || user.email?.split('@')[0] || '';

    const now = new Date().toISOString();

    const cleanCollege = (college || 'Collegiate Institution').trim();
    const cleanRollNo = (studentRollNo || '').trim();
    const cleanCourse = (course || 'B.Tech Computer Science').trim();
    const cleanYear = (academicYear || '1st Year (Freshman)').trim();

    // 1. Update profiles table with only valid columns
    if (isSupabaseConfigured()) {
      try {
        const safeProfilePayload: Record<string, any> = {
          college: cleanCollege,
          course: cleanCourse,
          academic_year: cleanYear,
          college_verified: true,
          updated_at: now,
        };
        if (displayName) safeProfilePayload.display_name = displayName.trim();
        if (username) safeProfilePayload.username = username.trim();
        if (userId) safeProfilePayload.user_id = userId;

        const { error: upsertErr } = await supabaseAdmin
          .from('profiles')
          .upsert(safeProfilePayload, { onConflict: userId ? 'user_id' : 'username' });
        if (upsertErr) {
          console.warn('Profile Path B upsert note:', upsertErr.message);
        }

        if (userId) {
          try {
            await supabaseAdmin.auth.admin.updateUserById(userId, {
              user_metadata: {
                college_verified: true,
                college_verified_at: now,
                ...(displayName ? { display_name: displayName.trim() } : {}),
              },
            });
          } catch (metaErr) {
            console.warn('Auth user metadata sync note:', metaErr);
          }
        }
      } catch (dbErr) {
        console.warn('Path B DB update exception:', dbErr);
      }
    }

    // 2. Add or update in platform_settings: linkedin_college_verifications (universal registry)
    try {
      const { data: pData } = await supabaseAdmin
        .from('platform_settings')
        .select('value')
        .eq('key', 'linkedin_college_verifications')
        .maybeSingle();

      const existingRegistry: any[] = Array.isArray(pData?.value) ? pData.value : [];

      // ── STRICT FRAUD PREVENTION: ONE CARD, ONE USER ──
      if (cleanRollNo && cleanRollNo.length >= 4) {
        const duplicateEntry = existingRegistry.find(
          (item: any) =>
            item.status === 'approved' &&
            (item.rollNumber || item.studentRollNumber) &&
            (item.rollNumber || item.studentRollNumber).toString().trim().toLowerCase() === cleanRollNo.toLowerCase() &&
            item.userId &&
            item.userId !== userId
        );

        if (duplicateEntry) {
          return NextResponse.json(
            {
              success: false,
              isDuplicateCard: true,
              error: `Fraud Prevention: Student ID Card (Roll No: ${cleanRollNo}) is already verified and locked to another Kollabrix account (${duplicateEntry.displayName || duplicateEntry.username || 'another user'}). Each physical student ID card can only be used by one account.`,
            },
            { status: 409 }
          );
        }
      }

      const cleanRegistry = existingRegistry.filter(
        (item: any) =>
          (userId ? item.userId !== userId : true) &&
          (username ? item.username?.toLowerCase() !== username.toLowerCase() : true)
      );

      cleanRegistry.unshift({
        userId: userId || '',
        username: username || '',
        displayName: displayName || username || 'Verified Student',
        college: cleanCollege,
        rollNumber: cleanRollNo,
        course: cleanCourse,
        academicYear: cleanYear,
        verifiedAt: now,
        verificationMethod: 'path_b_face_id',
        status: 'approved',
        collegeVerified: true,
        matchScore,
      });

      await supabaseAdmin
        .from('platform_settings')
        .upsert(
          { key: 'linkedin_college_verifications', value: cleanRegistry, updated_at: now },
          { onConflict: 'key' }
        );
    } catch (registryErr) {
      console.warn('Platform registry update exception:', registryErr);
    }

    // 3. Add to student_id_verifications audit log
    try {
      const { data: auditData } = await supabaseAdmin
        .from('platform_settings')
        .select('value')
        .eq('key', 'student_id_verifications')
        .maybeSingle();

      const currentAudits: any[] = Array.isArray(auditData?.value) ? auditData.value : [];
      const cleanAudits = currentAudits.filter(
        (item: any) =>
          (userId ? item.userId !== userId : true) &&
          (username ? item.username?.toLowerCase() !== username.toLowerCase() : true)
      );

      cleanAudits.unshift({
        id: `sid_faceid_${Date.now()}`,
        userId: userId || '',
        username: username || '',
        displayName: displayName || username || 'Verified Student',
        collegeName: cleanCollege,
        studentRollNumber: cleanRollNo,
        course: cleanCourse,
        academicYear: cleanYear,
        verificationType: 'student_id',
        status: 'approved',
        submittedAt: now,
        reviewedAt: now,
        reviewedBy: 'Kollabrix Biometric Engine',
        reviewNotes: `Biometrically verified via live Biometric Face & ID match (${matchScore}% confidence) with physical student ID scan.`,
        idCardImage: idCardImage ? 'captured_optical_card' : null,
      });

      await supabaseAdmin
        .from('platform_settings')
        .upsert(
          { key: 'student_id_verifications', value: cleanAudits.slice(0, 1000), updated_at: now },
          { onConflict: 'key' }
        );
    } catch (auditErr) {
      console.warn('Audit update exception:', auditErr);
    }

    return NextResponse.json({
      success: true,
      verifiedAt: now,
      college: cleanCollege,
      studentRollNo: cleanRollNo,
      course: cleanCourse,
      academicYear: cleanYear,
    });
  } catch (err: any) {
    console.error('Path B verification route failure:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Verification failed' }, { status: 500 });
  }
}
