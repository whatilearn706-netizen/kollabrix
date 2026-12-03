import { NextRequest, NextResponse } from 'next/server';
import { resolveVerifiedSupabaseUser } from '@/lib/security/serverAuth';
import { checkIpRateLimit } from '@/lib/security/ipRateLimit';
import { safePublicFetch } from '@/lib/security/ssrfGuard';
import { escapeHtml } from '@/lib/security/urlSanitizer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const { user } = await resolveVerifiedSupabaseUser(request);
  if (!user) {
    return new NextResponse('Authentication required', { status: 401 });
  }

  const rate = checkIpRateLimit(`proxy-preview:${user.id}`, 40, 5 * 60 * 1000, 5 * 60 * 1000);
  if (!rate.allowed) {
    return new NextResponse('Rate limit exceeded', { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get('url');

  if (!targetUrl) {
    return new NextResponse(
      `<!DOCTYPE html>
      <html>
        <head><meta charset="utf-8"><title>Preview</title></head>
        <body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#0f172a;color:#94a3b8;font-family:system-ui,sans-serif;">
          <div style="text-align:center;padding:24px;">
            <p style="font-size:14px;">Please provide a valid preview URL.</p>
          </div>
        </body>
      </html>`,
      { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': 'sandbox' } }
    );
  }

  // Ensure valid HTTP/HTTPS protocol
  let normalizedUrl = targetUrl.trim();
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = 'https://' + normalizedUrl;
  }

  try {
    const response = await safePublicFetch(normalizedUrl, {
      maxRedirects: 2,
      timeoutMs: 10000,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    const contentType = (response.headers.get('content-type') || 'application/octet-stream').toLowerCase();

    // Serve proxied HTML inside a strict opaque-origin CSP sandbox so external sites can NEVER read kollabrix.in tokens
    if (contentType.includes('text/html') || contentType.includes('application/xhtml+xml')) {
      let html = (await response.text()).slice(0, 1_500_000);

      // 1. Strip meta CSP and X-Frame-Options tags that interfere with iframe display
      html = html.replace(/<meta[^>]*http-equiv=["']?(?:content-security-policy|x-frame-options)["']?[^>]*>/gi, '');

      // 2. Base tag ensures relative styles/images resolve cleanly using escaped final URL
      const finalUrl = escapeHtml(response.url || normalizedUrl);
      const baseTag = `<base href="${finalUrl}">`;

      // 3. Neutralize frame-busting references
      const antiBustScript = `
        <script>
          try {
            window.onbeforeunload = null;
            Object.defineProperty(window, 'top', { get: function() { return window; }, configurable: true });
            Object.defineProperty(window, 'parent', { get: function() { return window; }, configurable: true });
          } catch(e) {}
        </script>
      `;

      if (/<head[^>]*>/i.test(html)) {
        html = html.replace(/<head[^>]*>/i, `$&${baseTag}${antiBustScript}`);
      } else {
        html = `<head>${baseTag}${antiBustScript}</head>${html}`;
      }

      return new NextResponse(html, {
        status: response.status,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': 'sandbox allow-scripts allow-forms allow-popups',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
    }

    // Pass through non-HTML content while sandboxing active XML/SVG formats
    const buffer = await response.arrayBuffer();
    const isUnsafeActiveType = contentType.includes('svg') || contentType.includes('xml') || contentType.includes('javascript');
    return new NextResponse(buffer, {
      status: response.status,
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        ...(isUnsafeActiveType ? { 'Content-Security-Policy': 'sandbox' } : {}),
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (err: any) {
    const isBlocked = String(err?.message || '').startsWith('SSRF_BLOCKED:');
    const safeDisplayUrl = escapeHtml(normalizedUrl);
    const safeHrefUrl = /^https?:\/\//i.test(normalizedUrl) ? escapeHtml(normalizedUrl) : '#';
    return new NextResponse(
      `<!DOCTYPE html>
      <html>
        <head><meta charset="utf-8"><title>${isBlocked ? 'Security Protection Notice' : 'Preview Offline'}</title></head>
        <body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#0b0f19;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;padding:24px;box-sizing:border-box;">
          <div style="max-width:440px;background:#131b2e;border:1px solid #1e293b;border-radius:16px;padding:32px;text-align:center;box-shadow:0 20px 25px -5px rgba(0,0,0,0.5);">
            <div style="width:48px;height:48px;border-radius:12px;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.25);margin:0 auto 16px;display:flex;align-items:center;justify-content:center;color:#ef4444;font-size:20px;">
              ${isBlocked ? '🛡️' : '🌐'}
            </div>
            <h3 style="margin:0 0 8px;font-size:16px;font-weight:700;color:#fff;">${isBlocked ? 'Internal Address Blocked' : 'Live Preview Standby'}</h3>
            <p style="margin:0 0 20px;font-size:12px;color:#94a3b8;line-height:1.6;">
              ${
                isBlocked
                  ? 'Embedding internal or private network addresses is blocked by the Kollabrix Security Shield.'
                  : `Could not embed <strong>${safeDisplayUrl}</strong> directly inside the frame. The target host may be offline or requiring authentication.`
              }
            </p>
            ${
              isBlocked
                ? ''
                : `<div style="display:flex;gap:10px;justify-content:center;">
              <a href="${safeHrefUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#3b82f6;color:#fff;text-decoration:none;font-size:12px;font-weight:600;padding:10px 18px;border-radius:10px;">
                Open in External Tab ↗
              </a>
            </div>`
            }
          </div>
        </body>
      </html>`,
      {
        status: isBlocked ? 403 : 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': 'sandbox',
        },
      }
    );
  }
}
