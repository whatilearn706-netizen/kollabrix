'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bug,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Globe,
  Loader2,
  Play,
  RotateCcw,
  Shield,
  Swords,
  Terminal,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { KA_SIGNATURE_AVATAR, type BotProfile, type CombatModeId, type StackLanguage } from './arenaTypes';

type ArenaDifficulty = 'easy' | 'medium' | 'hard';

interface CodeStrikeInteractiveBoardProps {
  combatMode?: CombatModeId;
  playerName: string;
  avatarUrl: string;
  elo: number;
  timeLimit: number;
  difficulty: ArenaDifficulty;
  algoLanguage: StackLanguage;
  webTags?: string[];
  inlineSearching: boolean;
  faceOffStatus: 'scanning' | 'locked' | 'countdown';
  countdownNum: number | 'COMPILE!';
  rivalProfile: BotProfile;
  roomStageActive?: boolean;
  roomCode?: string;
  isHost?: boolean;
  roomData?: any;
  lobbyNotice?: string;
  onChangeTime: (secs: number) => void;
  onChangeDifficulty: (diff: ArenaDifficulty) => void;
  onChangeLanguage: (lang: StackLanguage) => void;
  onToggleWebTag?: (tag: string) => void;
  onBack: () => void;
  onLaunchLiveDuel: () => void;
  onCreateCustomRoom?: (modeOverride: CombatModeId) => Promise<string | null> | void;
  onStartCustomMatch?: () => void;
  onCancelSearch: () => void;
  onOpenHome?: () => void;
  onOpenHistory?: () => void;
  onOpenIdentity?: () => void;
}

interface ModeDemoConfig {
  title: string;
  fileName: string;
  boringToken: string;
  duelToken: string;
  part1: string;
  errorTitle: string;
  passBanner: string;
  passCases: [string, string, string];
}

const MODE_DEMO_CONFIG: Record<string, ModeDemoConfig> = {
  blitz: {
    title: '1V1 CODE DUEL',
    fileName: 'duel_check.py',
    boringToken: '"boring_leetcode"',
    duelToken: '"1v1_code_duel"',
    part1: `# 1v1 CODE DUEL // KOLLABRIX ARENA
# 2:00 AM. Still grinding boring LeetCode alone?

mode = "boring_leetcode"

def enter_arena(mode):
    if mode == "boring_leetcode":
        raise Exception("Zero adrenaline. Grinding alone is boring.")
    return "3/3 Test Cases Passed — Enjoying 1v1 with friends!"

print(enter_arena(mode))`,
    errorTitle: 'RuntimeError: BORING_LEETCODE_ERR — Zero adrenaline. Grinding alone is boring!',
    passBanner: '3/3 TEST CASES PASSED — Welcome to 1v1 Code Duel!',
    passCases: [
      'Case 1: Live 1v1 Sync ................... PASS (12ms)',
      'Case 2: Rival Pressure .................. PASS (18ms)',
      'Case 3: Enjoying With Friends ........... PASS (9ms)',
    ],
  },
  bug_hunt: {
    title: 'BUG HUNT',
    fileName: 'bug_hunt_check.py',
    boringToken: '"boring_solo"',
    duelToken: '"bug_hunt"',
    part1: `# BUG HUNT // KOLLABRIX ARENA
# Tired of debugging alone with zero pressure?

mode = "boring_solo"

def start_bug_hunt(mode):
    if mode == "boring_solo":
        raise Exception("No rival to out-debug. Solo debugging is flat.")
    return "3/3 Test Cases Passed — Live Bug Hunt Active!"

print(start_bug_hunt(mode))`,
    errorTitle: 'RuntimeError: SOLO_DEBUG_ERR — No rival to out-debug. Solo debugging is flat!',
    passBanner: '3/3 TEST CASES PASSED — Bug Hunt Ready!',
    passCases: [
      'Case 1: Bug Detection Speed ............. PASS (11ms)',
      'Case 2: Clean Patch Verified ............ PASS (16ms)',
      'Case 3: Live Rival Hunt ................. PASS (8ms)',
    ],
  },
  web_clash: {
    title: 'WEB CLASH',
    fileName: 'web_clash_check.js',
    boringToken: '"boring_solo"',
    duelToken: '"web_clash"',
    part1: `// WEB CLASH // KOLLABRIX ARENA
// Why build static UI clones when you can clash live?

const mode = "boring_solo";

function startWebClash(mode) {
  if (mode === "boring_solo") {
    throw new Error("Static UI practice has zero momentum.");
  }
  return "3/3 Test Cases Passed — HTML, CSS & JS Ready!";
}

console.log(startWebClash(mode));`,
    errorTitle: 'Error: STATIC_UI_ERR — Static UI practice has zero momentum!',
    passBanner: '3/3 TEST CASES PASSED — Web Clash Ready!',
    passCases: [
      'Case 1: HTML Structure Match ............. PASS (10ms)',
      'Case 2: Responsive CSS Styling ........... PASS (14ms)',
      'Case 3: Interactive JS Logic ............. PASS (7ms)',
    ],
  },
  custom: {
    title: 'CUSTOM RIVAL',
    fileName: 'custom_rival.py',
    boringToken: '"solo_practice"',
    duelToken: '"custom_rival"',
    part1: `# CUSTOM RIVAL // KOLLABRIX ARENA
# Invite a friend with your exact time, level & language rules

mode = "solo_practice"

def launch_custom_room(mode):
    if mode == "solo_practice":
        raise Exception("Room empty. Invite a friend to start!")
    return "3/3 Test Cases Passed — Custom Room Ready!"

print(launch_custom_room(mode))`,
    errorTitle: 'RuntimeError: EMPTY_ROOM_ERR — Invite a friend to launch!',
    passBanner: '3/3 TEST CASES PASSED — Custom Room Ready!',
    passCases: [
      'Case 1: Custom Ruleset Locked ............ PASS (9ms)',
      'Case 2: Private Invite Link Ready ........ PASS (12ms)',
      'Case 3: Zero-Bot Fair Match .............. PASS (8ms)',
    ],
  },
};

const CRYSTAL_META: Record<
  string,
  { symbol: string; label: string; color: string; glow: string }
> = {
  python: {
    symbol: 'PY',
    label: 'Python',
    color: 'from-[#38BDF8] via-[#3B82F6] to-emerald-400 text-cyan-100 border-cyan-300/60',
    glow: 'shadow-[0_0_45px_rgba(56,189,248,0.45)]',
  },
  java: {
    symbol: 'J',
    label: 'Java',
    color: 'from-amber-400 via-orange-500 to-rose-500 text-amber-100 border-amber-300/60',
    glow: 'shadow-[0_0_45px_rgba(251,146,60,0.45)]',
  },
  cpp: {
    symbol: 'C',
    label: 'C++',
    color: 'from-indigo-400 via-blue-500 to-cyan-400 text-indigo-100 border-indigo-300/60',
    glow: 'shadow-[0_0_45px_rgba(99,102,241,0.45)]',
  },
  web: {
    symbol: 'WEB',
    label: 'Web Dev',
    color: 'from-cyan-400 via-sky-500 to-blue-500 text-cyan-100 border-cyan-300/60',
    glow: 'shadow-[0_0_45px_rgba(56,189,248,0.45)]',
  },
};

const TIME_OPTIONS = [
  { label: '3 min', secs: 180 },
  { label: '5 min', secs: 300 },
  { label: '10 min', secs: 600 },
];

const LEVEL_OPTIONS: Array<{ id: ArenaDifficulty; label: string }> = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

const ALGO_LANG_OPTIONS: Array<{ id: StackLanguage; label: string }> = [
  { id: 'python', label: 'Python' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
];

const FOUR_LANG_OPTIONS: Array<{ id: StackLanguage; label: string }> = [
  { id: 'python', label: 'Python' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'web', label: 'Web Dev' },
];

const WEB_STACK_OPTIONS: Array<{ id: string; label: string; badge: string; badgeClass: string }> = [
  {
    id: 'html',
    label: 'HTML',
    badge: 'H5',
    badgeClass: 'bg-orange-500/25 border-orange-400/50 text-orange-300',
  },
  {
    id: 'css',
    label: 'CSS',
    badge: 'C3',
    badgeClass: 'bg-sky-500/25 border-sky-400/50 text-sky-300',
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    badge: 'JS',
    badgeClass: 'bg-yellow-500/25 border-yellow-400/50 text-yellow-300',
  },
];

function LanguageIcon({ lang }: { lang: StackLanguage }) {
  if (lang === 'python') {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none">
        <path
          d="M11.9 2C7.8 2 8.1 3.8 8.1 3.8V5.9H12V6.6H6.5C6.5 6.6 4 6.3 4 10.3C4 14.3 6.2 14.1 6.2 14.1H7.5V12.2C7.5 12.2 7.4 10 9.7 10H13.5C13.5 10 15.6 10 15.6 8V4.4C15.6 4.4 15.9 2 11.9 2Z"
          fill="#38BDF8"
        />
        <path
          d="M12.1 22C16.2 22 15.9 20.2 15.9 20.2V18.1H12V17.4H17.5C17.5 17.4 20 17.7 20 13.7C20 9.7 17.8 9.9 17.8 9.9H16.5V11.8C16.5 11.8 16.6 14 14.3 14H10.5C10.5 14 8.4 14 8.4 16V19.6C8.4 19.6 8.1 22 12.1 22Z"
          fill="#FACC15"
        />
      </svg>
    );
  }
  if (lang === 'cpp') {
    return (
      <span className="w-4 h-4 rounded bg-blue-500/25 border border-blue-400/50 text-[8.5px] font-black text-[#60A5FA] inline-flex items-center justify-center shrink-0">
        C+
      </span>
    );
  }
  if (lang === 'java') {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none">
        <path
          d="M9 17C9 17 7.5 17.9 10.1 18.2C13.2 18.5 14.8 18.2 18 17.2M10.5 14.2C10.5 14.2 8.8 15 11.6 15.3C13.8 15.5 15.5 15.3 17.5 14.5"
          stroke="#60A5FA"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M13.5 4.5C14.8 6.2 11.5 7.6 12.2 9.8C12.7 11.2 14.5 11.8 13.8 13M10.2 6.8C11 8 9 9.2 9.8 10.8"
          stroke="#FB923C"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M6.5 19.8C10.2 21 15.8 20.9 19 19.5"
          stroke="#60A5FA"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return <Globe className="w-4 h-4 text-[#38BDF8] shrink-0" />;
}

type RunState = 'idle' | 'error' | 'passed';

/**
 * Interactive Pre-Duel Coding Sandbox matching the split-card layout in Kollabrix's dark theme:
 * - Clean top bar with Official Kollabrix BrandLogo (no search bar)
 * - Left: Numbered Code Editor card + Separate Compiler Output / Test Results card
 * - Right: Floating Match Setup card with language icons + inline crystal matchmaking
 */
export function CodeStrikeInteractiveBoard({
  combatMode = 'blitz',
  playerName,
  avatarUrl,
  elo,
  timeLimit,
  difficulty,
  algoLanguage,
  webTags = ['html', 'css', 'javascript'],
  inlineSearching,
  faceOffStatus,
  countdownNum,
  rivalProfile,
  roomStageActive = false,
  roomCode = '',
  isHost = true,
  roomData,
  lobbyNotice = '',
  onChangeTime,
  onChangeDifficulty,
  onChangeLanguage,
  onToggleWebTag,
  onBack,
  onLaunchLiveDuel,
  onCreateCustomRoom,
  onStartCustomMatch,
  onCancelSearch,
  onOpenHome,
  onOpenHistory,
  onOpenIdentity,
}: CodeStrikeInteractiveBoardProps) {
  const isWebClash = combatMode === 'web_clash';
  const isBugHunt = combatMode === 'bug_hunt';
  const isCustomMode = combatMode === 'custom';
  const [customBugHunt, setCustomBugHunt] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);

  const effectiveCustomMode: CombatModeId = customBugHunt
    ? 'bug_hunt'
    : algoLanguage === 'web'
      ? 'web_clash'
      : 'blitz';

  const modeMeta = MODE_DEMO_CONFIG[combatMode] || MODE_DEMO_CONFIG.blitz;
  const runCmdPrefix = isWebClash || algoLanguage === 'web' ? 'node' : 'python3';
  const part1 = modeMeta.part1;
  const part2 = part1.replace(modeMeta.boringToken, modeMeta.duelToken);

  // Only reset 'web' back to 'python' in strict Algorithms 1v1 Code Duel mode
  useEffect(() => {
    if (isWebClash && algoLanguage !== 'web') {
      onChangeLanguage('web');
    } else if (combatMode === 'blitz' && algoLanguage === 'web') {
      onChangeLanguage('python');
    }
  }, [combatMode, isWebClash, algoLanguage]);

  const handleCopyInviteLink = () => {
    if (!roomCode) return;
    const shareUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/arena?room=${roomCode}` : roomCode;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleCreateCustom = async () => {
    if (!onCreateCustomRoom) return;
    setCreatingRoom(true);
    try {
      await onCreateCustomRoom(effectiveCustomMode);
    } finally {
      setCreatingRoom(false);
    }
  };

  const alphaPlayers: Array<{ id: string; name: string }> = roomData?.alphaPlayers || [
    { id: 'host', name: playerName },
  ];
  const omegaPlayers: Array<{ id: string; name: string }> = (
    roomData?.omegaPlayers || []
  ).filter((p: any) => p?.id !== 'bot-rival');
  const teammateJoined = omegaPlayers.length > 0;
  const pairedContender = isHost ? omegaPlayers[0] : alphaPlayers[0];

  const [code, setCode] = useState('');
  const [autoPlaying, setAutoPlaying] = useState(true);
  const [demoCycle, setDemoCycle] = useState(0);
  const [runState, setRunState] = useState<RunState>('idle');
  const [outputTab, setOutputTab] = useState<'output' | 'tests'>('output');
  const [outputLines, setOutputLines] = useState<string[]>([
    `> ${runCmdPrefix} ${modeMeta.fileName}`,
    '$ Running your code...',
    '$ Waiting for opponent...',
  ]);

  const executeCode = (src: string) => {
    const normalized = src.replace(/\s+/g, ' ');
    const boringRegex = new RegExp(`mode\\s*=\\s*["']${modeMeta.boringToken.slice(1, -1)}["']`);
    const hasBoring = boringRegex.test(normalized);
    const hasDuel = /mode\s*=\s*["'][^"']+["']/.test(normalized) && !hasBoring;

    if (hasBoring || !hasDuel) {
      setRunState('error');
      setOutputLines([
        `> ${runCmdPrefix} ${modeMeta.fileName}`,
        '$ Traceback (most recent call last):',
        `$   File "${modeMeta.fileName}", line 7, in <module>`,
        `$ ❌ ${modeMeta.errorTitle}`,
      ]);
      return;
    }

    setRunState('passed');
    setOutputLines([
      `> ${runCmdPrefix} ${modeMeta.fileName}`,
      '$ Compiling & running 3 live test cases...',
      ...modeMeta.passCases.map((c) => `$ ✓ ${c}`),
      `$ ✅ ${modeMeta.passBanner}`,
    ]);
  };

  useEffect(() => {
    if (!autoPlaying) return;

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const sleep = (ms: number) =>
      new Promise<void>((res) => {
        const t = setTimeout(res, ms);
        timers.push(t);
      });

    (async () => {
      setRunState('idle');
      setOutputLines([
        `> ${runCmdPrefix} ${modeMeta.fileName}`,
        '$ Running your code...',
        '$ Waiting for opponent...',
      ]);
      setCode('');

      for (let i = 4; i <= part1.length; i += 4) {
        if (cancelled) return;
        setCode(part1.slice(0, i));
        await sleep(16);
      }
      if (cancelled) return;
      setCode(part1);
      await sleep(350);
      if (cancelled) return;

      executeCode(part1);
      await sleep(1500);
      if (cancelled) return;

      const idxStart = part1.indexOf(modeMeta.boringToken);
      const prefix = part1.slice(0, idxStart);
      const suffix = part1.slice(idxStart + modeMeta.boringToken.length);
      const targetWord = modeMeta.duelToken;

      for (let len = modeMeta.boringToken.length; len >= 1; len -= 2) {
        if (cancelled) return;
        setCode(prefix + modeMeta.boringToken.slice(0, len) + suffix);
        await sleep(28);
      }
      for (let len = 1; len <= targetWord.length; len += 2) {
        if (cancelled) return;
        setCode(prefix + targetWord.slice(0, len) + suffix);
        await sleep(30);
      }
      if (cancelled) return;
      setCode(part2);
      await sleep(350);
      if (cancelled) return;

      executeCode(part2);
      await sleep(3600);
      if (cancelled) return;

      setDemoCycle((c) => c + 1);
    })();

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [autoPlaying, demoCycle, combatMode]);

  const crystal = CRYSTAL_META[algoLanguage] || CRYSTAL_META.python;
  const selectedMins = Math.round((timeLimit || 300) / 60);
  const initialLetter = (playerName?.[0] || 'G').toUpperCase();
  const lineCount = Math.max(11, (code || '').split('\n').length);

  return (
    <div className="relative z-10 min-h-screen w-full bg-[#060A13] text-slate-100 flex flex-col">
      {/* TOP BAR: Official Kollabrix Logo + Right Controls (No Search Bar) */}
      <header className="h-[56px] px-4 sm:px-7 border-b border-white/[0.07] bg-[#070B14]/90 backdrop-blur-md flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onOpenHome || onBack}
          title="Kollabrix Home"
          className="cursor-pointer"
        >
          <BrandLogo size="sm" wordmarkColor="light" />
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenHistory}
            title="Recent Coding Duels"
            className="w-8 h-8 rounded-full hover:bg-white/5 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenIdentity}
            title="Open Arena Profile"
            className="relative w-8 h-8 rounded-full bg-[#141D2F] border border-white/15 flex items-center justify-center cursor-pointer hover:border-[#38BDF8]/60 transition-colors"
          >
            <img
              src={avatarUrl}
              alt={playerName}
              className="w-full h-full rounded-full object-cover"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#070B14]" />
          </button>
        </div>
      </header>

      {/* FULL-WIDTH MAIN WORKSPACE (No side margin gutters) */}
      <main className="flex-1 w-full px-3 sm:px-5 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT 8 COLS: SUBHEADER + CODE EDITOR CARD + COMPILER OUTPUT CARD */}
        <div className="lg:col-span-8 flex flex-col gap-3.5 min-w-0">
          {/* Subheader Row */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                if (inlineSearching) onCancelSearch();
                onBack();
              }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0D1424] hover:bg-[#141E34] border border-white/15 hover:border-[#38BDF8]/50 text-xs font-semibold text-slate-200 hover:text-white transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Back to Arena</span>
            </button>

            <span className="px-3.5 py-1 rounded-full bg-[#0D1424] border border-blue-400/30 font-mono text-[11px] font-bold text-[#60A5FA]">
              {modeMeta.title} •{' '}
              {isWebClash ? 'HTML / CSS / JS' : crystal.label.toUpperCase()}
            </span>
          </div>

          {/* CARD 1: CODE EDITOR WITH LINE NUMBERS */}
          <div
            className={`flex-1 rounded-2xl bg-[#0A0F1C] border transition-all duration-300 flex flex-col overflow-hidden shadow-[0_18px_48px_rgba(0,0,0,0.55)] ${
              runState === 'passed'
                ? 'border-emerald-400/50 shadow-[0_0_40px_rgba(16,185,129,0.14)]'
                : runState === 'error'
                  ? 'border-rose-400/45 shadow-[0_0_36px_rgba(244,63,94,0.12)]'
                  : 'border-white/12'
            }`}
          >
            {/* Editor Header */}
            <div className="px-4 py-2.5 bg-[#0E1526] border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="ml-2 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-200">
                  <LanguageIcon lang={algoLanguage} />
                  <span>{modeMeta.fileName}</span>
                </span>
                {autoPlaying && (
                  <span className="ml-1.5 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-bold text-emerald-300">
                    AUTO DEMO
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlaying(true);
                    setDemoCycle((c) => c + 1);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                  title="Replay Auto Demo"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlaying(false);
                    executeCode(code);
                  }}
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  className="px-4 py-1.5 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-[0_0_20px_rgba(59,130,246,0.45)] transition-all cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Run Code</span>
                </button>
              </div>
            </div>

            {/* Numbered Code Editor Body */}
            <div className="flex-1 flex min-h-[275px] bg-[#070B14]">
              <div
                aria-hidden="true"
                className="w-11 py-4 pr-3 text-right font-mono text-[13px] leading-[1.7] text-slate-600 select-none border-r border-white/[0.05] bg-[#080D18]/60"
              >
                {Array.from({ length: lineCount }).map((_, idx) => (
                  <div key={idx}>{idx + 1}</div>
                ))}
              </div>

              <textarea
                value={code}
                onFocus={() => setAutoPlaying(false)}
                onChange={(e) => {
                  setAutoPlaying(false);
                  setCode(e.target.value);
                }}
                spellCheck={false}
                className="flex-1 w-full p-4 bg-transparent font-mono text-[13px] sm:text-[13.5px] leading-[1.7] text-slate-100 focus:outline-none resize-none"
              />
            </div>
          </div>

          {/* CARD 2: SEPARATE COMPILER OUTPUT / TEST RESULTS PANEL */}
          <div className="rounded-2xl bg-[#0A0F1C] border border-white/12 overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.45)]">
            <div className="px-4 bg-[#0E1526] border-b border-white/[0.08] flex items-center justify-between">
              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => setOutputTab('output')}
                  className={`py-2.5 text-xs font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    outputTab === 'output'
                      ? 'border-[#38BDF8] text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Compiler Output</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOutputTab('tests')}
                  className={`py-2.5 text-xs font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    outputTab === 'tests'
                      ? 'border-[#38BDF8] text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Test Results</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                {runState === 'error' && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-rose-400">
                    <XCircle className="w-3.5 h-3.5" /> FAILED (0/3)
                  </span>
                )}
                {runState === 'passed' && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> PASSED (3/3)
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              </div>
            </div>

            <div className="p-4 bg-[#070B14] min-h-[124px] font-mono text-xs leading-relaxed">
              {outputTab === 'output' ? (
                <div className="space-y-1">
                  {outputLines.map((line, idx) => (
                    <div
                      key={idx}
                      className={
                        line.includes('❌') || line.includes('RuntimeError')
                          ? 'text-rose-400 font-semibold'
                          : line.includes('✅') || line.includes('PASS')
                            ? 'text-emerald-300 font-semibold'
                            : idx === 0
                              ? 'text-slate-200'
                              : 'text-slate-400'
                      }
                    >
                      {line}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {modeMeta.passCases.map((tc, idx) => {
                    const label = tc.split('.')[0];
                    return (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-xl border ${
                          runState === 'passed'
                            ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-300'
                            : runState === 'error'
                              ? 'bg-rose-500/10 border-rose-400/35 text-rose-300'
                              : 'bg-white/[0.03] border-white/10 text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-[11px]">{label}</div>
                        <div className="text-[10px] mt-0.5 opacity-80">
                          {runState === 'passed'
                            ? '✓ Passed'
                            : runState === 'error'
                              ? '✕ Runtime Error'
                              : 'Pending Run'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT 4 COLS: FLOATING SETUP, CUSTOM ROOM STAGING, & INLINE MATCHMAKING */}
        <aside className="lg:col-span-4 rounded-2xl bg-[#0A0F1C] border border-white/12 p-5 flex flex-col justify-between gap-5 shadow-[0_18px_48px_rgba(0,0,0,0.55)]">
          {roomStageActive ? (
            /* PRIVATE CUSTOM RIVAL STAGING (Image 4: Room Code + Copy Link top-right, Waiting for teammate bottom) */
            <div className="flex-1 flex flex-col justify-between gap-5">
              {/* Top Player Card with Red-Marked Room Code + Small Copy Link Button */}
              <div className="p-3.5 rounded-xl bg-[#0E1526] border border-white/10 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={avatarUrl}
                    alt={playerName}
                    className="w-10 h-10 rounded-full object-cover border border-cyan-400/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <div
                      className="text-sm font-extrabold text-white truncate"
                      style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                    >
                      {playerName}
                    </div>
                    <div className="text-[11px] font-semibold text-[#60A5FA] truncate">
                      {crystal.label} · {difficulty.toUpperCase()} · {selectedMins}m
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2 py-1 rounded-md bg-[#070B14] border border-white/15 font-mono text-[11px] font-bold text-white tracking-wider">
                    {roomCode || 'KBX-0000'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    title="Copy Room Invite Link"
                    className="px-2.5 py-1 rounded-md bg-[#2563EB] hover:bg-[#3B82F6] text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    {copiedLink ? (
                      <Check className="w-3 h-3 text-emerald-200" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>

              {/* Center Animated Crystal */}
              <div className="flex-1 flex flex-col items-center justify-center text-center py-2 space-y-5">
                <div className="relative w-32 h-32 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border border-dashed border-[#38BDF8]/35 animate-spin [animation-duration:7s]" />
                  <div className="absolute inset-3 rounded-2xl rotate-45 border border-white/15 bg-white/[0.03] animate-pulse" />
                  <div
                    className={`relative w-20 h-20 rounded-2xl rotate-45 bg-gradient-to-br ${crystal.color} border-2 ${crystal.glow} flex items-center justify-center transition-all duration-300`}
                  >
                    <span
                      className="-rotate-45 text-2xl font-black tracking-tight text-slate-950 drop-shadow"
                      style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                    >
                      {crystal.symbol}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div
                    className="text-sm font-extrabold text-white"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    {teammateJoined ? 'Teammate Joined! Ready to Start' : `${crystal.label} Room Ready`}
                  </div>
                  <p className="text-xs text-slate-400">
                    {teammateJoined
                      ? `${pairedContender?.name || 'Teammate'} entered room ${roomCode}`
                      : `Share code ${roomCode} or copy link above`}
                  </p>
                </div>

                {/* Blue-Marked Card: Waiting for teammate to join -> Both see each other when joined */}
                <div
                  className={`w-full p-3.5 rounded-xl border flex items-center gap-3 text-left transition-colors ${
                    teammateJoined
                      ? 'bg-[#0E182D] border-[#38BDF8]/45'
                      : 'bg-[#0E1526] border-white/10'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                    {teammateJoined ? (
                      <img
                        src={KA_SIGNATURE_AVATAR}
                        alt={pairedContender?.name || 'Teammate'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Users className="w-4 h-4 text-[#38BDF8] animate-pulse" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white truncate">
                      {teammateJoined
                        ? pairedContender?.name || 'Teammate Ready'
                        : 'Waiting for teammate to join...'}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {teammateJoined
                        ? `${isHost ? 'Teammate Joined' : 'Host'} · ${crystal.label} · ${selectedMins} min`
                        : `${crystal.label} · ${difficulty.toUpperCase()} · ${selectedMins} min Custom`}
                    </div>
                  </div>
                </div>
              </div>

              {/* Start / Wait / Leave Controls */}
              <div className="space-y-2.5">
                {isHost ? (
                  <button
                    type="button"
                    disabled={!teammateJoined}
                    onClick={onStartCustomMatch}
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                    className={`w-full py-3 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-all ${
                      teammateJoined
                        ? 'bg-[#2563EB] hover:bg-[#3B82F6] border-b-[3px] border-[#1D4ED8] text-white cursor-pointer'
                        : 'bg-[#131B2E] border border-white/10 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {teammateJoined ? (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>Start Match</span>
                      </>
                    ) : (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Waiting for Teammate...</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="w-full py-3 px-3 rounded-xl bg-[#111A2E] border border-[#38BDF8]/30 text-xs font-semibold text-cyan-200 inline-flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#38BDF8]" />
                    <span>Joined! Waiting for host to start match...</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onBack}
                  className="w-full py-2.5 rounded-xl bg-[#141C2E] hover:bg-[#1C2740] border border-white/12 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Leave Room</span>
                </button>
              </div>
            </div>
          ) : inlineSearching ? (
            /* INLINE LANGUAGE CRYSTAL MATCHMAKING */
            <div className="flex-1 flex flex-col justify-between gap-5">
              {/* Top Player Card */}
              <div className="p-3.5 rounded-xl bg-[#0E1526] border border-white/10 flex items-center gap-3">
                <img
                  src={avatarUrl}
                  alt={playerName}
                  className="w-11 h-11 rounded-full object-cover border border-cyan-400/40 shrink-0"
                />
                <div className="min-w-0">
                  <div
                    className="text-sm font-extrabold text-white truncate"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    {playerName}
                  </div>
                  <div className="text-xs font-semibold text-[#60A5FA] mt-0.5">
                    {crystal.label} · {difficulty.toUpperCase()} · {selectedMins} min
                  </div>
                </div>
              </div>

              {/* Center Animated Crystal */}
              <div className="flex-1 flex flex-col items-center justify-center text-center py-4 space-y-5">
                <div className="relative w-32 h-32 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border border-dashed border-[#38BDF8]/35 animate-spin [animation-duration:7s]" />
                  <div className="absolute inset-3 rounded-2xl rotate-45 border border-white/15 bg-white/[0.03] animate-pulse" />
                  <div
                    className={`relative w-20 h-20 rounded-2xl rotate-45 bg-gradient-to-br ${crystal.color} border-2 ${crystal.glow} flex items-center justify-center transition-all duration-300`}
                  >
                    <span
                      className="-rotate-45 text-2xl font-black tracking-tight text-slate-950 drop-shadow"
                      style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                    >
                      {faceOffStatus === 'countdown' ? countdownNum : crystal.symbol}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div
                    className="text-sm font-extrabold text-white"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    {faceOffStatus === 'scanning' &&
                      `${crystal.symbol} Loading · Finding Rival...`}
                    {faceOffStatus === 'locked' && 'Rival Locked! Preparing IDE...'}
                    {faceOffStatus === 'countdown' && `Starting in ${countdownNum}...`}
                  </div>
                  <p className="text-xs text-slate-400">
                    {faceOffStatus === 'scanning'
                      ? `Matching ~${elo} ELO ${crystal.label} contender`
                      : `Matched vs ${rivalProfile.name} (${rivalProfile.elo} ELO)`}
                  </p>
                </div>

                {/* Bottom Rival Card */}
                <div className="w-full p-3.5 rounded-xl bg-[#0E1526] border border-white/10 flex items-center gap-3 text-left">
                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                    {faceOffStatus === 'scanning' ? (
                      <Swords className="w-4 h-4 text-[#38BDF8] animate-pulse" />
                    ) : (
                      <img
                        src={KA_SIGNATURE_AVATAR}
                        alt={rivalProfile.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white truncate">
                      {faceOffStatus === 'scanning' ? 'Scanning Arena...' : rivalProfile.name}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {faceOffStatus === 'scanning'
                        ? `${crystal.label} · ${selectedMins} min Ranked`
                        : `${rivalProfile.college} · ${rivalProfile.elo} ELO`}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onCancelSearch}
                className="w-full py-2.5 rounded-xl bg-[#141C2E] hover:bg-[#1C2740] border border-white/12 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Cancel Search</span>
              </button>
            </div>
          ) : (
            /* MATCH SETUP CONTROLS */
            <>
              <div className="space-y-5">
                {/* User Identity Card */}
                <div className="relative p-3.5 rounded-xl bg-[#0E1526] border border-white/10 flex items-center gap-3">
                  <div className="relative shrink-0">
                    <img
                      src={avatarUrl}
                      alt={playerName}
                      className="w-11 h-11 rounded-full object-cover border border-blue-400/40"
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#0E1526]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2
                      className="text-sm font-extrabold text-white truncate"
                      style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                    >
                      {playerName}
                    </h2>
                    <p className="text-[11px] font-semibold text-slate-300 flex items-center gap-1 mt-0.5">
                      <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>
                        {elo} ELO • {modeMeta.title}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Time Control */}
                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Time Control</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {TIME_OPTIONS.map((t) => {
                      const active = selectedMins === Math.round(t.secs / 60);
                      return (
                        <button
                          key={t.secs}
                          type="button"
                          onClick={() => onChangeTime(t.secs)}
                          className={`py-2.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#3B82F6]/20 border-[#38BDF8] text-white shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                              : 'bg-[#0E1526] border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Level Selector */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    Level
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {LEVEL_OPTIONS.map((lvl) => {
                      const active = difficulty === lvl.id;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => onChangeDifficulty(lvl.id)}
                          className={`py-2.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#3B82F6]/20 border-[#38BDF8] text-white shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                              : 'bg-[#0E1526] border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Language / Web Stack Selector */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    {isWebClash ? 'Web Stack' : 'Language'}
                  </label>
                  {isWebClash ? (
                    <div className="grid grid-cols-3 gap-2">
                      {WEB_STACK_OPTIONS.map((item) => {
                        const active = webTags.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onToggleWebTag && onToggleWebTag(item.id)}
                            className={`py-2.5 px-2.5 rounded-full text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#3B82F6]/20 border-[#38BDF8] text-white shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                                : 'bg-[#0E1526] border-white/10 text-slate-400 hover:text-white hover:border-white/25'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded text-[8.5px] font-black border inline-flex items-center justify-center shrink-0 ${item.badgeClass}`}
                            >
                              {item.badge}
                            </span>
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : isBugHunt || isCustomMode ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        {FOUR_LANG_OPTIONS.map((lang) => {
                          const active = algoLanguage === lang.id;
                          return (
                            <button
                              key={lang.id}
                              type="button"
                              onClick={() => onChangeLanguage(lang.id)}
                              className={`py-2.5 px-3 rounded-full text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-[#3B82F6]/20 border-[#38BDF8] text-white shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                                  : 'bg-[#0E1526] border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                              }`}
                            >
                              <LanguageIcon lang={lang.id} />
                              <span>{lang.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      {algoLanguage === 'web' && (isBugHunt || customBugHunt) && (
                        <p className="text-[11px] font-mono text-[#38BDF8]/90">
                          Web Bug Hunt selects randomly between HTML, CSS &amp; JavaScript.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {ALGO_LANG_OPTIONS.map((lang) => {
                        const active = algoLanguage === lang.id;
                        return (
                          <button
                            key={lang.id}
                            type="button"
                            onClick={() => onChangeLanguage(lang.id)}
                            className={`py-2.5 px-3 rounded-full text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#3B82F6]/20 border-[#38BDF8] text-white shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                                : 'bg-[#0E1526] border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                            }`}
                          >
                            <LanguageIcon lang={lang.id} />
                            <span>{lang.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Custom Rival Bug Hunt Toggle (Yes / No) */}
                {isCustomMode && (
                  <div className="space-y-2">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      <Bug className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Bug Hunt Mode?</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { val: true, label: 'Yes (Bug Hunt)' },
                        { val: false, label: 'No (Standard Duel)' },
                      ].map((opt) => {
                        const active = customBugHunt === opt.val;
                        return (
                          <button
                            key={String(opt.val)}
                            type="button"
                            onClick={() => setCustomBugHunt(opt.val)}
                            className={`py-2.5 px-3 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#3B82F6]/20 border-[#38BDF8] text-white shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                                : 'bg-[#0E1526] border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Launch CTA */}
              <div className="space-y-3 pt-4 border-t border-white/10">
                {lobbyNotice && (
                  <p className="text-[11px] font-mono text-rose-400">{lobbyNotice}</p>
                )}

                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <Flame className="w-4 h-4 text-amber-400 fill-amber-400" /> {elo} ELO
                  </span>
                  <span className="font-bold text-emerald-400">
                    {isCustomMode ? 'Friendly Custom Room' : '+24 ELO Stakes'}
                  </span>
                </div>

                {isCustomMode ? (
                  <button
                    type="button"
                    disabled={creatingRoom}
                    onClick={handleCreateCustom}
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_28px_rgba(59,130,246,0.5)] transition-all cursor-pointer disabled:opacity-60"
                  >
                    {creatingRoom ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Users className="w-4 h-4" />
                    )}
                    <span>Create Custom Room</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onLaunchLiveDuel}
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_28px_rgba(59,130,246,0.5)] transition-all cursor-pointer"
                  >
                    <Swords className="w-4 h-4" />
                    <span>Launch Live Duel</span>
                  </button>
                )}
              </div>
            </>
          )}
        </aside>
      </main>
    </div>
  );
}
