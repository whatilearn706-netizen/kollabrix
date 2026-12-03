import { lookup } from 'node:dns/promises';
import net from 'node:net';

export interface SafeUrlValidationResult {
  ok: true;
  url: URL;
  addresses: string[];
}

export interface UnsafeUrlValidationResult {
  ok: false;
  reason: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
  'instance-data',
  '0.0.0.0',
  '::',
  '::1',
]);

const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.arpa',
  '.home',
  '.lan',
  '.corp',
  '.intranet',
];

function stripBrackets(host: string): string {
  const trimmed = host.trim();
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function stripIpv6Zone(ip: string): string {
  const idx = ip.indexOf('%');
  return idx === -1 ? ip : ip.slice(0, idx);
}

/**
 * Parses an IPv4 dotted quad string into an unsigned 32-bit integer.
 */
function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    value = ((value << 8) | octet) >>> 0;
  }
  return value;
}

function inCidr4(ipInt: number, base: string, prefix: number): boolean {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

/**
 * Checks whether an IPv4 address belongs to loopback, RFC1918, link-local,
 * CGNAT, multicast, test-net, or reserved space.
 */
export function isPrivateOrReservedIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  if (n === null) return true;
  return (
    inCidr4(n, '0.0.0.0', 8) ||
    inCidr4(n, '10.0.0.0', 8) ||
    inCidr4(n, '100.64.0.0', 10) ||
    inCidr4(n, '127.0.0.0', 8) ||
    inCidr4(n, '169.254.0.0', 16) ||
    inCidr4(n, '172.16.0.0', 12) ||
    inCidr4(n, '192.0.0.0', 24) ||
    inCidr4(n, '192.0.2.0', 24) ||
    inCidr4(n, '192.88.99.0', 24) ||
    inCidr4(n, '192.168.0.0', 16) ||
    inCidr4(n, '198.18.0.0', 15) ||
    inCidr4(n, '198.51.100.0', 24) ||
    inCidr4(n, '203.0.113.0', 24) ||
    inCidr4(n, '224.0.0.0', 4) ||
    inCidr4(n, '240.0.0.0', 4)
  );
}

/**
 * Expands a normalized IPv6 address into 16 raw bytes.
 */
function expandIpv6Bytes(rawIp: string): Uint8Array | null {
  const clean = stripIpv6Zone(stripBrackets(rawIp)).toLowerCase();
  const halves = clean.split('::');
  if (halves.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const tokens = side.split(':');
    const words: number[] = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        // Embedded dotted IPv4 only valid at the end
        if (i !== tokens.length - 1) return null;
        const v4 = ipv4ToInt(tok);
        if (v4 === null) return null;
        words.push((v4 >>> 16) & 0xffff, v4 & 0xffff);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        words.push(parseInt(tok, 16));
      }
    }
    return words;
  };

  const left = parseSide(halves[0]);
  const right = halves.length === 2 ? parseSide(halves[1]) : [];
  if (!left || !right) return null;

  const totalWords = left.length + right.length;
  if (halves.length === 1 && totalWords !== 8) return null;
  if (halves.length === 2 && totalWords >= 8) return null;

  const zerosNeeded = halves.length === 2 ? 8 - totalWords : 0;
  const full = [...left, ...new Array<number>(zerosNeeded).fill(0), ...right];
  if (full.length !== 8) return null;

  const bytes = new Uint8Array(16);
  for (let i = 0; i < 8; i += 1) {
    bytes[i * 2] = (full[i] >>> 8) & 0xff;
    bytes[i * 2 + 1] = full[i] & 0xff;
  }
  return bytes;
}

/**
 * Checks whether an IPv6 address (including IPv4-mapped, ULA, link-local,
 * 6to4, NAT64, Teredo, loopback, and unspecified) is non-public.
 */
export function isPrivateOrReservedIpv6(ip: string): boolean {
  const bytes = expandIpv6Bytes(ip);
  if (!bytes) return true;

  const isZeroPrefix = (count: number) => {
    for (let i = 0; i < count; i += 1) {
      if (bytes[i] !== 0) return false;
    }
    return true;
  };

  // Unspecified ::/128 and Loopback ::1/128
  if (isZeroPrefix(15) && (bytes[15] === 0 || bytes[15] === 1)) return true;

  // IPv4-mapped ::ffff:0:0/96 or IPv4-compatible ::/96
  if (
    isZeroPrefix(10) &&
    ((bytes[10] === 0xff && bytes[11] === 0xff) ||
      (bytes[10] === 0x00 && bytes[11] === 0x00))
  ) {
    const embedded = `${bytes[12]}.${bytes[13]}.${bytes[14]}.${bytes[15]}`;
    return isPrivateOrReservedIpv4(embedded);
  }

  // Unique Local Addresses fc00::/7
  if ((bytes[0] & 0xfe) === 0xfc) return true;

  // Link-local fe80::/10 and site-local fec0::/10
  if (bytes[0] === 0xfe && (bytes[1] & 0xc0) === 0x80) return true;
  if (bytes[0] === 0xfe && (bytes[1] & 0xc0) === 0xc0) return true;

  // Multicast ff00::/8
  if (bytes[0] === 0xff) return true;

  // Discard 0100::/64
  if (bytes[0] === 0x01 && bytes[1] === 0x00 && isZeroPrefix(8) === false) {
    if (
      bytes[0] === 0x01 &&
      bytes[1] === 0x00 &&
      bytes[2] === 0 &&
      bytes[3] === 0 &&
      bytes[4] === 0 &&
      bytes[5] === 0 &&
      bytes[6] === 0 &&
      bytes[7] === 0
    ) {
      return true;
    }
  }

  // Documentation 2001:db8::/32
  if (bytes[0] === 0x20 && bytes[1] === 0x01 && bytes[2] === 0x0d && bytes[3] === 0xb8) {
    return true;
  }

  // 6to4 2002::/16 — check embedded IPv4
  if (bytes[0] === 0x20 && bytes[1] === 0x02) {
    const embedded = `${bytes[2]}.${bytes[3]}.${bytes[4]}.${bytes[5]}`;
    return isPrivateOrReservedIpv4(embedded);
  }

  // NAT64 well-known 64:ff9b::/96 and local 64:ff9b:1::/48
  if (bytes[0] === 0x00 && bytes[1] === 0x64 && bytes[2] === 0xff && bytes[3] === 0x9b) {
    return true;
  }

  // Teredo 2001:0000::/32
  if (bytes[0] === 0x20 && bytes[1] === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00) {
    return true;
  }

  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = stripIpv6Zone(stripBrackets(ip));
  const version = net.isIP(clean);
  if (version === 4) return isPrivateOrReservedIpv4(clean);
  if (version === 6) return isPrivateOrReservedIpv6(clean);
  return true;
}

/**
 * Validates that a user-supplied URL points strictly to a public HTTP(S) target
 * after DNS resolution, defending against SSRF (IPv4/IPv6/mapped/CGNAT/metadata).
 */
export async function validatePublicHttpUrl(
  rawUrl: string
): Promise<SafeUrlValidationResult | UnsafeUrlValidationResult> {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, reason: 'Empty URL' };
  }
  const trimmed = rawUrl.trim();
  if (/[\x00-\x1f\x7f\s]/.test(trimmed)) {
    return { ok: false, reason: 'Invalid characters in URL' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'Malformed URL' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Only http and https URLs are allowed' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Credentials in URL are not allowed' };
  }

  const hostLower = stripBrackets(parsed.hostname).toLowerCase().replace(/\.$/, '');
  if (!hostLower) {
    return { ok: false, reason: 'Missing hostname' };
  }
  if (
    BLOCKED_HOSTNAMES.has(hostLower) ||
    BLOCKED_HOST_SUFFIXES.some((suffix) => hostLower.endsWith(suffix))
  ) {
    return { ok: false, reason: 'Internal hostname blocked' };
  }

  const literalFamily = net.isIP(stripIpv6Zone(hostLower));
  if (literalFamily !== 0) {
    if (isPrivateOrReservedIp(hostLower)) {
      return { ok: false, reason: 'Private or reserved IP address blocked' };
    }
    return { ok: true, url: parsed, addresses: [hostLower] };
  }

  // Require at least one dot for non-literal domain names
  if (!hostLower.includes('.')) {
    return { ok: false, reason: 'Single-label internal hostname blocked' };
  }

  try {
    const resolved = await lookup(hostLower, { all: true, verbatim: true });
    if (!resolved.length) {
      return { ok: false, reason: 'DNS resolution returned no addresses' };
    }
    const addresses: string[] = [];
    for (const record of resolved) {
      if (isPrivateOrReservedIp(record.address)) {
        return {
          ok: false,
          reason: 'Resolved IP belongs to a private or reserved network',
        };
      }
      addresses.push(record.address);
    }
    return { ok: true, url: parsed, addresses };
  } catch {
    return { ok: false, reason: 'DNS resolution failed' };
  }
}

export interface SafePublicFetchOptions extends RequestInit {
  maxRedirects?: number;
  timeoutMs?: number;
}

/**
 * Fetches an external HTTP(S) resource while preventing SSRF across every redirect hop.
 */
export async function safePublicFetch(
  rawUrl: string,
  options: SafePublicFetchOptions = {}
): Promise<Response> {
  const maxRedirects = options.maxRedirects ?? 3;
  const timeoutMs = options.timeoutMs ?? 12000;
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = await validatePublicHttpUrl(currentUrl);
    if (!check.ok) {
      throw new Error(`SSRF_BLOCKED:${check.reason}`);
    }

    const { maxRedirects: _mr, timeoutMs: _tm, signal: callerSignal, ...fetchInit } =
      options;
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = callerSignal
      ? AbortSignal.any([callerSignal, timeoutSignal])
      : timeoutSignal;

    const response = await fetch(check.url.toString(), {
      ...fetchInit,
      redirect: 'manual',
      signal,
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return response;
      }
      if (hop === maxRedirects) {
        throw new Error('SSRF_BLOCKED:Too many redirects');
      }
      currentUrl = new URL(location, check.url).toString();
      continue;
    }

    return response;
  }

  throw new Error('SSRF_BLOCKED:Too many redirects');
}
