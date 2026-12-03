import { NextRequest, NextResponse } from 'next/server';
import { analyzeBannerForBadge } from '@/lib/bannerToBadgeAI';
import { verifyAdminSession } from '@/lib/admin/adminAuth';

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { success: false, error: auth.error || 'Unauthorized' },
      { status: auth.status || 403 }
    );
  }

  try {
    const body = await req.json();
    const { bannerUrl, title, organizer, description, prizePool } = body || {};

    const analysis = analyzeBannerForBadge({
      bannerUrl,
      title,
      organizer,
      description,
      prizePool,
    });

    return NextResponse.json({
      success: true,
      analysis,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to analyze banner' },
      { status: 500 }
    );
  }
}
