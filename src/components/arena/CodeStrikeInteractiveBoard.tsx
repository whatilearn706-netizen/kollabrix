'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Play,
  RotateCcw,
  Swords,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import type { BotProfile, CombatModeId, StackLanguage } from './arenaTypes';

type ArenaDifficulty = 'easy' | 'medium' | 'hard';

interface CodeStrikeInteractiveBoardProps {
  combatMode?: CombatModeId;
  playerName: string;
  avatarUrl: string;
  elo: number;
  timeLimit: number;
  difficulty: ArenaDifficulty;
  algoLanguage: StackLanguage;
  inlineSearching: boolean;
  faceOffStatus: 'scanning' | 'locked' | 'countdown';
  countdownNum: number | 'COMPILE!';
  rivalProfile: BotProfile;
  onChangeTime: (secs: number) => void;
  onChangeDifficulty: (diff: ArenaDifficulty) => void;
  onChangeLanguage: (lang: StackLanguage) => void;
  onBack: () => void;
  onLaunchLiveDuel: () => void;
  onCancelSearch: () => void;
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
  badgeClass: string;
}

const MODE_DEMO_CONFIG: Record<string, ModeDemoConfig> = {
  blitz: {
    title: '1V1 CODE DUEL',
    fileName: 'duel_check.py',
    boringToken: '"boring_leetcode"',
    duelToken: '"1v1_code_duel"',
    part1: `# ⚔️ 1V1 CODE DUEL // KΛ ARENA
# 2:00 AM. Still grinding boring LeetCode alone?

mode = "boring_leetcode"

def enter_arena(mode):
    if mode == "boring_leetcode":
        raise Exception("Zero adrenaline. Grinding alone is boring.")
    return "3/3 Test Cases Passed — Enjoying 1v1 with friends!"

print(enter_arena(mode))`,
    errorTitle: 'RuntimeError: ❌ BORING_LEETCODE_ERR — Zero adrenaline. Grinding alone is boring!',
    passBanner: '✅ 3/3 TEST CASES PASSED — Welcome to 1v1 Code Duel!',
    passCases: [
      '  ✓ Case 1: Live 1v1 Sync ................... PASS (12ms)',
      '  ✓ Case 2: Rival Pressure ................. PASS (18ms)',
      '  ✓ Case 3: Enjoying With Friends .......... PASS (9ms)',
    ],
    badgeClass: 'bg-cyan-500/10 border-cyan-400/30 text-cyan-300',
  },
  bug_hunt: {
    title: 'CYBER SABOTAGE',
    fileName: 'sabotage_check.py',
    boringToken: '"boring_solo"',
    duelToken: '"cyber_sabotage"',
    part1: `# 🛡️ CYBER SABOTAGE // KΛ ARENA
# Tired of silent solo practice with zero stakes?

mode = "boring_solo"

def deploy_sabotage(mode):
    if mode == "boring_solo":
        raise Exception("No rival to outsmart. Solo practice is flat.")
    return "3/3 Test Cases Passed — Tactical Sabotage Live!"

print(deploy_sabotage(mode))`,
    errorTitle: 'RuntimeError: ❌ SOLO_PRACTICE_ERR — No rival to outsmart. Solo practice is flat!',
    passBanner: '✅ 3/3 TEST CASES PASSED — Cyber Sabotage Ready!',
    passCases: [
      '  ✓ Case 1: Tactical Pressure .............. PASS (11ms)',
      '  ✓ Case 2: Stealth Code Sync .............. PASS (16ms)',
      '  ✓ Case 3: Live Rival Duel ................ PASS (8ms)',
    ],
    badgeClass: 'bg-rose-500/10 border-rose-400/30 text-rose-300',
  },
  web_clash: {
    title: 'ENERGY CLASH',
    fileName: 'clash_check.py',
    boringToken: '"boring_solo"',
    duelToken: '"energy_clash"',
    part1: `# ⚡ ENERGY CLASH // KΛ ARENA
# Why solve static sheets when you can race live?

mode = "boring_solo"

def ignite_clash(mode):
    if mode == "boring_solo":
        raise Exception("Static sheets have zero momentum.")
    return "3/3 Test Cases Passed — Overdrive Core Charged!"

print(ignite_clash(mode))`,
    errorTitle: 'RuntimeError: ❌ STATIC_SHEET_ERR — Static sheets have zero momentum!',
    passBanner: '✅ 3/3 TEST CASES PASSED — Energy Clash Ready!',
    passCases: [
      '  ✓ Case 1: Core Momentum .................. PASS (10ms)',
      '  ✓ Case 2: Speed Multiplier ............... PASS (14ms)',
      '  ✓ Case 3: Live Arena Clash ............... PASS (7ms)',
    ],
    badgeClass: 'bg-amber-500/10 border-amber-400/30 text-amber-300',
  },
};

const CRYSTAL_META: Record<
  string,
  { symbol: string; label: string; color: string; glow: string }
> = {
  python: {
    symbol: 'PY',
    label: 'Python',
    color: 'from-cyan-400 via-sky-500 to-emerald-400 text-cyan-200 border-cyan-300/60',
    glow: 'shadow-[0_0_45px_rgba(34,211,238,0.45)]',
  },
  java: {
    symbol: 'J',
    label: 'Java',
    color: 'from-amber-400 via-orange-500 to-rose-500 text-amber-200 border-amber-300/60',
    glow: 'shadow-[0_0_45px_rgba(251,146,60,0.45)]',
  },
  cpp: {
    symbol: 'C',
    label: 'C++',
    color: 'from-indigo-400 via-blue-500 to-cyan-400 text-indigo-200 border-indigo-300/60',
    glow: 'shadow-[0_0_45px_rgba(99,102,241,0.45)]',
  },
  web: {
    symbol: 'JS',
    label: 'Web',
    color: 'from-yellow-300 via-amber-400 to-emerald-400 text-yellow-100 border-yellow-300/60',
    glow: 'shadow-[0_0_45px_rgba(250,204,21,0.45)]',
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

const LANG_OPTIONS: Array<{ id: StackLanguage; label: string }> = [
  { id: 'python', label: 'Python' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'web', label: 'Web' },
];

type RunState = 'idle' | 'error' | 'passed';

/**
 * Chess.com Puzzles-inspired split-screen Code Strike board:
 * - Left: Auto-typing live coding demo ("boring_leetcode" -> Error -> "kollabrix_duel" -> 3/3 Pass)
 * - Right: Synced User + Time/Level/Language controls + Inline PY/J/C/JS crystal matchmaking
 */
export function CodeStrikeInteractiveBoard({
  combatMode = 'blitz',
  playerName,
  avatarUrl,
  elo,
  timeLimit,
  difficulty,
  algoLanguage,
  inlineSearching,
  faceOffStatus,
  countdownNum,
  rivalProfile,
  onChangeTime,
  onChangeDifficulty,
  onChangeLanguage,
  onBack,
  onLaunchLiveDuel,
  onCancelSearch,
}: CodeStrikeInteractiveBoardProps) {
  const modeMeta = MODE_DEMO_CONFIG[combatMode] || MODE_DEMO_CONFIG.blitz;
  const part1 = modeMeta.part1;
  const part2 = part1.replace(modeMeta.boringToken, modeMeta.duelToken);

  const [code, setCode] = useState('');
  const [autoPlaying, setAutoPlaying] = useState(true);
  const [demoCycle, setDemoCycle] = useState(0);
  const [runState, setRunState] = useState<RunState>('idle');
  const [outputLines, setOutputLines] = useState<string[]>([
    `$ python3 ${modeMeta.fileName}`,
    'Typing live demo...',
  ]);

  const executeCode = (src: string) => {
    const normalized = src.replace(/\s+/g, ' ');
    const boringRegex = new RegExp(`mode\\s*=\\s*["']${modeMeta.boringToken.slice(1, -1)}["']`);
    const hasBoring = boringRegex.test(normalized);
    const hasDuel = /mode\s*=\s*["'][^"']+["']/.test(normalized) && !hasBoring;

    if (hasBoring || !hasDuel) {
      setRunState('error');
      setOutputLines([
        `$ python3 ${modeMeta.fileName}`,
        'Traceback (most recent call last):',
        `  File "${modeMeta.fileName}", line 11, in <module>`,
        '    print(mode_check)',
        modeMeta.errorTitle,
      ]);
      return;
    }

    setRunState('passed');
    setOutputLines([
      `$ python3 ${modeMeta.fileName}`,
      '⚡ Compiling & running 3 live test cases...',
      ...modeMeta.passCases,
      modeMeta.passBanner,
    ]);
  };

  // Auto-typing video-style demo loop on the left compiler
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
      setOutputLines([`$ python3 ${modeMeta.fileName}`, 'Writing code...']);
      setCode('');

      // 1. Type boring solo version fast & smoothly
      for (let i = 4; i <= part1.length; i += 4) {
        if (cancelled) return;
        setCode(part1.slice(0, i));
        await sleep(16);
      }
      if (cancelled) return;
      setCode(part1);
      await sleep(350);
      if (cancelled) return;

      // 2. Auto-Run -> Show relatable error
      executeCode(part1);
      await sleep(1500);
      if (cancelled) return;

      // 3. Auto-rewrite mode to active Arena mode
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

      // 4. Auto-Run -> Pass all 3/3 test cases!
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

  return (
    <div className="min-h-screen w-full bg-[#07090d] text-zinc-100 flex flex-col lg:flex-row">
      {/* LEFT 65%: AUTO-PLAYING VIDEO-STYLE INTERACTIVE COMPILER */}
      <div className="flex-1 p-4 sm:p-6 flex flex-col gap-4 min-w-0">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (inlineSearching) onCancelSearch();
              onBack();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#11151d] hover:bg-[#181e29] border border-white/10 text-sm font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Arena</span>
          </button>

          <span className={`px-3 py-1 rounded-md border font-mono text-xs font-bold ${modeMeta.badgeClass}`}>
            {modeMeta.title} · {crystal.label.toUpperCase()}
          </span>
        </div>

        {/* Glowing Compiler Window */}
        <div
          className={`flex-1 rounded-2xl bg-[#0c1018] border transition-all duration-300 flex flex-col overflow-hidden shadow-[0_0_50px_rgba(34,211,238,0.08)] ${
            runState === 'passed'
              ? 'border-emerald-400/55 shadow-[0_0_55px_rgba(16,185,129,0.2)]'
              : runState === 'error'
                ? 'border-rose-400/45 shadow-[0_0_45px_rgba(244,63,94,0.16)]'
                : 'border-cyan-400/25'
          }`}
        >
          {/* Editor Header */}
          <div className="px-4 py-2.5 bg-[#121722] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
              <span className="ml-2 font-mono text-xs text-zinc-300">{modeMeta.fileName}</span>
              {autoPlaying && (
                <span className="ml-2 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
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
                className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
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
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-[0_4px_16px_rgba(16,185,129,0.35)] transition-all cursor-pointer"
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Code</span>
              </button>
            </div>
          </div>

          {/* Editable Code Area */}
          <textarea
            value={code}
            onFocus={() => setAutoPlaying(false)}
            onChange={(e) => {
              setAutoPlaying(false);
              setCode(e.target.value);
            }}
            spellCheck={false}
            aria-label="Code Strike interactive compiler"
            className="flex-1 min-h-[260px] w-full bg-[#0a0d14] text-zinc-100 font-mono text-xs sm:text-sm leading-relaxed p-4 sm:p-5 resize-none focus:outline-none selection:bg-cyan-500/30"
          />

          {/* Live Compiler Output Console */}
          <div className="border-t border-white/10 bg-[#080a0f] p-4 space-y-1.5 min-h-[150px]">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1">
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                Compiler Output
              </span>
              {runState === 'error' && (
                <span className="text-rose-400 font-bold inline-flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5" /> Failed (0/3)
                </span>
              )}
              {runState === 'passed' && (
                <span className="text-emerald-400 font-bold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Passed (3/3)
                </span>
              )}
            </div>

            <pre
              className={`font-mono text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                runState === 'error'
                  ? 'text-rose-300'
                  : runState === 'passed'
                    ? 'text-emerald-300'
                    : 'text-zinc-300'
              }`}
            >
              {outputLines.join('\n')}
            </pre>
          </div>
        </div>
      </div>

      {/* RIGHT 35%: SYNCED MATCH SETUP & INLINE CRYSTAL MATCHMAKING */}
      <aside className="w-full lg:w-96 shrink-0 bg-[#0d1118] border-t lg:border-t-0 lg:border-l border-white/10 p-6 flex flex-col justify-between gap-6">
        {inlineSearching ? (
          /* INLINE RIGHT-PANEL LIVE DUEL SEARCH + LANGUAGE CRYSTAL ANIMATION */
          <div className="flex-1 flex flex-col items-center justify-between text-center py-4">
            <div className="space-y-1">
              <img
                src={avatarUrl}
                alt={playerName}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-cyan-400/50 mx-auto shadow-[0_0_24px_rgba(34,211,238,0.25)]"
              />
              <h2
                className="text-xl font-extrabold text-white pt-2"
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              >
                {playerName}
              </h2>
              <p className="text-sm font-semibold text-cyan-300">
                {crystal.label} · {difficulty.toUpperCase()} · {selectedMins} min
              </p>
            </div>

            {/* Animated Forming Language Crystal (PY / J / C / JS) */}
            <div className="my-auto py-8 flex flex-col items-center gap-5">
              <div className="relative w-32 h-32 flex items-center justify-center">
                <div
                  className={`absolute inset-0 rounded-3xl rotate-45 bg-gradient-to-br ${crystal.color} opacity-25 blur-xl animate-pulse`}
                />
                <div
                  className={`relative w-24 h-24 rounded-2xl rotate-45 border-2 bg-[#0b101a] flex items-center justify-center ${crystal.color} ${crystal.glow} animate-[spin_8s_linear_infinite]`}
                >
                  <div className="w-16 h-16 rounded-xl border border-white/25 bg-white/5" />
                </div>
                <span
                  className="absolute text-3xl font-black tracking-tight text-white drop-shadow-[0_0_16px_rgba(255,255,255,0.65)]"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  {crystal.symbol}
                </span>
              </div>

              <div className="space-y-1">
                <p
                  className="text-base font-extrabold text-white"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  {faceOffStatus === 'scanning'
                    ? `${crystal.symbol} Loading · Finding Rival...`
                    : faceOffStatus === 'locked'
                      ? `Matched: ${rivalProfile.name}`
                      : `Launching in ${countdownNum}...`}
                </p>
                <p className="text-xs text-zinc-400">
                  {faceOffStatus === 'scanning'
                    ? `Matching ~${elo} ELO ${crystal.label} contender`
                    : `${rivalProfile.college} · ${rivalProfile.elo} ELO`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancelSearch}
              className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-sm font-bold text-zinc-300 hover:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Cancel Search</span>
            </button>
          </div>
        ) : (
          /* SYNCED MATCH CONTROLS (TIME, LEVEL, LANGUAGE) */
          <>
            <div className="space-y-6">
              {/* Top User Identity */}
              <div className="flex items-center gap-3 pb-4 border-b border-white/10">
                <img
                  src={avatarUrl}
                  alt={playerName}
                  className="w-12 h-12 rounded-xl object-cover border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <h2
                    className="text-lg font-extrabold text-white truncate"
                    style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                  >
                    {playerName}
                  </h2>
                  <p className="text-xs font-semibold text-zinc-400">
                    {elo} ELO · {modeMeta.title}
                  </p>
                </div>
              </div>

              {/* Time Selector (Synced with Lobby) */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Time Control
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {TIME_OPTIONS.map((t) => {
                    const active = selectedMins === Math.round(t.secs / 60);
                    return (
                      <button
                        key={t.secs}
                        type="button"
                        onClick={() => onChangeTime(t.secs)}
                        className={`py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-400/75 text-white shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                            : 'bg-[#151a26] border-white/10 text-zinc-300 hover:text-white'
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
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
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
                        className={`py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                          active
                            ? 'bg-cyan-500/15 border-cyan-400/75 text-white shadow-[0_0_16px_rgba(34,211,238,0.2)]'
                            : 'bg-[#151a26] border-white/10 text-zinc-300 hover:text-white'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Language Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Language
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {LANG_OPTIONS.map((lang) => {
                    const active = algoLanguage === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => onChangeLanguage(lang.id)}
                        className={`py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                          active
                            ? 'bg-white/15 border-white/50 text-white'
                            : 'bg-[#151a26] border-white/10 text-zinc-300 hover:text-white'
                        }`}
                      >
                        {lang.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Launch Action */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-400" />
                  {elo} ELO
                </span>
                <span className="text-emerald-400">+24 ELO Stakes</span>
              </div>

              <button
                type="button"
                onClick={onLaunchLiveDuel}
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                className="w-full py-3.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 text-slate-950 text-base font-extrabold tracking-tight inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_4px_0_#047857,0_10px_28px_rgba(16,185,129,0.42)] active:translate-y-[2px]"
              >
                <Swords className="w-4 h-4" />
                <span>Launch Live Duel</span>
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
