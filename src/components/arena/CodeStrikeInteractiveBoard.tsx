'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Terminal,
  XCircle,
  Zap,
} from 'lucide-react';

interface CodeStrikeInteractiveBoardProps {
  playerName: string;
  avatarUrl: string;
  elo: number;
  onBack: () => void;
  onLaunchLiveDuel: () => void;
}

const STARTER_CODE = `# ⚔️ CODE STRIKE // KΛ ARENA
# 2:00 AM. Still grinding boring LeetCode alone?

mode = "boring_leetcode"  # 👈 Change to "kollabrix_duel"

def enter_arena(mode):
    if mode == "boring_leetcode":
        raise Exception("Zero adrenaline. Grinding alone is boring.")
    return "3/3 Test Cases Passed — Enjoying with friends!"

print(enter_arena(mode))`;

type RunState = 'idle' | 'error' | 'passed';

/**
 * Chess.com Puzzles-inspired split-screen interactive Coding Compiler:
 * - Left: Live editable dark-obsidian compiler where users test & fix the relatable challenge
 * - Right: Coach/Mission panel reacting to errors ("boring leetcode") -> pass ("enjoying with friends") -> Launch Live Duel
 */
export function CodeStrikeInteractiveBoard({
  playerName,
  avatarUrl,
  elo,
  onBack,
  onLaunchLiveDuel,
}: CodeStrikeInteractiveBoardProps) {
  const [code, setCode] = useState(STARTER_CODE);
  const [runState, setRunState] = useState<RunState>('idle');
  const [outputLines, setOutputLines] = useState<string[]>([
    '$ python3 strike_check.py',
    'Ready — hit Run Code to test your vibe.',
  ]);

  const handleRunCode = () => {
    const normalized = code.replace(/\s+/g, ' ');
    const hasBoring = /mode\s*=\s*["']boring_leetcode["']/.test(normalized);
    const hasDuel =
      /mode\s*=\s*["'](kollabrix_duel|with_friends|friends|code_strike)["']/.test(normalized) ||
      (!hasBoring && /mode\s*=\s*["'][^"']+["']/.test(normalized));

    if (hasBoring || !hasDuel) {
      setRunState('error');
      setOutputLines([
        '$ python3 strike_check.py',
        'Traceback (most recent call last):',
        '  File "strike_check.py", line 11, in <module>',
        '    print(enter_arena(mode))',
        'RuntimeError: ❌ BORING_LEETCODE_ERR — Zero adrenaline. Grinding alone is boring!',
        '',
        '💡 Hint: Replace "boring_leetcode" with "kollabrix_duel" and run again.',
      ]);
      return;
    }

    setRunState('passed');
    setOutputLines([
      '$ python3 strike_check.py',
      '⚡ Compiling & running 3 live test cases...',
      '  ✓ Case 1: Squad Sync ..................... PASS (12ms)',
      '  ✓ Case 2: Rival Pressure ................. PASS (18ms)',
      '  ✓ Case 3: Enjoying With Friends .......... PASS (9ms)',
      '',
      '✅ 3/3 TEST CASES PASSED — Rival HP -100! +24 ELO Ready.',
    ]);
  };

  const handleAutoFix = () => {
    setCode((prev) => prev.replace(/["']boring_leetcode["']/, '"kollabrix_duel"'));
  };

  return (
    <div className="min-h-screen w-full bg-[#07090d] text-zinc-100 flex flex-col lg:flex-row">
      {/* LEFT 65%: BIG INTERACTIVE CODING COMPILER ("THE BOARD") */}
      <div className="flex-1 p-4 sm:p-6 flex flex-col gap-4 min-w-0">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#11151d] hover:bg-[#181e29] border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Arena</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-md bg-cyan-500/10 border border-cyan-400/30 font-mono text-[11px] font-bold text-cyan-300">
              PYTHON 3.12 · SANDBOX
            </span>
          </div>
        </div>

        {/* Glowing Compiler Window */}
        <div
          className={`flex-1 rounded-2xl bg-[#0c1018] border transition-all duration-300 flex flex-col overflow-hidden shadow-[0_0_50px_rgba(34,211,238,0.08)] ${
            runState === 'passed'
              ? 'border-emerald-400/50 shadow-[0_0_55px_rgba(16,185,129,0.18)]'
              : runState === 'error'
                ? 'border-rose-400/45 shadow-[0_0_45px_rgba(244,63,94,0.15)]'
                : 'border-cyan-400/25'
          }`}
        >
          {/* Editor Header */}
          <div className="px-4 py-2.5 bg-[#121722] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
              <span className="ml-2 font-mono text-xs text-zinc-300">strike_check.py</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCode(STARTER_CODE);
                  setRunState('idle');
                  setOutputLines(['$ python3 strike_check.py', 'Reset. Hit Run Code to test!']);
                }}
                className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
                title="Reset Code"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRunCode}
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-heading text-xs font-black inline-flex items-center gap-1.5 shadow-[0_4px_16px_rgba(16,185,129,0.35)] transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Code</span>
              </button>
            </div>
          </div>

          {/* Editable Code Area */}
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            aria-label="Code Strike interactive compiler"
            className="flex-1 min-h-[260px] w-full bg-[#0a0d14] text-zinc-100 font-mono text-xs sm:text-sm leading-relaxed p-4 sm:p-5 resize-none focus:outline-none selection:bg-cyan-500/30"
          />

          {/* Live Compiler Output Console */}
          <div className="border-t border-white/10 bg-[#080a0f] p-4 space-y-1.5 min-h-[145px]">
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
              className={`font-mono text-xs leading-relaxed whitespace-pre-wrap ${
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

      {/* RIGHT 35%: CHESS.COM PUZZLES-STYLE COACH & MISSION SIDEBAR */}
      <aside className="w-full lg:w-96 shrink-0 bg-[#0d1118] border-t lg:border-t-0 lg:border-l border-white/10 p-5 flex flex-col justify-between gap-5">
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center">
                <Zap className="w-4 h-4 text-cyan-300" />
              </div>
              <div>
                <h2 className="text-sm font-heading font-black text-white">CODE STRIKE</h2>
                <p className="text-[11px] font-mono text-zinc-400">Warmup Compiler Check</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLaunchLiveDuel}
              className="text-[11px] font-mono text-cyan-300 hover:text-cyan-200 underline cursor-pointer"
            >
              Skip to Live Duel →
            </button>
          </div>

          {/* Speech Bubble (Chess.com Coach Style) */}
          <div className="flex items-start gap-3">
            <img
              src={avatarUrl}
              alt={playerName}
              className="w-11 h-11 rounded-xl object-cover border border-cyan-400/40 shrink-0 shadow-[0_0_15px_rgba(34,211,238,0.25)]"
            />
            <div className="flex-1 rounded-2xl rounded-tl-sm bg-[#161c28] border border-white/15 p-3.5 text-xs leading-relaxed text-zinc-200 shadow-lg">
              {runState === 'idle' && (
                <p>
                  <strong className="text-white">Your move, {playerName}!</strong> Hit{' '}
                  <span className="text-emerald-300 font-semibold">Run Code</span> first to see why
                  grinding LeetCode alone fails.
                </p>
              )}
              {runState === 'error' && (
                <div className="space-y-2.5">
                  <p className="text-rose-200">
                    <strong>Boring LeetCode Error!</strong> Nobody enjoys grinding alone at 2 AM.
                    Switch <code className="text-cyan-300">mode</code> to{' '}
                    <code className="text-emerald-300">&quot;kollabrix_duel&quot;</code> and run again!
                  </p>
                  <button
                    type="button"
                    onClick={handleAutoFix}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[11px] font-mono font-bold text-cyan-200 cursor-pointer"
                  >
                    ⚡ Quick-Fill &quot;kollabrix_duel&quot;
                  </button>
                </div>
              )}
              {runState === 'passed' && (
                <p className="text-emerald-200">
                  <strong>BOOM! 3/3 Test Cases Passed!</strong> Coding with friends hits different.
                  You&apos;re warmed up and ready for a real 1v1 ELO match.
                </p>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>Test Cases Cleared</span>
              <span className={runState === 'passed' ? 'text-emerald-400 font-bold' : ''}>
                {runState === 'passed' ? '3 / 3' : '0 / 3'}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#151b26] border border-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  runState === 'passed'
                    ? 'w-full bg-gradient-to-r from-emerald-500 to-cyan-400 shadow-[0_0_12px_rgba(16,185,129,0.6)]'
                    : runState === 'error'
                      ? 'w-1/4 bg-rose-500'
                      : 'w-0'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Bottom Launch Action */}
        <div className="space-y-3 pt-4 border-t border-white/10">
          <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              {elo} ELO
            </span>
            <span className="text-emerald-400">+24 ELO Stakes</span>
          </div>

          <button
            type="button"
            onClick={onLaunchLiveDuel}
            className={`w-full py-3.5 rounded-xl font-heading text-sm font-black tracking-wide inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
              runState === 'passed'
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_28px_rgba(16,185,129,0.45)] animate-pulse'
                : 'bg-[#1a202c] hover:bg-[#232b3b] text-white border border-white/15'
            }`}
          >
            <Swords className="w-4 h-4" />
            <span>{runState === 'passed' ? 'Enter Live 1v1 Duel →' : 'Launch Live Duel'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
