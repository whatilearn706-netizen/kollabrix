import { NextRequest, NextResponse } from 'next/server';
import { checkIpRateLimit, getClientIp } from '@/lib/security/ipRateLimit';
import { getAuthenticatedKaiUser, resolveGeminiKeys } from '@/lib/kai-ai/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const TRANSCRIBE_MODELS = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-3-flash-preview'];
const ALLOWED_AUDIO_MIME = /^audio\/(webm|mp4|m4a|mpeg|mp3|ogg|wav|x-wav|aac)/i;

/**
 * High-accuracy multilingual (English / Hindi / Hinglish) voice transcription fallback
 * for browsers where Web Speech API is restricted or unreliable (e.g. Safari, Brave, Firefox).
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkIpRateLimit(`kai-stt:${ip}`, 20, 10 * 60 * 1000, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many voice clips — please type or retry in a moment.' }, { status: 429 });
    }

    const user = await getAuthenticatedKaiUser();
    if (!user?.id) {
      return NextResponse.json({ error: 'Please log in to use voice input.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const base64 = String(body?.audioBase64 || '').trim();
    const rawMime = String(body?.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const langHint = body?.langHint === 'hi-IN' ? 'hi-IN' : 'en-IN';

    if (!base64 || base64.length > 3_500_000) {
      return NextResponse.json({ error: 'Voice clip is empty or too long (keep under 25 seconds).' }, { status: 400 });
    }
    const mimeType = ALLOWED_AUDIO_MIME.test(rawMime) ? rawMime : 'audio/webm';

    const keys = await resolveGeminiKeys();
    if (keys.length === 0) {
      return NextResponse.json({ error: 'Voice transcription service unavailable right now.' }, { status: 503 });
    }

    const instruction =
      langHint === 'hi-IN'
        ? 'Transcribe the spoken audio accurately in Hindi (Devanagari script, keeping English technical/study terms like PDF, Newton, React, nCr in English letters). Return ONLY the exact spoken words. If there is no clear human speech or only silence/noise, return ONLY: EMPTY'
        : 'Transcribe the spoken audio verbatim. Use clear English (or natural Hinglish / Hindi if spoken in Hindi; keep technical/math/code terms accurate). Return ONLY the exact spoken words with light punctuation. If there is only silence or background noise with no clear speech, return ONLY: EMPTY';

    for (const model of TRANSCRIBE_MODELS) {
      for (const apiKey of keys.slice(0, 2)) {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 16000);
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
          const res = await fetch(url, {
            method: 'POST',
            signal: ctrl.signal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    { text: instruction },
                    { inline_data: { mime_type: mimeType, data: base64 } },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 250,
              },
            }),
          });
          clearTimeout(timer);
          if (!res.ok) continue;

          const data = await res.json().catch(() => null);
          const rawText = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
          if (!rawText || /^EMPTY[.! ]*$/i.test(rawText)) {
            return NextResponse.json({ transcript: '' });
          }
          return NextResponse.json({ transcript: rawText });
        } catch {}
      }
    }

    return NextResponse.json({ error: 'Could not hear clearly. Please try again.' }, { status: 502 });
  } catch (err) {
    console.error('[kai-ai/transcribe] fatal:', err);
    return NextResponse.json({ error: 'Voice processing failed.' }, { status: 500 });
  }
}
