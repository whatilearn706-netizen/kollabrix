import { NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { createClient, User } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
} from '@/lib/supabase/isConfigured';
import { DEFAULT_SUPABASE_SERVICE_ROLE_KEY } from '@/lib/supabase/serviceKey';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface VerifiedAuthResult {
  user: User | null;
  token: string | null;
  error?: string;
}

/**
 * Creates a strict Supabase Admin (service_role) client.
 * Returns null if SUPABASE_SERVICE_ROLE_KEY is missing — never silently degrades to anon.
 */
export function getStrictServiceClient() {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || DEFAULT_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Reassembles potentially chunked Supabase SSR auth cookies (e.g. `sb-*-auth-token.0`, `.1`)
 * and extracts the access_token JWT.
 */
export function extractSupabaseTokenFromCookies(
  cookies: Array<{ name: string; value: string }>
): string | null {
  const baseValues = new Map<string, string>();
  const chunkBuckets = new Map<string, Array<{ index: number; value: string }>>();

  for (const c of cookies) {
    if (!c?.name || !c?.value) continue;
    const isAuthCookie = c.name.includes('-auth-token') || c.name.startsWith('sb-');
    if (!isAuthCookie) continue;

    const chunkMatch = c.name.match(/^(.*-auth-token)\.(\d+)$/);
    if (chunkMatch) {
      const baseName = chunkMatch[1];
      const idx = Number(chunkMatch[2]);
      const list = chunkBuckets.get(baseName) || [];
      list.push({ index: idx, value: c.value });
      chunkBuckets.set(baseName, list);
    } else if (c.name.endsWith('-auth-token')) {
      baseValues.set(c.name, c.value);
    }
  }

  chunkBuckets.forEach((parts, baseName) => {
    parts.sort((a, b) => a.index - b.index);
    baseValues.set(baseName, parts.map((p) => p.value).join(''));
  });

  for (const rawCookie of Array.from(baseValues.values())) {
    const token = parseTokenCookieValue(rawCookie);
    if (token) return token;
  }

  // Legacy raw JWT cookie fallback
  for (const c of cookies) {
    if (
      (c.name.includes('-auth-token') || c.name.startsWith('sb-')) &&
      c.value &&
      c.value.split('.').length === 3 &&
      c.value.length > 40
    ) {
      return c.value;
    }
  }

  return null;
}

function parseTokenCookieValue(rawCookie: string): string | null {
  const candidates = [rawCookie];
  try {
    candidates.push(decodeURIComponent(rawCookie));
  } catch {}

  for (const candidate of candidates) {
    let text = candidate;
    if (text.startsWith('base64-')) {
      try {
        text = Buffer.from(text.slice(7), 'base64url').toString('utf8');
      } catch {
        try {
          text = Buffer.from(text.slice(7), 'base64').toString('utf8');
        } catch {}
      }
    }
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[0].length > 20) {
        return parsed[0];
      }
      if (parsed && typeof parsed.access_token === 'string' && parsed.access_token.length > 20) {
        return parsed.access_token;
      }
    } catch {
      if (text.split('.').length === 3 && text.length > 40) {
        return text;
      }
    }
  }
  return null;
}

/**
 * Cryptographically verifies the caller's Supabase identity via:
 * 1) Explicit `Authorization: Bearer <jwt>` header, OR
 * 2) Reassembled Supabase SSR auth cookies validated with Supabase Auth.
 * Never trusts spoofable headers (`x-user-id`), request body IDs, or unverified `linkora_*` cookies.
 */
export async function resolveVerifiedSupabaseUser(
  request?: NextRequest | Request
): Promise<VerifiedAuthResult> {
  if (!isSupabaseConfigured()) {
    return { user: null, token: null, error: 'Auth service not configured' };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return { user: null, token: null, error: 'Auth credentials missing' };
  }

  let bearerToken: string | null = null;
  if (request) {
    const authHeader = request.headers.get('authorization') || '';
    if (authHeader.startsWith('Bearer ')) {
      bearerToken = authHeader.slice(7).trim() || null;
    }
  }

  if (bearerToken) {
    try {
      const client = createClient(url, anonKey, {
        global: { headers: { Authorization: `Bearer ${bearerToken}` } },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data, error } = await client.auth.getUser(bearerToken);
      if (error || !data?.user) {
        return { user: null, token: null, error: error?.message || 'Invalid bearer token' };
      }
      return { user: data.user, token: bearerToken };
    } catch (err: any) {
      return { user: null, token: null, error: err?.message || 'Auth check failed' };
    }
  }

  // Try Next.js SSR cookie store first (automatically handles chunked base64 cookies)
  try {
    const ssrClient = createServerSupabaseClient();
    const { data, error } = await ssrClient.auth.getUser();
    if (!error && data?.user) {
      let token: string | null = null;
      if (request && 'cookies' in request && typeof (request as NextRequest).cookies?.getAll === 'function') {
        token = extractSupabaseTokenFromCookies((request as NextRequest).cookies.getAll());
      }
      return { user: data.user, token };
    }
  } catch {
    // Fallback below if running outside Next AsyncLocalStorage
  }

  if (request && 'cookies' in request && typeof (request as NextRequest).cookies?.getAll === 'function') {
    const cookieToken = extractSupabaseTokenFromCookies((request as NextRequest).cookies.getAll());
    if (cookieToken) {
      try {
        const client = createClient(url, anonKey, {
          global: { headers: { Authorization: `Bearer ${cookieToken}` } },
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const { data, error } = await client.auth.getUser(cookieToken);
        if (!error && data?.user) {
          return { user: data.user, token: cookieToken };
        }
      } catch {}
    }
  }

  return { user: null, token: null, error: 'Authentication required' };
}

/**
 * Verifies whether a user holds an approved faculty role server-side (from profiles table).
 */
export async function isVerifiedFacultyUser(userId: string): Promise<boolean> {
  const adminDb = getStrictServiceClient();
  if (!adminDb || !userId) return false;
  const { data } = await adminDb
    .from('profiles')
    .select('role, faculty_verified, is_suspended')
    .eq('user_id', userId)
    .maybeSingle();

  if (!data || data.is_suspended === true) return false;
  return data.faculty_verified === true || data.role === 'faculty' || data.role === 'admin';
}

function getBiometricSigningSecret(): string | null {
  return (
    process.env.BIOMETRIC_SIGNING_KEY ||
    process.env.AUDIT_SIGNING_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    DEFAULT_SUPABASE_SERVICE_ROLE_KEY ||
    null
  );
}

/**
 * Mints a short-lived HMAC-signed biometric match attestation bound to a verified userId.
 */
export function signBiometricAttestation(userId: string, matchScore: number): string | null {
  const secret = getBiometricSigningSecret();
  if (!secret || !userId) return null;
  const payload = {
    u: userId,
    s: Math.round(matchScore * 10) / 10,
    exp: Date.now() + 10 * 60 * 1000,
    n: crypto.randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Verifies a server-issued biometric attestation token for the given authenticated userId.
 */
export function verifyBiometricAttestation(
  token: unknown,
  expectedUserId: string
): { valid: boolean; matchScore?: number } {
  const secret = getBiometricSigningSecret();
  if (!secret || typeof token !== 'string' || !expectedUserId) {
    return { valid: false };
  }
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [encoded, providedSig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (
      parsed?.u !== expectedUserId ||
      typeof parsed?.exp !== 'number' ||
      parsed.exp < Date.now() ||
      typeof parsed?.s !== 'number' ||
      parsed.s < 80
    ) {
      return { valid: false };
    }
    return { valid: true, matchScore: parsed.s };
  } catch {
    return { valid: false };
  }
}

/**
 * Mints a short-lived HMAC-signed token proving Judge0 accepted a student submission.
 */
export function signVerifiedSubmissionToken(
  userId: string,
  contestId: string,
  problemId: string
): string | null {
  const secret = getBiometricSigningSecret();
  if (!secret || !userId || !contestId || !problemId) return null;
  const payload = {
    u: userId,
    c: contestId,
    p: problemId,
    v: 'Accepted',
    exp: Date.now() + 10 * 60 * 1000,
    n: crypto.randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Verifies a server-issued Judge0 Accepted submission token before recording faculty credit.
 */
export function verifySubmissionToken(
  token: unknown,
  expectedUserId: string,
  expectedContestId: string,
  expectedProblemId: string
): boolean {
  const secret = getBiometricSigningSecret();
  if (!secret || typeof token !== 'string' || !expectedUserId) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    return (
      parsed?.u === expectedUserId &&
      parsed?.c === expectedContestId &&
      parsed?.p === expectedProblemId &&
      parsed?.v === 'Accepted' &&
      typeof parsed?.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}
