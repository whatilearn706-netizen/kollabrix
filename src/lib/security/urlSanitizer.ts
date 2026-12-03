/**
 * Kollabrix Security - URL, Redirect & HTML Sanitizers
 * Defends against Stored/Reflected XSS, malicious protocol injection (javascript:, data:, vbscript:),
 * open redirects, and inline script breakout.
 */
export function safeExternalUrl(url?: string | null): string {
  if (!url) return '#';
  // Reject control characters / zero-width obfuscation inside scheme (e.g. java\tscript:)
  const sanitizedControl = url.replace(/[\x00-\x1f\x7f]/g, '').trim();
  if (!sanitizedControl || sanitizedControl.startsWith('//')) return '#';

  const lower = sanitizedControl.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('blob:')
  ) {
    return '#';
  }

  // Valid http:// or https:// URL
  if (/^https?:\/\//i.test(sanitizedControl)) {
    try {
      const parsed = new URL(sanitizedControl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      return '#';
    }
  }

  // Domain without scheme (e.g. github.com/username, my-portfolio.dev)
  if (/^[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/i.test(sanitizedControl) && !sanitizedControl.includes(':')) {
    return `https://${sanitizedControl}`;
  }

  return '#';
}

/**
 * Validates that a relative redirect target stays strictly same-origin and blocks
 * protocol-relative (`//evil.com`), backslash (`/\\evil.com`), or credential tricks (`/@evil.com`).
 */
export function safeRelativeRedirectPath(nextPath?: string | null, fallback = '/'): string {
  if (!nextPath || typeof nextPath !== 'string') return fallback;
  const cleaned = nextPath.replace(/[\x00-\x1f\x7f]/g, '').trim();
  if (!cleaned.startsWith('/')) return fallback;
  if (cleaned.startsWith('//') || cleaned.startsWith('/\\') || cleaned.startsWith('/@')) {
    return fallback;
  }
  try {
    const resolved = new URL(cleaned, 'https://kollabrix.invalid');
    if (resolved.origin !== 'https://kollabrix.invalid') return fallback;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Escapes HTML special characters for safe interpolation inside HTML documents and emails.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Serializes data safely for embedding inside an inline HTML <script> block.
 */
export function escapeScriptJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
