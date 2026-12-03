import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { sendTransactionalEmail } from '@/lib/email/emailDispatcher';
import {
  getStrictServiceClient,
  isVerifiedFacultyUser,
  resolveVerifiedSupabaseUser,
} from '@/lib/security/serverAuth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const client = getStrictServiceClient();
    if (!client) {
      return NextResponse.json({ success: true, applications: [] });
    }

    const isAdminOrFaculty =
      user.email?.toLowerCase() === 'goyalmayank142@gmail.com' ||
      (await isVerifiedFacultyUser(user.id));

    const url = new URL(request.url);
    const problemId = url.searchParams.get('problem_id');
    const authorId = url.searchParams.get('author_id');
    const applicantId = url.searchParams.get('applicant_id');

    let allApps: any[] = [];

    if (isSupabaseConfigured()) {
      // 1. Fetch from platform_settings registry
      try {
        const { data: settingRow } = await client
          .from('platform_settings')
          .select('value')
          .eq('key', 'problem_applications_registry')
          .maybeSingle();

        if (settingRow?.value && Array.isArray(settingRow.value)) {
          allApps = settingRow.value;
        }
      } catch (err) {
        console.warn('Could not read problem_applications_registry:', err);
      }

      // 2. Fetch from DB table if it exists
      try {
        let query = client.from('problem_applications').select(`
          *,
          applicant:profiles!problem_applications_applicant_id_fkey(
            user_id,
            display_name,
            username,
            avatar_url,
            college,
            course,
            skills
          )
        `);

        if (problemId) query = query.eq('problem_statement_id', problemId);
        if (applicantId) query = query.eq('applicant_id', applicantId);

        const { data: dbData } = await query;
        if (dbData && dbData.length > 0) {
          const existingIds = new Set(allApps.map((a) => a.id));
          for (const item of dbData) {
            if (!existingIds.has(item.id)) {
              allApps.push(item);
            }
          }
        }
      } catch {}
    }

    // Filter by requested parameters and enforce row-level authorization
    let filtered = allApps;
    if (!isAdminOrFaculty) {
      filtered = filtered.filter(
        (a) => a.applicant_id === user.id || a.author_id === user.id
      );
    }

    if (problemId) {
      filtered = filtered.filter(
        (a) => (a.problem_statement_id || '').toLowerCase() === problemId.toLowerCase()
      );
    }

    if (authorId) {
      filtered = filtered.filter(
        (a) => (a.author_id || '').toLowerCase() === authorId.toLowerCase()
      );
    }

    if (applicantId) {
      filtered = filtered.filter(
        (a) => (a.applicant_id || '').toLowerCase() === applicantId.toLowerCase()
      );
    }

    return NextResponse.json({
      success: true,
      applications: filtered,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to retrieve applications.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const client = getStrictServiceClient();
    if (!client) {
      return NextResponse.json({ error: 'Database unavailable.' }, { status: 503 });
    }

    const body = await request.json();
    const { application_id, status } = body;

    if (!application_id || !status) {
      return NextResponse.json(
        { error: 'Application ID and target status are required.' },
        { status: 400 }
      );
    }

    if (!['Accepted', 'Rejected', 'Withdrawn', 'Pending'].includes(status)) {
      return NextResponse.json({ error: 'Invalid application status.' }, { status: 400 });
    }

    const isAdminOrFaculty =
      user.email?.toLowerCase() === 'goyalmayank142@gmail.com' ||
      (await isVerifiedFacultyUser(user.id));

    let currentApps: any[] = [];
    try {
      const { data: settingRow } = await client
        .from('platform_settings')
        .select('value')
        .eq('key', 'problem_applications_registry')
        .maybeSingle();

      if (settingRow?.value && Array.isArray(settingRow.value)) {
        currentApps = settingRow.value;
      }
    } catch {}

    const targetApp = currentApps.find((a) => a.id === application_id);
    let dbApp: any = null;
    if (!targetApp) {
      const { data } = await client
        .from('problem_applications')
        .select('id, applicant_id, author_id, problem_statement_id')
        .eq('id', application_id)
        .maybeSingle();
      dbApp = data;
    }

    const refApp = targetApp || dbApp;
    if (!refApp) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    }

    const isApplicantWithdraw = refApp.applicant_id === user.id && status === 'Withdrawn';
    const isProblemAuthor = refApp.author_id === user.id;
    if (!isAdminOrFaculty && !isProblemAuthor && !isApplicantWithdraw) {
      return NextResponse.json(
        { error: 'Forbidden: Only the faculty/author can accept or reject applications.' },
        { status: 403 }
      );
    }

    let matchedApp: any = null;
    const updatedApps = currentApps.map((a) => {
      if (a.id === application_id) {
        matchedApp = { ...a, status, updated_at: new Date().toISOString() };
        return matchedApp;
      }
      return a;
    });

    if (matchedApp) {
      await client.from('platform_settings').upsert({
        key: 'problem_applications_registry',
        value: updatedApps,
        updated_at: new Date().toISOString(),
        updated_by: user.id,
      });
    }

    // Try updating DB table if exists
    try {
      await client
        .from('problem_applications')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', application_id);
    } catch {}

    // Send in-app notification & transactional email to the student applicant if Accepted or Rejected
    if (matchedApp && (status === 'Accepted' || status === 'Rejected')) {
      try {
        await client.from('notifications').insert({
          recipient_id: matchedApp.applicant_id,
          sender_id: user.id,
          type: 'application_reviewed',
          title: `Application ${status}`,
          message: `Your application on challenge "${matchedApp.problem_title || 'Faculty Problem'}" was ${status.toLowerCase()} by the faculty author.`,
          link: `/problems/${matchedApp.problem_statement_id}`,
        });
      } catch (notifErr) {
        console.warn('Notice sending review notification:', notifErr);
      }

      // Safe transactional email dispatch via server-side admin lookup
      if (matchedApp.applicant_id) {
        try {
          const { data: userRecord } = await client.auth.admin.getUserById(matchedApp.applicant_id);
          const applicantEmail = userRecord?.user?.email;
          if (applicantEmail) {
            sendTransactionalEmail({
              to: applicantEmail,
              type: status === 'Accepted' ? 'application_accepted' : 'application_rejected',
              subject: status === 'Accepted' 
                ? `🎉 Problem Challenge Accepted: ${matchedApp.problem_title || 'Faculty Problem'}`
                : `Update on Challenge Application: ${matchedApp.problem_title || 'Faculty Problem'}`,
              senderName: 'Faculty Mentor',
              title: status === 'Accepted'
                ? `Your application for "${matchedApp.problem_title || 'Faculty Problem'}" was Accepted!`
                : `Application Update: "${matchedApp.problem_title || 'Faculty Problem'}"`,
              details: status === 'Accepted'
                ? `Congratulations! The faculty author reviewed your proposal and accepted your submission. You can now access full milestone reviews and project resources.`
                : `Thank you for submitting your solution proposal. The faculty author has reviewed your application and was unable to accept it for this round. Keep building and exploring other problem statements on Kollabrix!`,
              actionText: 'View Challenge',
              actionUrl: `https://kollabrix.in/problems/${matchedApp.problem_statement_id}`,
            }).catch((err) => console.warn('Challenge email dispatch failed:', err));
          }
        } catch (e) {
          console.warn('Could not resolve student applicant email for challenge notice:', e);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Application marked as ${status}.`,
      application: matchedApp || { id: application_id, status },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update application.' },
      { status: 500 }
    );
  }
}
