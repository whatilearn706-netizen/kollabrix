import { NextRequest, NextResponse } from 'next/server';
import {
  getMasterControlSubkey,
  updateMasterControlSubkey,
} from '@/lib/admin/masterConfigStorage';
import {
  ARENA_BOUNTY_CATALOG,
  getArenaDateKey,
  getBountiesForDate,
  type BountyMetric,
} from '@/lib/arena/bountyCatalog';
import { verifyAdminSession } from '@/lib/admin/adminAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export type DailyBountyProgress = Partial<Record<BountyMetric, number>>;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = (searchParams.get('userId') || '').trim();
    const dateParam = (searchParams.get('date') || '').trim() || getArenaDateKey(0);
    const includeSchedule = searchParams.get('schedule') === '1';

    const [overrides, allUserProgress] = await Promise.all([
      getMasterControlSubkey<Record<string, string[]>>('arena_bounty_schedule', {}, true),
      userId
        ? getMasterControlSubkey<Record<string, Record<string, DailyBountyProgress>>>(
            'arena_user_bounty_progress',
            {},
            true
          )
        : Promise.resolve({} as Record<string, Record<string, DailyBountyProgress>>),
    ]);

    const { bounties, isOverridden } = getBountiesForDate(dateParam, overrides);
    const userProgress: DailyBountyProgress =
      (userId && allUserProgress[userId]?.[dateParam]) || {};

    let scheduleDays: Array<{
      date: string;
      isOverridden: boolean;
      bounties: typeof bounties;
    }> = [];

    if (includeSchedule) {
      scheduleDays = Array.from({ length: 14 }).map((_, offset) => {
        const d = getArenaDateKey(offset);
        const res = getBountiesForDate(d, overrides);
        return { date: d, isOverridden: res.isOverridden, bounties: res.bounties };
      });
    }

    return NextResponse.json(
      {
        success: true,
        date: dateParam,
        isOverridden,
        bounties,
        progress: userProgress,
        catalogCount: ARENA_BOUNTY_CATALOG.length,
        ...(includeSchedule ? { catalog: ARENA_BOUNTY_CATALOG, scheduleDays } : {}),
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load arena bounties' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAdminSession(request);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Only administrators can update arena bounties.' },
        { status: auth.status || 403 }
      );
    }

    const body = await request.json();
    const action = String(body?.action || '').trim();
    const date = String(body?.date || getArenaDateKey(0)).trim();

    const overrides = await getMasterControlSubkey<Record<string, string[]>>(
      'arena_bounty_schedule',
      {},
      true
    );

    if (action === 'set_date_schedule') {
      const bountyIds = Array.isArray(body?.bountyIds)
        ? body.bountyIds.map((x: any) => String(x)).slice(0, 5)
        : [];
      if (bountyIds.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Select 1 to 5 bounties for this date.' },
          { status: 400 }
        );
      }
      const next = { ...overrides, [date]: bountyIds };
      await updateMasterControlSubkey('arena_bounty_schedule', next);
      return NextResponse.json({ success: true, date, ...getBountiesForDate(date, next) });
    }

    if (action === 'reset_date_schedule') {
      const next = { ...overrides };
      delete next[date];
      await updateMasterControlSubkey('arena_bounty_schedule', next);
      return NextResponse.json({ success: true, date, ...getBountiesForDate(date, next) });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update bounty schedule' },
      { status: 500 }
    );
  }
}
