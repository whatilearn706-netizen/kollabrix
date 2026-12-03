import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/lib/supabase/isConfigured';
import { sanitizePublicMasterConfig } from '@/lib/admin/masterConfigStorage';
import {
  DEFAULT_MASTER_CONTROL_CONFIG,
  MasterControlConfig,
} from '@/types/masterControl';

export const runtime = 'nodejs';
export const revalidate = 120; // 2-minute edge cache to protect database egress

const MASTER_KEY = 'site_master_control_config';

const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
};

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
};

export async function GET(request: NextRequest) {
  try {
    let config: MasterControlConfig = DEFAULT_MASTER_CONTROL_CONFIG;
    let fromDb = false;

    if (isSupabaseConfigured()) {
      try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
        const supabaseKey =
          process.env.SUPABASE_SERVICE_ROLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
          '';

        const client = createSupabaseClient(supabaseUrl, supabaseKey, {
          auth: { persistSession: false },
        });

        const { data: row } = await client
          .from('platform_settings')
          .select('value')
          .eq('key', MASTER_KEY)
          .maybeSingle();

        if (row?.value) {
          fromDb = true;
          const safeRow = sanitizePublicMasterConfig(row.value);
          config = {
            ...DEFAULT_MASTER_CONTROL_CONFIG,
            ...safeRow,
            banner: { ...DEFAULT_MASTER_CONTROL_CONFIG.banner, ...(safeRow.banner || {}) },
            sections: { ...DEFAULT_MASTER_CONTROL_CONFIG.sections, ...(safeRow.sections || {}) },
            colleges: Array.isArray(safeRow.colleges) ? safeRow.colleges : DEFAULT_MASTER_CONTROL_CONFIG.colleges,
            badges: Array.isArray(safeRow.badges) ? safeRow.badges : DEFAULT_MASTER_CONTROL_CONFIG.badges,
            maintenance: { ...DEFAULT_MASTER_CONTROL_CONFIG.maintenance, ...(safeRow.maintenance || {}) },
            workspaceFeatures: { ...DEFAULT_MASTER_CONTROL_CONFIG.workspaceFeatures, ...(safeRow.workspaceFeatures || {}) },
            customSection: { ...DEFAULT_MASTER_CONTROL_CONFIG.customSection, ...(safeRow.customSection || {}) },
            studentTools: { ...DEFAULT_MASTER_CONTROL_CONFIG.studentTools, ...(safeRow.studentTools || {}) },
            visualTemplates: { ...DEFAULT_MASTER_CONTROL_CONFIG.visualTemplates!, ...(safeRow.visualTemplates || {}) },
            featuredDeckCards: Array.isArray(safeRow.featuredDeckCards) ? safeRow.featuredDeckCards : (DEFAULT_MASTER_CONTROL_CONFIG.featuredDeckCards || []),
            featuredHackathonBadges: Array.isArray(safeRow.featuredHackathonBadges) ? safeRow.featuredHackathonBadges : (DEFAULT_MASTER_CONTROL_CONFIG.featuredHackathonBadges || []),
            featuredHackathonBadgesEnabled: safeRow.featuredHackathonBadgesEnabled ?? (safeRow.sections?.hackathonBadges ?? false),
          };
        }
      } catch (dbErr) {
        console.warn('Could not read master control config from platform_settings:', dbErr);
      }
    }

    // Ensure brand name is migrated to Kollabrix
    if (config.banner) {
      if (config.banner.text) {
        config.banner.text = config.banner.text.replace(/Linkora/gi, 'Kollabrix');
      }
      if (config.banner.linkText) {
        config.banner.linkText = config.banner.linkText.replace(/Linkora/gi, 'Kollabrix');
      }
    }

    const isAdminRequest = request.nextUrl.searchParams.has('admin') || request.nextUrl.searchParams.has('_t');
    const responseHeaders = isAdminRequest ? NO_CACHE_HEADERS : CACHE_HEADERS;

    return NextResponse.json(
      {
        success: true,
        fromDb,
        config,
      },
      {
        headers: responseHeaders,
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        success: true,
        fromDb: false,
        config: DEFAULT_MASTER_CONTROL_CONFIG,
      },
      {
        headers: NO_CACHE_HEADERS,
      }
    );
  }
}
