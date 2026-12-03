import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import {
  crossCheckCollegeName,
  fetchLinkedInProfileMetadata,
  verifyLinkedInIdentity,
} from '@/lib/verification/collegeVerification';
import { getStrictServiceClient, resolveVerifiedSupabaseUser } from '@/lib/security/serverAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Extracts LinkedIn vanity handle or username from URL
function parseLinkedinHandle(urlOrHandle: string): string {
  let clean = (urlOrHandle || '').trim();
  clean = clean.replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//i, '');
  clean = clean.replace(/\/.*$/, '');
  clean = clean.replace(/[^a-zA-Z0-9_-]/g, '');
  return clean;
}

/**
 * GET: Returns sanitized public college badge records so UI components can display
 * verified checkmarks without exposing student roll numbers or personal LinkedIn URLs.
 */
export async function GET() {
  try {
    const client = getStrictServiceClient();
    if (!client) {
      return NextResponse.json(
        { success: true, verifications: [] },
        { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
      );
    }

    const { data } = await client
      .from('platform_settings')
      .select('value')
      .eq('key', 'linkedin_college_verifications')
      .maybeSingle();

    const raw = Array.isArray(data?.value) ? data.value : [];
    const verifications = raw.map((item: any) => ({
      userId: item.userId || '',
      username: item.username || '',
      displayName: item.displayName || '',
      college: item.college || '',
      course: item.course || '',
      academicYear: item.academicYear || '',
      verifiedAt: item.verifiedAt || null,
      status: item.status || 'approved',
      collegeVerified: item.collegeVerified ?? true,
    }));

    return NextResponse.json(
      { success: true, verifications },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
          'CDN-Cache-Control': 'no-store',
          'Vercel-CDN-Cache-Control': 'no-store',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { success: true, verifications: [] },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  }
}

/**
 * DELETE: Remove/revoke college verification for a user (Admin control or user opt-out)
 */
export async function DELETE(request: NextRequest) {
  try {
    const client = getStrictServiceClient();
    if (!client) {
      return NextResponse.json({ success: false, error: 'Database service unavailable.' }, { status: 503 });
    }

    const { user: authUser } = await resolveVerifiedSupabaseUser(request);
    if (!authUser) {
      return NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { targetUserId, targetUsername } = body;

    if (!targetUserId && !targetUsername) {
      return NextResponse.json(
        { success: false, error: 'targetUserId or targetUsername is required.' },
        { status: 400 }
      );
    }

    const isSelf = targetUserId && authUser.id === targetUserId;
    const isOwner = authUser.email?.toLowerCase() === 'goyalmayank142@gmail.com';

    if (!isSelf && !isOwner) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Only the account owner or platform administrator can revoke verification.' },
        { status: 403 }
      );
    }

    // 1. Fetch current verified registry
    const { data: pData } = await client
      .from('platform_settings')
      .select('value')
      .eq('key', 'linkedin_college_verifications')
      .maybeSingle();

    const currentList: any[] = Array.isArray(pData?.value) ? pData.value : [];

    // Filter out target user
    const updatedList = currentList.filter((item: any) => {
      if (targetUserId && item.userId === targetUserId) return false;
      if (targetUsername && item.username?.toLowerCase() === targetUsername.toLowerCase().trim()) return false;
      return true;
    });

    // 2. Save updated list back to platform_settings
    await client.from('platform_settings').upsert({
      key: 'linkedin_college_verifications',
      value: updatedList,
      description: 'Registry of LinkedIn verified college affiliations and credentials.',
      updated_at: new Date().toISOString(),
    });

    // 3. Update profiles table to clear college_verified flag
    if (targetUserId) {
      try {
        await client
          .from('profiles')
          .update({
            college_verified: false,
            college_verified_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', targetUserId);
      } catch (e) {
        // Safe column fallback
      }
    } else if (targetUsername) {
      try {
        await client
          .from('profiles')
          .update({
            college_verified: false,
            college_verified_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq('username', targetUsername.toLowerCase().trim());
      } catch (e) {
        // Safe column fallback
      }
    }

    return NextResponse.json({
      success: true,
      message: 'College verification removed successfully. The user is now unverified.',
      remainingCount: updatedList.length,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Failed to revoke verification.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'You must be signed in to verify your college affiliation.' },
        { status: 401 }
      );
    }

    const client = getStrictServiceClient();
    if (!client) {
      return NextResponse.json(
        { success: false, error: 'Verification service unavailable.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { collegeName, linkedinUrl } = body;

    const cleanCollege = (collegeName || '').trim();
    const cleanLinkedin = (linkedinUrl || '').trim();

    if (!cleanCollege) {
      return NextResponse.json(
        { success: false, error: 'Please enter your college name first.' },
        { status: 400 }
      );
    }

    if (!cleanLinkedin) {
      return NextResponse.json(
        { success: false, error: 'Please provide your authentic LinkedIn profile URL.' },
        { status: 400 }
      );
    }

    const handle = parseLinkedinHandle(cleanLinkedin);
    if (!handle) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid LinkedIn URL. Please provide a link formatted like https://www.linkedin.com/in/username',
        },
        { status: 400 }
      );
    }

    // 1. Verified user target
    const targetUserId = user.id;

    // Fetch user profile from database to get official display_name & username
    let userProfile: any = null;
    if (targetUserId) {
      const { data: pData } = await client
        .from('profiles')
        .select('user_id, display_name, username')
        .eq('user_id', targetUserId)
        .maybeSingle();
      userProfile = pData;
    }

    const effectiveDisplayName = userProfile?.display_name || user?.user_metadata?.full_name || '';
    const effectiveUsername = userProfile?.username || user?.user_metadata?.user_name || '';
    const effectiveEmail = user?.email || '';

    // 2. Fetch real LinkedIn profile OpenGraph metadata (Name, Education, Headline)
    const linkedInMeta = await fetchLinkedInProfileMetadata(handle);

    // Fail closed if LinkedIn metadata could not be retrieved or lacks name
    if (!linkedInMeta?.name) {
      return NextResponse.json({
        success: false,
        isMatch: false,
        error: 'linkedin_unreadable',
        message: 'Could not verify public LinkedIn profile name. Please verify using your physical Student ID Card instead.',
      });
    }

    // 3. ANTI-IMPERSONATION / OWNERSHIP CHECK:
    // Verify that the user isn't pasting someone else's LinkedIn profile (e.g. Sundar Pichai, Satya Nadella)
    const identityCheck = verifyLinkedInIdentity(
      linkedInMeta.name,
      handle,
      effectiveDisplayName,
      effectiveUsername,
      effectiveEmail
    );

    if (!identityCheck.isMatch) {
      return NextResponse.json({
        success: false,
        isMatch: false,
        error: 'identity_mismatch',
        linkedInName: linkedInMeta.name,
        userDisplayName: effectiveDisplayName || effectiveUsername || 'Your account',
        message:
          identityCheck.reason ||
          `Identity Mismatch! The LinkedIn profile belongs to "${linkedInMeta.name}", which does not match your Kollabrix account name ("${
            effectiveDisplayName || effectiveUsername
          }"). You cannot use someone else's LinkedIn profile.`,
      });
    }

    // 4. COLLEGE VERIFICATION (server-fetched LinkedIn metadata only; never trust client claimedLinkedinCollege):
    let targetLinkedinInstitute = '';
    if (linkedInMeta.education) {
      targetLinkedinInstitute = linkedInMeta.education;
    } else if (linkedInMeta.rawDesc) {
      const enteredTokens = cleanCollege.toLowerCase().split(/\s+/).filter((w: string) => w.length > 2);
      const descLower = linkedInMeta.rawDesc.toLowerCase();
      const hasMatch = enteredTokens.some((t: string) => descLower.includes(t));
      if (hasMatch) {
        targetLinkedinInstitute = cleanCollege;
      }
    }

    if (!targetLinkedinInstitute) {
      return NextResponse.json({
        success: false,
        isMatch: false,
        error: 'invalid_college',
        enteredCollege: cleanCollege,
        linkedinEducation: 'No education listed on this LinkedIn profile',
        message: `Invalid College Name! No education history could be found on LinkedIn profile "${handle}" matching "${cleanCollege}". Please make sure your college is listed under Education on LinkedIn.`,
      });
    }

    // Cross-check entered college with LinkedIn education
    const checkResult = crossCheckCollegeName(cleanCollege, targetLinkedinInstitute);

    if (!checkResult.isMatch) {
      return NextResponse.json({
        success: false,
        isMatch: false,
        error: 'invalid_college',
        enteredCollege: cleanCollege,
        linkedinEducation: targetLinkedinInstitute,
        message: `Invalid College Name! The entered college "${cleanCollege}" does not match the education institution on your LinkedIn profile ("${targetLinkedinInstitute}").`,
      });
    }

    // 5. SUCCESS! Persist in Supabase and platform_settings registry
    const fullLinkedinUrl = `https://www.linkedin.com/in/${handle}`;
    const verifiedAt = new Date().toISOString();

    if (isSupabaseConfigured() && targetUserId) {
      try {
        const fullProfileUpdate: Record<string, any> = {
          college: cleanCollege,
          college_verified: true,
          college_verified_at: verifiedAt,
          linkedin_url: fullLinkedinUrl,
          updated_at: verifiedAt,
        };

        const { error: updateErr } = await client
          .from('profiles')
          .update(fullProfileUpdate)
          .eq('user_id', targetUserId);

        if (updateErr && (updateErr.message.includes('column') || updateErr.code === '42703')) {
          await client
            .from('profiles')
            .update({
              college: cleanCollege,
              linkedin_url: fullLinkedinUrl,
              updated_at: verifiedAt,
            })
            .eq('user_id', targetUserId);
        }
      } catch (err) {
        console.warn('Profile college update note:', err);
      }

      // Record in platform_settings registry so EVERYONE sees the verified status globally
      try {
        const { data: pData } = await client
          .from('platform_settings')
          .select('value')
          .eq('key', 'linkedin_college_verifications')
          .maybeSingle();

        const existingList = Array.isArray(pData?.value) ? pData.value : [];
        const record = {
          userId: targetUserId,
          username: effectiveUsername || '',
          displayName: effectiveDisplayName || '',
          college: cleanCollege,
          linkedinHandle: handle,
          linkedinUrl: fullLinkedinUrl,
          verifiedAt,
        };

        const updatedList = [
          record,
          ...existingList.filter((item: any) => item.userId !== targetUserId),
        ].slice(0, 500);

        await client.from('platform_settings').upsert({
          key: 'linkedin_college_verifications',
          value: updatedList,
          description: 'Registry of LinkedIn verified college affiliations and credentials.',
          updated_at: verifiedAt,
        });
      } catch (err) {
        console.warn('Registry save note:', err);
      }
    }

    return NextResponse.json({
      success: true,
      isMatch: true,
      college_verified: true,
      college: cleanCollege,
      linkedinUrl: fullLinkedinUrl,
      linkedinHandle: handle,
      verifiedAt,
      message: `College verified successfully via LinkedIn! "${cleanCollege}" is authenticated and will display a verified badge to everyone.`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'LinkedIn verification failed.' },
      { status: 500 }
    );
  }
}
