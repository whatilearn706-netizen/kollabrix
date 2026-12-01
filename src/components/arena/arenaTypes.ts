import { ArenaCategory, DuelQuestion, DEFAULT_ARENA_QUESTIONS } from '@/types/arenaDuel';

export type ArenaStage = 'lobby' | 'room' | 'faceoff' | 'battle' | 'results';
export type CombatModeId = 'blitz' | 'bug_hunt' | 'web_clash' | 'custom';
export type GameProtocolId = 'breach' | 'deadzone' | 'titan_forge';
export type MatchFormat = 'single';

export interface GameProtocolMeta {
  id: GameProtocolId;
  name: string;
  badge: string;
  accentHex: string;
  tagline: string;
  rule: string;
  modelPath: string;
}

export const GAME_PROTOCOLS: GameProtocolMeta[] = [
  {
    id: 'breach',
    name: 'PROTOCOL: BREACH',
    badge: 'SPIKE VAULT · VALORANT STYLE',
    accentHex: '#FF4655',
    tagline: 'Crack all 3 laser rings to Plant the Spike before your rival breaches the Core.',
    rule: 'Each passed testcase shatters a 3D Vault firewall ring; 100% arms the Spike.',
    modelPath: '/models/ka-breach-vault.glb',
  },
  {
    id: 'deadzone',
    name: 'DEADZONE',
    badge: 'CLOSING ZONE · BGMI STYLE',
    accentHex: '#10B981',
    tagline: 'Out-code the shrinking Crimson Storm and trigger EMP or Stealth tactical drops.',
    rule: 'Passing tests secures High-Ground and unlocks EMP Jam + Stealth abilities.',
    modelPath: '/models/ka-deadzone-beacon.glb',
  },
  {
    id: 'titan_forge',
    name: 'TITAN FORGE',
    badge: '3D MECH ARMORY · FINISHER',
    accentHex: '#00F0FF',
    tagline: 'Forge your Blender 3D Mech armor & orbital cannons live with every passing test.',
    rule: 'Reactor Core → Armor Pauldrons → Twin Cannons snap online as testcases pass.',
    modelPath: '/models/ka-titan-mech.glb',
  },
];
export type EditorTab = 'html' | 'css' | 'js' | 'python' | 'java' | 'cpp';
export type AlgoLanguage = 'python' | 'cpp' | 'java';
export type StackLanguage = AlgoLanguage | 'web';

export interface BotProfile {
  name: string;
  college: string;
  branch: string;
  tag: string;
  avatarIdx: number;
  avatarEmoji: string;
  baseWpm: number;
  elo: number;
}

export const COLLEGIATE_BOT_PROFILES: BotProfile[] = [
  { name: 'rohan.dev', college: 'IIT Delhi', branch: 'CSE', tag: 'IIT DELHI', avatarIdx: 0, avatarEmoji: '', baseWpm: 62, elo: 1214 },
  { name: 'aditya_verma', college: 'DTU Delhi', branch: 'Software Eng', tag: 'DTU DELHI', avatarIdx: 0, avatarEmoji: '', baseWpm: 58, elo: 1187 },
  { name: 'tanvi_p', college: 'BITS Pilani', branch: 'CS', tag: 'BITS PILANI', avatarIdx: 0, avatarEmoji: '', baseWpm: 66, elo: 1245 },
  { name: 'kabir.cpp', college: 'IIIT Hyderabad', branch: 'CS & AI', tag: 'IIIT HYD', avatarIdx: 0, avatarEmoji: '', baseWpm: 68, elo: 1263 },
  { name: 'meera_nair', college: 'NIT Trichy', branch: 'CS', tag: 'NIT TRICHY', avatarIdx: 0, avatarEmoji: '', baseWpm: 61, elo: 1208 },
  { name: 'aryan07', college: 'IIT Bombay', branch: 'CSE', tag: 'IIT BOMBAY', avatarIdx: 0, avatarEmoji: '', baseWpm: 64, elo: 1231 },
  { name: 'sneha_k', college: 'COEP Pune', branch: 'IT', tag: 'COEP PUNE', avatarIdx: 0, avatarEmoji: '', baseWpm: 54, elo: 1164 },
  { name: 'ananya.codes', college: 'VJTI Mumbai', branch: 'IT', tag: 'VJTI MUMBAI', avatarIdx: 0, avatarEmoji: '', baseWpm: 57, elo: 1192 },
  { name: 'vikram_s', college: 'NSUT Delhi', branch: 'CSAI', tag: 'NSUT DELHI', avatarIdx: 0, avatarEmoji: '', baseWpm: 60, elo: 1219 },
  { name: 'neha_py', college: 'VIT Vellore', branch: 'CSE', tag: 'VIT VELLORE', avatarIdx: 0, avatarEmoji: '', baseWpm: 53, elo: 1148 },
  { name: 'isha.js', college: 'IIIT Bangalore', branch: 'CSE', tag: 'IIIT BLR', avatarIdx: 0, avatarEmoji: '', baseWpm: 63, elo: 1236 },
  { name: 'sid_codes', college: 'IIT Roorkee', branch: 'ECE', tag: 'IIT ROORKEE', avatarIdx: 0, avatarEmoji: '', baseWpm: 59, elo: 1204 },
  { name: 'tanya_r', college: 'Manipal IT', branch: 'CS', tag: 'MANIPAL', avatarIdx: 0, avatarEmoji: '', baseWpm: 52, elo: 1139 },
  { name: 'devansh.m', college: 'IIT Kanpur', branch: 'CSE', tag: 'IIT KANPUR', avatarIdx: 0, avatarEmoji: '', baseWpm: 69, elo: 1274 },
  { name: 'priya_ts', college: 'SRM Chennai', branch: 'CSE', tag: 'SRM TECH', avatarIdx: 0, avatarEmoji: '', baseWpm: 55, elo: 1171 },
  { name: 'karthik99', college: 'NIT Surathkal', branch: 'IT', tag: 'NITK', avatarIdx: 0, avatarEmoji: '', baseWpm: 61, elo: 1211 },
  { name: 'rhea.dev', college: 'IIIT Delhi', branch: 'CSAM', tag: 'IIIT DELHI', avatarIdx: 0, avatarEmoji: '', baseWpm: 65, elo: 1249 },
  { name: 'nikhil_dsa', college: 'Thapar Inst', branch: 'COE', tag: 'THAPAR', avatarIdx: 0, avatarEmoji: '', baseWpm: 56, elo: 1183 },
  { name: 'aditi_sh', college: 'Jadavpur Univ', branch: 'CSE', tag: 'JU KOLKATA', avatarIdx: 0, avatarEmoji: '', baseWpm: 62, elo: 1226 },
  { name: 'yash_algo', college: 'IIT BHU', branch: 'CSE', tag: 'IIT BHU', avatarIdx: 0, avatarEmoji: '', baseWpm: 67, elo: 1258 },
  { name: 'mehul.k', college: 'DAIICT', branch: 'ICT', tag: 'DAIICT', avatarIdx: 0, avatarEmoji: '', baseWpm: 58, elo: 1196 },
  { name: 'divya_web', college: 'PES Bangalore', branch: 'CSE', tag: 'PES UNIV', avatarIdx: 0, avatarEmoji: '', baseWpm: 54, elo: 1157 },
  { name: 'varun_sys', college: 'NIT Warangal', branch: 'CSE', tag: 'NIT WARANGAL', avatarIdx: 0, avatarEmoji: '', baseWpm: 63, elo: 1234 },
  { name: 'shreya.s', college: 'PEC Chandigarh', branch: 'CSE', tag: 'PEC CHD', avatarIdx: 0, avatarEmoji: '', baseWpm: 57, elo: 1189 },
  { name: 'aman_bit', college: 'BIT Mesra', branch: 'CS', tag: 'BIT MESRA', avatarIdx: 0, avatarEmoji: '', baseWpm: 56, elo: 1176 },
  { name: 'pooja_c', college: 'SSN Chennai', branch: 'CSE', tag: 'SSN', avatarIdx: 0, avatarEmoji: '', baseWpm: 55, elo: 1168 },
  { name: 'harshit98', college: 'MNNIT Allahabad', branch: 'CSE', tag: 'MNNIT', avatarIdx: 0, avatarEmoji: '', baseWpm: 64, elo: 1242 },
  { name: 'naina_io', college: 'IGDTUW Delhi', branch: 'CSE', tag: 'IGDTUW', avatarIdx: 0, avatarEmoji: '', baseWpm: 59, elo: 1202 },
  { name: 'gaurav.dev', college: 'LNMIIT Jaipur', branch: 'CCE', tag: 'LNMIIT', avatarIdx: 0, avatarEmoji: '', baseWpm: 53, elo: 1144 },
  { name: 'sakshi_k', college: 'RVCE Bangalore', branch: 'ISE', tag: 'RVCE', avatarIdx: 0, avatarEmoji: '', baseWpm: 60, elo: 1215 },
  { name: 'manav_04', college: 'NIT Calicut', branch: 'CSE', tag: 'NIT CALICUT', avatarIdx: 0, avatarEmoji: '', baseWpm: 62, elo: 1228 },
  { name: 'ritika.ts', college: 'MAIT Delhi', branch: 'CSE', tag: 'MAIT', avatarIdx: 0, avatarEmoji: '', baseWpm: 51, elo: 1132 },
  { name: 'kunal_js', college: 'BMSCE Bangalore', branch: 'CSE', tag: 'BMSCE', avatarIdx: 0, avatarEmoji: '', baseWpm: 57, elo: 1191 },
  { name: 'simran.py', college: 'TIET Patiala', branch: 'CS', tag: 'TIET', avatarIdx: 0, avatarEmoji: '', baseWpm: 58, elo: 1198 },
  { name: 'pranav_99', college: 'IIT Indore', branch: 'CSE', tag: 'IIT INDORE', avatarIdx: 0, avatarEmoji: '', baseWpm: 66, elo: 1254 },
  { name: 'kritika.v', college: 'NIT Rourkela', branch: 'CS', tag: 'NIT ROURKELA', avatarIdx: 0, avatarEmoji: '', baseWpm: 61, elo: 1221 },
];

export const KA_SIGNATURE_AVATAR = '/arena-ui/ka-signature-avatar.svg';

export const PROVING_GROUNDS_AVATARS = [
  { id: 'walker', name: 'KΛ Sentinel', image: KA_SIGNATURE_AVATAR },
] as const;

export const RANDOM_CALLSIGNS = [
  'CYBER_RONIN_99',
  'NEO_DRIFTER_X',
  'BYTE_SLAYER',
  'QUANTUM_VIPER',
  'TITAN_LOGIC',
  'SYNTAX_REAPER',
  'KRYPTIC_PULSE',
  'VOID_RUNNER',
  'BINARY_FALCON',
];

export interface ArenaStatsSummary {
  elo: number;
  wins: number;
  losses: number;
  winStreak: number;
  tier: string;
}

export interface TestCaseVerdict {
  status: 'Accepted' | 'Wrong Answer' | 'Error';
  stdout: string;
  stderr?: string;
  executionTimeMs?: number;
}

export interface OpponentSolutionBuffer {
  htmlCode?: string;
  cssCode?: string;
  jsCode?: string;
  pythonCode?: string;
  javaCode?: string;
  cppCode?: string;
}

export interface CheatAlertInfo {
  cheaterName: string;
  strikes: number;
  reason: string;
  timestamp: number;
}

/**
 * Generates an ephemeral alphanumeric callsign (mixed letters + digits) for unauthenticated guest previews.
 */
export function generateGuestCallsign(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const chars: string[] = [];
  for (let i = 0; i < 4; i++) {
    chars.push(letters[Math.floor(Math.random() * letters.length)]);
  }
  for (let i = 0; i < 4; i++) {
    chars.push(digits[Math.floor(Math.random() * digits.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return `G-${chars.join('')}`;
}

/**
 * Sanitizes any display name or email local-part into a valid Arena callsign
 * matching ^[a-zA-Z0-9_.-]+$ with spaces replaced by underscores.
 */
export function sanitizeCallsign(raw?: string | null): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_.-]/g, '')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 25);
  if (cleaned.length >= 3) return cleaned;
  return `${cleaned || 'Builder'}_KBX`.slice(0, 25);
}

/**
 * Returns a rank tier label for display in Fighter Dossier cards.
 */
export function getTierFromElo(elo: number): string {
  if (elo >= 2000) return 'APEX';
  if (elo >= 1800) return 'OBSIDIAN';
  if (elo >= 1500) return 'DIAMOND';
  if (elo >= 1300) return 'GOLD II';
  if (elo >= 1050) return 'SILVER I';
  return 'BRONZE';
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeExpectedQuestionTests(q: DuelQuestion): number {
  const ruleCount = Array.isArray(q.validationCriteria)
    ? q.validationCriteria.filter((c) => c.startsWith('rule::') || c.startsWith('ruleJson::')).length
    : 0;
  if (ruleCount > 0) return ruleCount;
  if (Array.isArray(q.testCases) && q.testCases.length > 0) {
    return q.testCases.length;
  }
  const tags = (q.tags || []).map((t) => t.toLowerCase().trim()).filter(Boolean);
  const isWebQ =
    q.arena === 'web_dev' ||
    (q.arena === 'bug_hunt' && (q.bugDomain === 'web' || Boolean(q.targetComponentHtml)));
  if (isWebQ) {
    let count = 0;
    if (tags.includes('html')) count++;
    if (tags.includes('css')) count++;
    if (tags.includes('javascript') || tags.includes('js')) count++;
    if (count > 0) return count;
    return q.targetComponentJs && q.targetComponentJs.length > 25 ? 3 : 2;
  }
  return 3;
}

export function enrichQuestion(q: DuelQuestion | null | undefined): DuelQuestion {
  if (!q) return DEFAULT_ARENA_QUESTIONS[0];
  const match = DEFAULT_ARENA_QUESTIONS.find(
    (d) => d.id === q.id || d.title.toLowerCase().trim() === q.title.toLowerCase().trim()
  );
  return {
    ...q,
    targetComponentHtml: q.targetComponentHtml || match?.targetComponentHtml || '',
    targetComponentCss: q.targetComponentCss || match?.targetComponentCss || '',
    targetComponentJs:
      q.targetComponentJs && q.targetComponentJs.trim().length > 20
        ? q.targetComponentJs
        : match?.targetComponentJs || '',
  };
}

/**
 * Returns ONLY the web editor tabs allowed for this specific challenge.
 * e.g. HTML-only -> ['html'], HTML+CSS -> ['html','css'], HTML+JS -> ['html','js'], HTML+CSS+JS -> ['html','css','js'].
 */
export function getVisibleWebTabs(q: DuelQuestion): Array<'html' | 'css' | 'js'> {
  const rawTags = (q.tags || []).map((t) => t.toLowerCase().trim()).filter(Boolean);
  const hasExplicitWebTags = rawTags.some((t) => ['html', 'css', 'js', 'javascript'].includes(t));

  if (hasExplicitWebTags) {
    const tabs: Array<'html' | 'css' | 'js'> = ['html'];
    if (rawTags.includes('css')) tabs.push('css');
    if (rawTags.includes('javascript') || rawTags.includes('js')) tabs.push('js');
    return tabs;
  }

  const tabs: Array<'html' | 'css' | 'js'> = ['html'];
  if ((q.targetComponentCss || q.starterCss || '').trim().length > 0) tabs.push('css');
  if ((q.targetComponentJs || q.starterJs || '').trim().length > 0) tabs.push('js');
  return tabs;
}

/**
 * Returns true if the question runs in Web UI mode (HTML/CSS/JS tabs + Blueprint & Live Preview).
 */
export function isWebArenaQuestion(q: DuelQuestion, mode?: CombatModeId): boolean {
  if (mode === 'web_clash') return true;
  if (q.arena === 'web_dev') return true;
  if (q.arena === 'bug_hunt') {
    return q.bugDomain === 'web' || Boolean(q.targetComponentHtml) || Boolean(q.starterHtml);
  }
  return false;
}

export function mapModeToConfig(mode: CombatModeId, stack: StackLanguage, webTags: string[]) {
  if (mode === 'web_clash' || (mode === 'custom' && stack === 'web')) {
    const tags = webTags.includes('html') ? webTags : ['html', ...webTags];
    return { arena: 'web_dev' as ArenaCategory, bugDomain: undefined, tags };
  }
  if (mode === 'bug_hunt') {
    if (stack === 'web') {
      return { arena: 'bug_hunt' as ArenaCategory, bugDomain: 'web' as const, tags: ['web'] };
    }
    return { arena: 'bug_hunt' as ArenaCategory, bugDomain: 'logic' as const, tags: [stack] };
  }
  return { arena: 'algorithms' as ArenaCategory, bugDomain: undefined, tags: [stack === 'web' ? 'python' : stack] };
}

/**
 * Computes smart default duel duration in seconds (60s for Bug Hunt, 3m/5m/10m otherwise).
 */
export function getSmartDurationSeconds(
  mode: CombatModeId,
  diff: 'easy' | 'medium' | 'hard',
  stack: StackLanguage = 'python'
): number {
  if (mode === 'bug_hunt') return 60;
  if (mode === 'web_clash' || (mode === 'custom' && stack === 'web')) return diff === 'easy' ? 300 : 600;
  if (diff === 'easy') return 180;
  if (diff === 'hard') return 600;
  return 300;
}
