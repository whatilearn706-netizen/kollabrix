import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getClientIp } from '@/lib/security/ipRateLimit';
import {
  KA_PLANS,
  KaPlanId,
  activateUserPlan,
  getKaEntitlements,
} from '@/lib/spark/plans';
import { getRazorpaySettings } from '@/lib/spark/razorpay';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function getAuthUserId(): Promise<string | null> {
  try {
    const serverClient = createServerSupabaseClient();
    const { data: { user } } = await serverClient.auth.getUser();
    return user?.id || null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const userId = await getAuthUserId();
  const entitlements = await getKaEntitlements(userId || ip, userId);

  return NextResponse.json({
    success: true,
    entitlements,
    plans: Object.values(KA_PLANS),
  });
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthUserId();
    if (!userId) {
      return NextResponse.json(
        { error: 'Please sign in first to activate a Hackathon Pass or KΛ Pro Builder plan.', requireAuth: true },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { action = 'activate_demo', planId, utrNumber = '' } = body as {
      action?: 'activate_demo' | 'submit_upi' | 'reset_free';
      planId?: KaPlanId;
      utrNumber?: string;
    };

    if (action === 'reset_free') {
      await activateUserPlan(userId, 'free', { source: 'sandbox_demo' });
      const entitlements = await getKaEntitlements(userId, userId);
      return NextResponse.json({ success: true, entitlements });
    }

    if (!planId || !KA_PLANS[planId] || planId === 'free') {
      return NextResponse.json({ error: 'Invalid paid plan selected.' }, { status: 400 });
    }

    const razorpay = await getRazorpaySettings();
    if (razorpay.enabled) {
      return NextResponse.json(
        {
          error:
            'Live Razorpay checkout is enabled. Please complete payment via Razorpay to activate your subscription.',
        },
        { status: 403 }
      );
    }

    // Block sandbox self-activation in production
    if (action === 'activate_demo') {
      if (process.env.NODE_ENV === 'production') {
        return NextResponse.json(
          { error: 'Demo plan activation is disabled in production.' },
          { status: 403 }
        );
      }
      await activateUserPlan(userId, planId, { source: 'sandbox_demo' });
      const entitlements = await getKaEntitlements(userId, userId);
      return NextResponse.json({
        success: true,
        message: `${KA_PLANS[planId].name} activated!`,
        entitlements,
      });
    }

    if (action === 'submit_upi') {
      const cleanUtr = String(utrNumber).trim();
      if (cleanUtr.length < 6) {
        return NextResponse.json(
          { error: 'Please enter a valid 12-digit UPI UTR / Reference ID.' },
          { status: 400 }
        );
      }
      // Do NOT auto-upgrade plan on unverified UTR; record for administrator approval
      const { getStrictServiceClient } = await import('@/lib/security/serverAuth');
      const client = getStrictServiceClient();
      if (client) {
        const { data: row } = await client
          .from('platform_settings')
          .select('value')
          .eq('key', 'ka_upi_pending_requests')
          .maybeSingle();
        const existing = Array.isArray(row?.value) ? row.value : [];
        const duplicateUtr = existing.some((r: any) => String(r?.utrNumber || '').trim() === cleanUtr);
        if (duplicateUtr) {
          return NextResponse.json({ error: 'This UTR reference was already submitted.' }, { status: 409 });
        }
        const nextList = [
          {
            userId,
            planId,
            utrNumber: cleanUtr,
            amountInr: KA_PLANS[planId].priceInr,
            status: 'pending_review',
            submittedAt: new Date().toISOString(),
          },
          ...existing,
        ].slice(0, 500);
        await client.from('platform_settings').upsert(
          { key: 'ka_upi_pending_requests', value: nextList, updated_at: new Date().toISOString() },
          { onConflict: 'key' }
        );
      }

      const entitlements = await getKaEntitlements(userId, userId);
      return NextResponse.json({
        success: true,
        pendingReview: true,
        message: 'UPI UTR submitted for verification. Your plan will activate once confirmed by administration.',
        entitlements,
      });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update plan' }, { status: 500 });
  }
}
