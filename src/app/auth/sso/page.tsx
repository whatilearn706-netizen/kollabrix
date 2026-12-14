'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';

const DEFAULT_ALLOWED_HOSTS = new Set([
  'kollabrix.in',
  'www.kollabrix.in',
  'tellver-kollabrix.vercel.app',
  'krew-kollabrix.vercel.app',
  'localhost',
  '127.0.0.1',
]);

function isAllowedTargetUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
      return null;
    }

    const extraAllowed = (process.env.NEXT_PUBLIC_SSO_ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const allowedByHost =
      DEFAULT_ALLOWED_HOSTS.has(host) ||
      host.endsWith('.kollabrix.in') ||
      extraAllowed.some((entry) => entry === host || entry === parsed.origin.toLowerCase());

    if (!allowedByHost) return null;
    return parsed;
  } catch {
    return null;
  }
}

function encodeBase64UrlJson(payload: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function SsoBrokerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function handleSso() {
      if (!isSupabaseConfigured()) {
        if (active) setError('Kollabrix auth is not configured yet.');
        return;
      }

      const rawDesktopPort = searchParams.get('desktop_port');
      const rawTarget = searchParams.get('target') || '';

      let desktopPort: number | null = null;
      if (rawDesktopPort && /^\d{4,5}$/.test(rawDesktopPort.trim())) {
        const parsedPort = Number(rawDesktopPort.trim());
        if (Number.isInteger(parsedPort) && parsedPort >= 1024 && parsedPort <= 65535) {
          desktopPort = parsedPort;
        }
      }

      const targetUrl = !desktopPort && rawTarget ? isAllowedTargetUrl(rawTarget) : null;
      if (!desktopPort && !targetUrl) {
        if (active) setError('Invalid or unauthorized SSO redirect target.');
        return;
      }

      const { data, error: sessionErr } = await supabase.auth.getSession();
      if (!active) return;

      if (sessionErr || !data.session?.access_token || !data.session?.refresh_token) {
        const currentQuery = window.location.search || '';
        router.replace(`/login?next=${encodeURIComponent(`/auth/sso${currentQuery}`)}`);
        return;
      }

      const session = data.session;
      const user = session.user;

      if (desktopPort) {
        const encoded = encodeBase64UrlJson({
          email: user.email || '',
          name:
            (user.user_metadata?.full_name as string | undefined) ||
            (user.user_metadata?.name as string | undefined) ||
            (user.email ? user.email.split('@')[0] : 'Builder'),
          avatarUrl: user.user_metadata?.avatar_url as string | undefined,
          accessToken: session.access_token,
          refreshToken: session.refresh_token,
        });
        window.location.replace(
          `http://127.0.0.1:${desktopPort}/auth/callback?session=${encodeURIComponent(encoded)}`
        );
        return;
      }

      if (targetUrl) {
        const hashParams = new URLSearchParams();
        hashParams.set('access_token', session.access_token);
        hashParams.set('refresh_token', session.refresh_token);
        targetUrl.hash = hashParams.toString();
        window.location.replace(targetUrl.toString());
      }
    }

    void handleSso();
    return () => {
      active = false;
    };
  }, [router, searchParams]);

  return (
    <div className="min-h-screen bg-[#050608] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.12] bg-[#0B0D12] p-7 text-center space-y-4">
        {error ? (
          <>
            <h1 className="text-lg font-semibold text-white">Could not complete Kollabrix SSO</h1>
            <p className="text-xs text-rose-300 leading-relaxed">{error}</p>
            <Link
              href="/explore"
              className="inline-flex items-center justify-center rounded-full bg-white text-black px-5 py-2 text-xs font-semibold hover:bg-zinc-200 transition-colors"
            >
              Return to Kollabrix
            </Link>
          </>
        ) : (
          <>
            <div className="w-8 h-8 mx-auto rounded-full border-2 border-emerald-500/20 border-t-emerald-400 animate-spin" />
            <h1 className="text-base font-semibold text-white">Connecting your Kollabrix session…</h1>
            <p className="text-xs text-zinc-400">
              Signing you in seamlessly across Kollabrix apps.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Central Kollabrix SSO handoff route for Tellver AI, Odubic Web, and Odubic Desktop.
 */
export default function KollabrixSsoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#050608] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-500/20 border-t-emerald-400 animate-spin" />
        </div>
      }
    >
      <SsoBrokerContent />
    </Suspense>
  );
}
