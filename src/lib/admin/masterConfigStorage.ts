import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_ANON_KEY,
} from '@/lib/supabase/isConfigured';
import { getStrictServiceClient } from '@/lib/security/serverAuth';

const MASTER_KEY = 'site_master_control_config';
const PRIVATE_CONFIG_KEY = 'site_private_server_config';

export const RESTRICTED_MASTER_SUBKEYS = new Set([
  'campusPasscode',
  'razorpaySettings',
  'security',
  'icpc_telegram_config',
  'facultySettings',
  'sparkSettings',
  'feedbacks',
  'suspended_users',
]);

// In-memory cache to prevent excessive Supabase Egress & Log Ingestion
let cachedMasterRecord: Record<string, any> | null = null;
let cacheTimestamp = 0;
let cachedPrivateRecord: Record<string, any> | null = null;
let privateCacheTimestamp = 0;
const CACHE_TTL_MS = 20_000; // 20 seconds TTL

export function invalidateMasterControlCache() {
  cachedMasterRecord = null;
  cacheTimestamp = 0;
  cachedPrivateRecord = null;
  privateCacheTimestamp = 0;
}

function getPublicReadClient() {
  const strict = getStrictServiceClient();
  if (strict) return strict;
  if (!isSupabaseConfigured()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createSupabaseClient(url, anonKey, {
    auth: { persistSession: false },
  });
}

/**
 * Strips server-only secrets, blocklists, tokens, passcodes, and PII from a master config object
 * before it can ever be serialized to an unauthenticated client response.
 */
export function sanitizePublicMasterConfig(
  record: Record<string, any>
): Record<string, any> {
  if (!record || typeof record !== 'object') return {};
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(record)) {
    if (RESTRICTED_MASTER_SUBKEYS.has(key)) continue;
    clean[key] = value;
  }
  return clean;
}

/**
 * Authoritative Master Configuration Reader
 * Fetches the site_master_control_config row from platform_settings with 20s in-memory caching
 */
export async function getMasterControlRecord(forceFresh = false): Promise<Record<string, any>> {
  // Check in-memory cache first to avoid repeated Supabase egress unless fresh read requested
  const now = Date.now();
  if (!forceFresh && cachedMasterRecord && (now - cacheTimestamp < CACHE_TTL_MS)) {
    return cachedMasterRecord;
  }

  const client = getPublicReadClient();
  if (!client) return cachedMasterRecord || {};

  try {
    const { data, error } = await client
      .from('platform_settings')
      .select('value')
      .eq('key', MASTER_KEY)
      .maybeSingle();

    if (error) {
      console.warn('Error reading site_master_control_config:', error.message);
      return cachedMasterRecord || {};
    }

    if (data?.value && typeof data.value === 'object') {
      cachedMasterRecord = data.value;
      cacheTimestamp = now;
      return data.value;
    }
  } catch (err: any) {
    console.warn('Exception reading site_master_control_config:', err.message);
  }

  return cachedMasterRecord || {};
}

/**
 * Fetch a specific subkey from site_master_control_config
 */
export async function getMasterControlSubkey<T>(
  subkey: string,
  fallback: T,
  forceFresh = false
): Promise<T> {
  const master = await getMasterControlRecord(forceFresh);
  if (master && master[subkey] !== undefined && master[subkey] !== null) {
    return master[subkey] as T;
  }
  return fallback;
}

/**
 * Authoritative Master Configuration Updater
 * Updates a specific subkey inside site_master_control_config via a standard Postgres UPDATE (PATCH)
 * which bypasses insert RLS restrictions on platform_settings.
 */
export async function updateMasterControlSubkey(
  subkey: string,
  subvalue: any
): Promise<{ success: boolean; error?: string; updatedRecord?: Record<string, any> }> {
  if (RESTRICTED_MASTER_SUBKEYS.has(subkey)) {
    return updatePrivateServerConfigSubkey(subkey, subvalue);
  }
  const client = getStrictServiceClient();
  if (!client) {
    return { success: false, error: 'Database service credentials unavailable' };
  }

  try {
    // 1. Read fresh master value so concurrent updates don't overwrite other keys
    const currentMaster = await getMasterControlRecord(true);

    // 2. Merge subkey and scrub any legacy restricted subkeys out of public row
    const newMaster = sanitizePublicMasterConfig({
      ...currentMaster,
      [subkey]: subvalue,
    });

    // 3. Issue authoritative UPDATE query
    const { error } = await client
      .from('platform_settings')
      .update({
        value: newMaster,
        updated_at: new Date().toISOString(),
      })
      .eq('key', MASTER_KEY);

    if (error) {
      console.warn(`Could not update master control subkey "${subkey}":`, error.message);
      return { success: false, error: error.message };
    }

    // Refresh cache immediately
    cachedMasterRecord = newMaster;
    cacheTimestamp = Date.now();

    return { success: true, updatedRecord: newMaster };
  } catch (err: any) {
    console.warn(`Exception updating master control subkey "${subkey}":`, err.message);
    return { success: false, error: err.message || 'Database update failed' };
  }
}

/**
 * Authoritative Full Master Control Updater
 */
export async function updateFullMasterControl(
  fullConfig: Record<string, any>
): Promise<{ success: boolean; error?: string }> {
  const client = getStrictServiceClient();
  if (!client) {
    return { success: false, error: 'Database service credentials unavailable' };
  }

  try {
    const currentMaster = await getMasterControlRecord(true);
    const merged = {
      ...currentMaster,
      ...fullConfig,
    };

    // Route any restricted secret subkeys into server-only private storage
    for (const restrictedKey of Array.from(RESTRICTED_MASTER_SUBKEYS)) {
      if (merged[restrictedKey] !== undefined) {
        await updatePrivateServerConfigSubkey(restrictedKey, merged[restrictedKey]);
      }
    }

    const sanitizedMaster = sanitizePublicMasterConfig(merged);

    const { error } = await client
      .from('platform_settings')
      .update({
        value: sanitizedMaster,
        updated_at: new Date().toISOString(),
      })
      .eq('key', MASTER_KEY);

    if (error) {
      console.warn('Could not update full master control:', error.message);
      return { success: false, error: error.message };
    }

    cachedMasterRecord = sanitizedMaster;
    cacheTimestamp = Date.now();

    return { success: true };
  } catch (err: any) {
    console.warn('Exception updating full master control:', err.message);
    return { success: false, error: err.message || 'Database update failed' };
  }
}

/**
 * Reads a server-only private configuration subkey from `site_private_server_config`,
 * gracefully migrating/reading from legacy `site_master_control_config` if not yet moved.
 */
export async function getPrivateServerConfigSubkey<T>(
  subkey: string,
  fallback: T,
  forceFresh = false
): Promise<T> {
  const now = Date.now();
  if (!forceFresh && cachedPrivateRecord && now - privateCacheTimestamp < CACHE_TTL_MS) {
    if (cachedPrivateRecord[subkey] !== undefined && cachedPrivateRecord[subkey] !== null) {
      return cachedPrivateRecord[subkey] as T;
    }
  }

  const client = getStrictServiceClient();
  if (client) {
    try {
      const { data } = await client
        .from('platform_settings')
        .select('value')
        .eq('key', PRIVATE_CONFIG_KEY)
        .maybeSingle();

      if (data?.value && typeof data.value === 'object') {
        cachedPrivateRecord = data.value;
        privateCacheTimestamp = now;
        if (data.value[subkey] !== undefined && data.value[subkey] !== null) {
          return data.value[subkey] as T;
        }
      }
    } catch {}
  }

  return getMasterControlSubkey<T>(subkey, fallback, forceFresh);
}

/**
 * Persists a server-only secret subkey into `site_private_server_config` and
 * scrubs it from public `site_master_control_config` if present.
 */
export async function updatePrivateServerConfigSubkey(
  subkey: string,
  subvalue: any
): Promise<{ success: boolean; error?: string; updatedRecord?: Record<string, any> }> {
  const client = getStrictServiceClient();
  if (!client) {
    return { success: false, error: 'Database service credentials unavailable' };
  }

  try {
    const { data: existingRow } = await client
      .from('platform_settings')
      .select('value')
      .eq('key', PRIVATE_CONFIG_KEY)
      .maybeSingle();

    const currentPrivate =
      existingRow?.value && typeof existingRow.value === 'object' ? existingRow.value : {};
    const nextPrivate = {
      ...currentPrivate,
      [subkey]: subvalue,
    };

    const { error } = await client.from('platform_settings').upsert(
      {
        key: PRIVATE_CONFIG_KEY,
        value: nextPrivate,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );

    if (error) {
      return { success: false, error: error.message };
    }

    cachedPrivateRecord = nextPrivate;
    privateCacheTimestamp = Date.now();

    // Scrub restricted key out of public site_master_control_config row
    const currentMaster = await getMasterControlRecord(true);
    if (RESTRICTED_MASTER_SUBKEYS.has(subkey) && currentMaster[subkey] !== undefined) {
      const scrubbed = sanitizePublicMasterConfig(currentMaster);
      await client
        .from('platform_settings')
        .update({ value: scrubbed, updated_at: new Date().toISOString() })
        .eq('key', MASTER_KEY);
      cachedMasterRecord = scrubbed;
      cacheTimestamp = Date.now();
    }

    return { success: true, updatedRecord: nextPrivate };
  } catch (err: any) {
    return { success: false, error: err.message || 'Private config update failed' };
  }
}
