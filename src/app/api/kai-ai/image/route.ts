import { NextRequest, NextResponse } from 'next/server';
import { checkIpRateLimit, getClientIp } from '@/lib/security/ipRateLimit';
import {
  consumeWeightedKaiQuota,
  DAILY_POINT_LIMIT,
  getAuthenticatedKaiUser,
  LIFETIME_FREE_IMAGE_LIMIT,
  resolveGeminiKeys,
} from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const IMAGE_MODELS = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview'];
const IMAGE_POINT_COST = 25;

/**
 * Generates an image or sticker via Gemini Image models, strictly capped (2/day, 25 points each).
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

    const quota = await consumeWeightedKaiQuota({
      userId: user.id,
      points: IMAGE_POINT_COST,
      isImage: true,
    });

    if (!quota.allowed) {
      const msg =
        quota.denialReason === 'GLOBAL_CAP'
          ? 'Daily platform budget reached — new image creations pause until midnight IST.'
          : quota.denialReason === 'IMAGE_TRIAL_USED'
            ? `Free plan includes ${LIFETIME_FREE_IMAGE_LIMIT} complimentary trial image per account. Upgrade to KAI Go for more.`
            : `Daily free limit (${DAILY_POINT_LIMIT} points/day) reached. Upgrade or come back tomorrow.`;
      return NextResponse.json(
        {
          error: msg,
          code: quota.denialReason || 'QUOTA_EXCEEDED',
          pointsUsed: quota.pointsUsed,
          dailyLimit: quota.dailyLimit,
          lifetimeImagesUsed: quota.lifetimeImagesUsed,
          requiredPoints: IMAGE_POINT_COST,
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
              pointsUsed: quota.pointsUsed,
              imagesUsed: quota.imagesUsed,
              lifetimeImagesUsed: quota.lifetimeImagesUsed,
              dailyLimit: quota.dailyLimit,
            });
          }
        } catch {}
      }
    }

    return NextResponse.json(
      { error: 'Could not generate that image right now. Please try a simpler description.' },
      { status: 502 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Image generation failed.' }, { status: 500 });
  }
}
