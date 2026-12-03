import crypto from 'crypto';
import {
  getPrivateServerConfigSubkey,
  updatePrivateServerConfigSubkey,
} from '@/lib/admin/masterConfigStorage';
import { KA_PLANS, KaPlanId } from '@/lib/spark/plans';

export interface RazorpaySettings {
  enabled: boolean;
  keyId: string;
  keySecret: string;
  isTestMode?: boolean;
  webhookSecret?: string;
  lastUpdated?: string;
}

export async function getRazorpaySettings(): Promise<RazorpaySettings> {
  const settings = await getPrivateServerConfigSubkey<RazorpaySettings>('razorpaySettings', {
    enabled: false,
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    isTestMode: (process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_'),
  });

  const effectiveKeyId = (settings.keyId || process.env.RAZORPAY_KEY_ID || '').trim();
  const effectiveKeySecret = (settings.keySecret || process.env.RAZORPAY_KEY_SECRET || '').trim();
  const isEnabled = Boolean(settings.enabled && effectiveKeyId && effectiveKeySecret);

  return {
    enabled: isEnabled,
    keyId: effectiveKeyId,
    keySecret: effectiveKeySecret,
    isTestMode: effectiveKeyId.startsWith('rzp_test_'),
    webhookSecret: settings.webhookSecret || '',
    lastUpdated: settings.lastUpdated,
  };
}

export async function saveRazorpaySettings(newSettings: Partial<RazorpaySettings>): Promise<RazorpaySettings> {
  const current = await getRazorpaySettings();
  const updated: RazorpaySettings = {
    ...current,
    ...newSettings,
    keyId: (newSettings.keyId !== undefined ? newSettings.keyId : current.keyId).trim(),
    keySecret: (newSettings.keySecret !== undefined ? newSettings.keySecret : current.keySecret).trim(),
    enabled: newSettings.enabled !== undefined ? newSettings.enabled : current.enabled,
    isTestMode: (newSettings.keyId || current.keyId || '').startsWith('rzp_test_'),
    lastUpdated: new Date().toISOString(),
  };

  await updatePrivateServerConfigSubkey('razorpaySettings', updated);
  return updated;
}

/**
 * Creates an order directly with Razorpay REST API
 */
export async function createRazorpayOrder(opts: {
  planId: KaPlanId;
  userId: string;
  userEmail?: string;
  userName?: string;
}): Promise<{ orderId: string; amountPaise: number; currency: string; keyId: string }> {
  const settings = await getRazorpaySettings();
  if (!settings.enabled || !settings.keyId || !settings.keySecret) {
    throw new Error('Razorpay payment gateway is not configured or disabled by administrator.');
  }

  const planDef = KA_PLANS[opts.planId];
  if (!planDef || planDef.priceInr <= 0) {
    throw new Error('Invalid plan selected for payment.');
  }

  const amountPaise = planDef.priceInr * 100;
  const authHeader = 'Basic ' + Buffer.from(`${settings.keyId}:${settings.keySecret}`).toString('base64');

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: `ka_${opts.planId}_${opts.userId.slice(0, 6)}_${Date.now()}`,
      notes: {
        userId: opts.userId,
        planId: opts.planId,
        userEmail: opts.userEmail || '',
        userName: opts.userName || '',
        platform: 'Kollabrix T1 ΛI',
      },
    }),
  });

  const data = await res.json();
  if (!res.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Razorpay order creation failed.');
  }

  return {
    orderId: data.id,
    amountPaise,
    currency: 'INR',
    keyId: settings.keyId,
  };
}

/**
 * Validates HMAC SHA-256 signature returned by Razorpay Checkout
 */
export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string
): boolean {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  try {
    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signature.trim(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Queries Razorpay REST API directly to verify order amount, currency, userId/planId notes,
 * and payment capture status so cheaper orders or swapped planIds cannot unlock higher tiers.
 */
export async function verifyRazorpayOrderAndPayment(opts: {
  orderId: string;
  paymentId: string;
  expectedAmountPaise: number;
  expectedUserId: string;
  expectedPlanId: string;
  keyId: string;
  keySecret: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { orderId, paymentId, expectedAmountPaise, expectedUserId, expectedPlanId, keyId, keySecret } = opts;
  if (!keyId || !keySecret) {
    return { ok: false, error: 'Razorpay credentials not configured.' };
  }

  const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  try {
    const [orderRes, payRes] = await Promise.all([
      fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: authHeader },
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: authHeader },
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    if (!orderRes.ok || !payRes.ok) {
      return { ok: false, error: 'Unable to confirm transaction with Razorpay servers.' };
    }

    const order = await orderRes.json();
    const payment = await payRes.json();

    if (order?.id !== orderId || payment?.id !== paymentId) {
      return { ok: false, error: 'Razorpay order or payment ID mismatch.' };
    }
    if (payment?.order_id !== orderId) {
      return { ok: false, error: 'Payment does not belong to the specified order.' };
    }
    if (payment?.status !== 'captured' && payment?.status !== 'authorized') {
      return { ok: false, error: `Payment is not settled (status: ${payment?.status || 'unknown'}).` };
    }
    if (order?.currency !== 'INR' || payment?.currency !== 'INR') {
      return { ok: false, error: 'Invalid payment currency.' };
    }
    if (Number(order?.amount) < expectedAmountPaise || Number(payment?.amount) < expectedAmountPaise) {
      return { ok: false, error: 'Paid amount is less than required plan price.' };
    }
    if (order?.notes?.userId && order.notes.userId !== expectedUserId) {
      return { ok: false, error: 'Order user binding mismatch.' };
    }
    if (order?.notes?.planId && order.notes.planId !== expectedPlanId) {
      return { ok: false, error: 'Order plan binding mismatch.' };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: 'Razorpay verification request failed.' };
  }
}
