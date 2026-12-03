import { NextRequest, NextResponse } from 'next/server';
import path from 'node:path';
import { isR2Configured, uploadBufferToR2 } from '@/lib/storage/r2';
import { getStrictServiceClient, resolveVerifiedSupabaseUser } from '@/lib/security/serverAuth';
import { checkIpRateLimit } from '@/lib/security/ipRateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_BUCKETS = new Set([
  'platform-assets',
  'hackathon-banners',
  'avatars',
  'uploads',
  'verifications',
]);

function detectSafeFileType(
  buffer: Buffer,
  lowerName: string
): { mime: string; ext: string } | null {
  if (buffer.length < 4) return null;

  // Explicitly block active web content extensions (XSS)
  if (/\.(svg|html?|xhtml|js|mjs|cjs|xml|swf|php|asp|jsp|exe|bat|sh|cmd|dll|ps1)$/i.test(lowerName)) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: '.png' };
  }
  // GIF: GIF87a / GIF89a
  if (
    buffer.length >= 6 &&
    (buffer.subarray(0, 6).toString('ascii') === 'GIF87a' ||
      buffer.subarray(0, 6).toString('ascii') === 'GIF89a')
  ) {
    return { mime: 'image/gif', ext: '.gif' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }
  // PDF: %PDF-
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mime: 'application/pdf', ext: '.pdf' };
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await resolveVerifiedSupabaseUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 });
    }

    const rate = checkIpRateLimit(`upload:${user.id}`, 30, 10 * 60 * 1000, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: 'Upload rate limit exceeded. Please wait before retrying.' },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const folder = (formData.get('folder') as string) || 'uploads';
    const requestedBucket = ((formData.get('bucket') as string) || 'platform-assets').trim();
    const bucket = ALLOWED_BUCKETS.has(requestedBucket) ? requestedBucket : 'platform-assets';

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file provided.' }, { status: 400 });
    }

    // ── File Security Shield ──
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: 'File size exceeds maximum permitted limit (10MB).' },
        { status: 400 }
      );
    }

    const rawName = path.basename(file.name || 'upload.bin');
    const lowerName = rawName.toLowerCase();
    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectSafeFileType(buffer, lowerName);

    if (!detected) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unsupported or unsafe file format. Only verified PNG, JPEG, WEBP, GIF images and PDF documents are allowed.',
        },
        { status: 400 }
      );
    }

    // Sanitize folder path against directory traversal and scope filename to uploader
    const safeFolder =
      folder
        .replace(/[^a-zA-Z0-9_\-/]/g, '')
        .replace(/\.\./g, '')
        .replace(/^\/+|\/+$/g, '')
        .slice(0, 40) || 'uploads';
    const baseClean = rawName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'asset';
    const fileName = `${user.id.slice(0, 8)}_${baseClean}${detected.ext}`;
    const contentType = detected.mime;

    // 1. Primary: Cloudflare R2 (Unlimited Egress, $0 bandwidth costs)
    if (isR2Configured()) {
      try {
        const publicUrl = await uploadBufferToR2(buffer, fileName, contentType, safeFolder);
        return NextResponse.json({
          success: true,
          url: publicUrl,
          provider: 'cloudflare-r2',
        });
      } catch (r2Err: any) {
        console.warn('Cloudflare R2 upload error, attempting fallback:', r2Err);
      }
    }

    // 2. Secondary: Supabase Storage fallback
    const supabaseAdmin = getStrictServiceClient();
    const filePath = `${safeFolder}/${Date.now()}_${fileName}`;

    if (supabaseAdmin) {
      try {
        const { data, error: sbErr } = await supabaseAdmin.storage
          .from(bucket)
          .upload(filePath, buffer, {
            contentType,
            cacheControl: '3600',
            upsert: false,
          });

        if (!sbErr && data) {
          const { data: urlData } = supabaseAdmin.storage.from(bucket).getPublicUrl(data.path);
          if (urlData?.publicUrl) {
            return NextResponse.json({
              success: true,
              url: urlData.publicUrl,
              provider: 'supabase',
            });
          }
        }
      } catch (sbErr: any) {
        console.warn('Supabase storage upload error:', sbErr);
      }
    }

    // 3. Fallback: Base64 data URL
    const base64 = `data:${contentType};base64,${buffer.toString('base64')}`;
    return NextResponse.json({
      success: true,
      url: base64,
      provider: 'base64-fallback',
      isFallback: true,
    });
  } catch (err: any) {
    console.error('File upload server route error:', err);
    return NextResponse.json({ success: false, error: err.message || 'Upload failed' }, { status: 500 });
  }
}
