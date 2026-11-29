import {
  getMasterControlSubkey,
  updateMasterControlSubkey,
} from '@/lib/admin/masterConfigStorage';

export interface StoredArenaIdentityRecord {
  callsign?: string;
  avatarId?: string;
  binaryUid?: string;
  updatedAt?: string;
}

interface BinaryCounterState {
  nextSeq: number;
}

/**
 * Atomically ensures a signed-in user has a unique, sequential binary-digit UID
 * starting at "1" (1 -> "1", 2 -> "10", 3 -> "11", 4 -> "100", 5 -> "101", ...).
 */
export async function ensureBinaryUidForUser(userId: string): Promise<string> {
  if (!userId || userId.startsWith('guest-') || userId.startsWith('p-')) {
    return '';
  }

  const [allIdentities, counter] = await Promise.all([
    getMasterControlSubkey<Record<string, StoredArenaIdentityRecord>>('arena_user_identities', {}, true),
    getMasterControlSubkey<BinaryCounterState>('arena_binary_uid_seq', { nextSeq: 1 }, true),
  ]);

  const existing = allIdentities[userId]?.binaryUid;
  if (existing && /^[01]+$/.test(existing)) {
    return existing;
  }

  // Ensure uniqueness against any already-issued binaryUid
  const used = new Set<string>();
  for (const rec of Object.values(allIdentities)) {
    if (rec?.binaryUid) used.add(rec.binaryUid);
  }

  let seq = typeof counter?.nextSeq === 'number' && counter.nextSeq >= 1 ? counter.nextSeq : 1;
  let bin = seq.toString(2);
  while (used.has(bin)) {
    seq += 1;
    bin = seq.toString(2);
  }

  const nextAll: Record<string, StoredArenaIdentityRecord> = {
    ...allIdentities,
    [userId]: {
      ...(allIdentities[userId] || {}),
      avatarId: allIdentities[userId]?.avatarId || 'walker',
      binaryUid: bin,
      updatedAt: allIdentities[userId]?.updatedAt || new Date().toISOString(),
    },
  };

  await Promise.all([
    updateMasterControlSubkey('arena_user_identities', nextAll),
    updateMasterControlSubkey('arena_binary_uid_seq', { nextSeq: seq + 1 }),
  ]);

  return bin;
}
