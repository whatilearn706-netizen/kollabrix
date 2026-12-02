import { NextRequest, NextResponse } from 'next/server';
import { checkIpRateLimit, getClientIp } from '@/lib/security/ipRateLimit';
import {
  consumeSmartKaiUsage,
  getAuthenticatedKaiUser,
  resolveGeminiKeys,
} from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const IMAGE_MODELS = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview'];

/**
 * Generates an image or sticker via Gemini Image models (Free: 1 trial, Go: 20/mo, Pro: 80/mo).
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkIpRateLimit(`kai-img:${ip}`, 10, 10 * 60 * 1000, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many image requests — please wait a moment.' }, { status: 429 });
    }

    const user = await getAuthenticatedKaiUser();
    if (!user?.id) {
      return NextResponse.json({ error: 'Please log in to create images.', code: 'AUTH_REQUIRED' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const prompt = String(body?.prompt || '').trim();
    if (!prompt) {
      return NextResponse.json({ error: 'Please describe the image you want to create.' }, { status: 400 });
    }
    if (prompt.length > 1000) {
      return NextResponse.json({ error: 'Image prompt must be under 1,000 characters.' }, { status: 400 });
    }

    const usage = await consumeSmartKaiUsage({
      userId: user.id,
      isImage: true,
    });

    if (!usage.allowed) {
      const msg =
        usage.denialReason === 'GLOBAL_CAP'
          ? 'Daily image capacity is full right now — upgrade to T1 Go to continue creating anytime.'
          : usage.activePlan === 'free'
            ? 'AI image creation is available on T1 Go & T1 Pro. Upgrade your plan to unlock image generation.'
            : usage.activePlan === 'shop_pass' && usage.denialReason === 'IMAGE_LIMIT'
              ? 'You have used your gift pass image allocation. Upgrade to T1 Go for 20 monthly images.'
              : usage.activePlan === 'shop_pro_pass' && usage.denialReason === 'IMAGE_LIMIT'
                ? 'You have used your T1 Pro gift pass image allocation. Upgrade to T1 Pro for 80 monthly images.'
                : usage.denialReason === 'IMAGE_LIMIT'
                  ? 'Monthly image creation limit reached for your plan. Upgrade to T1 Pro for more monthly images.'
                  : "You've reached today's usage limit. Resets at midnight IST, or upgrade for higher limits.";
      return NextResponse.json(
        {
          error: msg,
          code: usage.denialReason || 'IMAGE_LIMIT',
          activePlan: usage.activePlan,
          lifetimeImagesUsed: usage.lifetimeImagesUsed,
        },
        { status: 429 }
      );
    }

    const keys = await resolveGeminiKeys();
    if (keys.length === 0) {
      return NextResponse.json({ error: 'Image generation key is not configured.' }, { status: 503 });
    }

    for (const model of IMAGE_MODELS) {
      for (const apiKey of keys.slice(0, 2)) {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 30000);
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

          const res = await fetch(url, {
            method: 'POST',
            signal: ctrl.signal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: {
                responseModalities: ['IMAGE', 'TEXT'],
              },
            }),
          });
          clearTimeout(timer);

          if (!res.ok) continue;
          const json = await res.json().catch(() => null);
          const parts = json?.candidates?.[0]?.content?.parts || [];
          let imageDataUrl = '';
          let caption = '';

          for (const part of parts) {
            if (part?.inlineData?.data && part?.inlineData?.mimeType) {
              imageDataUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            } else if (part?.text) {
              caption += part.text;
            }
          }

          if (imageDataUrl) {
            return NextResponse.json({
              imageDataUrl,
              caption: caption.trim() || 'Generated image',
              activePlan: usage.activePlan,
              imagesUsed: usage.imagesUsed,
              lifetimeImagesUsed: usage.lifetimeImagesUsed,
            });
          }
        } catch {}
      }
    }

    return NextResponse.json(
      { error: 'Could not generate that image right now. Please try a simpler description.' },
      { status: 502 }
    );
  } catch (err) {
    console.error('[kai-ai/image] fatal:', err);
    return NextResponse.json({ error: 'Image service unavailable right now.' }, { status: 500 });
  }
}
