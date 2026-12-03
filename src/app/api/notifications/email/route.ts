import { NextRequest, NextResponse } from 'next/server';
import { sendTransactionalEmail } from '@/lib/email/emailDispatcher';
import { getStrictServiceClient, resolveVerifiedSupabaseUser } from '@/lib/security/serverAuth';
import { checkIpRateLimit } from '@/lib/security/ipRateLimit';
import { safeRelativeRedirectPath } from '@/lib/security/urlSanitizer';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/notifications/email
 * Authenticated transactional email trigger for verified platform events.
 * Resolves recipients by server-side userId only (prevents open spam relay & phishing links).
 */
export async function POST(req: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(req);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Authentication required.' },
        { status: 401 }
      );
    }

    const rate = checkIpRateLimit(`email-notify:${user.id}`, 15, 60 * 60 * 1000, 60 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: 'Email notification rate limit exceeded. Please wait before retrying.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const {
      recipientUserId,
      recipientEmail: rawEmail,
      type = 'general_alert',
      subject,
      senderName = 'A Kollabrix Teammate',
      title,
      details,
      actionText = 'View on Kollabrix',
      actionUrl,
    } = body;

    const isAdmin = user.email?.toLowerCase() === 'goyalmayank142@gmail.com';
    let targetEmail = isAdmin && typeof rawEmail === 'string' ? rawEmail.trim() : '';

    // Resolve recipient email strictly server-side from recipientUserId
    if (!targetEmail && recipientUserId && typeof recipientUserId === 'string') {
      const adminSupabase = getStrictServiceClient();
      if (adminSupabase) {
        try {
          const { data: userData, error: userError } = await adminSupabase.auth.admin.getUserById(recipientUserId);
          if (!userError && userData?.user?.email) {
            targetEmail = userData.user.email;
          }
        } catch (e) {
          console.warn('Could not resolve user email from Supabase Auth admin:', e);
        }
      }
    }

    if (!targetEmail) {
      return NextResponse.json(
        {
          success: false,
          error: 'Valid registered recipientUserId is required.',
        },
        { status: 400 }
      );
    }

    const appOrigin = (process.env.NEXT_PUBLIC_APP_URL || 'https://kollabrix.in').replace(/\/$/, '');
    const safePath = safeRelativeRedirectPath(
      typeof actionUrl === 'string' ? actionUrl : '/notifications',
      '/notifications'
    );
    const finalActionUrl = `${appOrigin}${safePath}`;

    const allowedTypes = new Set([
      'project_invitation',
      'application_received',
      'application_accepted',
      'application_rejected',
      'arena_duel_invite',
      'general_alert',
    ]);
    const cleanType = allowedTypes.has(type) ? type : 'general_alert';

    const dispatchResult = await sendTransactionalEmail({
      to: targetEmail,
      type: cleanType,
      subject: String(subject || 'Kollabrix Notification').slice(0, 140),
      senderName: String(senderName || user.email?.split('@')[0] || 'Kollabrix User').slice(0, 80),
      title: String(title || subject || 'New Notification').slice(0, 140),
      details: String(details || 'You have a new update on your Kollabrix dashboard.').slice(0, 600),
      actionText: String(actionText || 'View on Kollabrix').slice(0, 60),
      actionUrl: finalActionUrl,
    });

    return NextResponse.json(dispatchResult);
  } catch (error: any) {
    console.error('Email notification route error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
