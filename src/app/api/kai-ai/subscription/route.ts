import { NextRequest, NextResponse } from 'next/server';
import {
  getRazorpaySettings,
  verifyRazorpayOrderAndPayment,
  verifyRazorpaySignature,
} from '@/lib/spark/razorpay';
import {
  getAuthenticatedKaiUser,
  getKaiAdminClient,
  getKaiUserSubscription,
  KAI_SUBSCRIPTION_PLANS,
} from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * KAI AI Subscription management & Razorpay checkout (isolated from /spark).
 */
export async function GET() {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [sub, razorpay] = await Promise.all([
    getKaiUserSubscription(user.id),
    getRazorpaySettings().catch(() => ({ enabled: false })),
  ]);

  return NextResponse.json({
    plan: sub.plan,
    expiresAt: sub.expiresAt,
    sourceShopName: sub.sourceShopName,
    razorpayEnabled: Boolean(razorpay.enabled),
    plans: KAI_SUBSCRIPTION_PLANS,
  });
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedKaiUser();
  if (!user?.id) {
    return NextResponse.json({ error: 'Please log in to upgrade Tellver.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const action = String(body?.action || 'create_order');
  const planId = body?.planId === 'pro' ? 'pro' : body?.planId === 'go' ? 'go' : null;
  if (!planId) {
    return NextResponse.json({ error: 'Invalid subscription plan.' }, { status: 400 });
  }

  const planDef = KAI_SUBSCRIPTION_PLANS[planId];
  const admin = getKaiAdminClient();

  if (action === 'create_order') {
    const settings = await getRazorpaySettings().catch(() => null);
    if (!settings?.enabled || !settings.keyId || !settings.keySecret) {
      if (admin) {
        await admin
          .from('kai_subscription_requests')
          .insert({
            user_id: user.id,
            email: user.email || null,
            plan: planId,
            amount_inr: planDef.priceInr,
            status: 'requested',
          })
          .then(() => {});
      }
      return NextResponse.json({
        mode: 'request',
        requested: true,
        planId,
        amountInr: planDef.priceInr,
      });
    }

    const amountPaise = planDef.priceInr * 100;
    const authHeader = 'Basic ' + Buffer.from(`${settings.keyId}:${settings.keySecret}`).toString('base64');

    try {
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: `kai_${planId}_${user.id.slice(0, 6)}_${Date.now()}`,
          notes: {
            userId: user.id,
            planId,
            userEmail: user.email || '',
            platform: 'Tellver Standalone',
          },
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.id) {
        return NextResponse.json(
          { error: data?.error?.description || 'Could not initiate Razorpay order.' },
          { status: 502 }
        );
      }

      return NextResponse.json({
        mode: 'razorpay',
        orderId: data.id,
        amountPaise,
        currency: 'INR',
        keyId: settings.keyId,
        planId,
      });
    } catch {
      return NextResponse.json({ error: 'Payment gateway timeout. Please retry.' }, { status: 502 });
    }
  }

  if (action === 'verify_payment') {
    const orderId = String(body?.razorpay_order_id || '').trim();
    const paymentId = String(body?.razorpay_payment_id || '').trim();
    const signature = String(body?.razorpay_signature || '').trim();

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json({ error: 'Missing Razorpay payment confirmation fields.' }, { status: 400 });
    }

    const settings = await getRazorpaySettings().catch(() => null);
    if (
      !settings?.keyId ||
      !settings?.keySecret ||
      !verifyRazorpaySignature(orderId, paymentId, signature, settings.keySecret)
    ) {
      return NextResponse.json({ error: 'Payment signature verification failed.' }, { status: 400 });
    }

    if (admin) {
      const { data: existingPay } = await admin
        .from('kai_subscriptions')
        .select('user_id')
        .eq('payment_id', paymentId)
        .limit(1)
        .maybeSingle();

      if (existingPay) {
        return NextResponse.json(
          { error: 'This payment has already been redeemed.' },
          { status: 409 }
        );
      }
    }

    const serverCheck = await verifyRazorpayOrderAndPayment({
      orderId,
      paymentId,
      expectedAmountPaise: planDef.priceInr * 100,
      expectedUserId: user.id,
      expectedPlanId: planId,
      keyId: settings.keyId,
      keySecret: settings.keySecret,
    });
    if (!serverCheck.ok) {
      return NextResponse.json({ error: serverCheck.error }, { status: 400 });
    }

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    if (admin) {
      await admin.from('kai_subscriptions').upsert(
        {
          user_id: user.id,
          plan: planId,
          status: 'active',
          expires_at: expiresAt,
          payment_id: paymentId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    }

    return NextResponse.json({
      ok: true,
      plan: planId,
      dailyMessages: planDef.dailyMessages,
      expiresAt,
    });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
