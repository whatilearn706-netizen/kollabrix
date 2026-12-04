'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { CreateIcpcContestModal } from '@/components/icpc/CreateIcpcContestModal';
import { CURATED_ICPC_CONTESTS } from '@/data/mockIcpcContests';
import { useAuth } from '@/components/auth/AuthProvider';
import { SparkExplainErrorButton } from '@/components/spark/SparkExplainErrorButton';
import {
  Terminal,
  Trophy,
  Clock,
  Users,
  Code2,
  Sparkles,
  CheckCircle2,
  Play,
  Copy,
  ChevronRight,
  ArrowRight,
  Filter,
  Search,
  PlusCircle,
  GraduationCap,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  ExternalLink,
  Lock,
  Flame,
  Zap,
  Target,
  BookOpen,
  Check,
  Award,
  ShieldAlert,
  ChevronLeft,
  Maximize2,
  Monitor,
  Camera,
} from 'lucide-react';
import { IcpcContest, IcpcProblem, ContestSubmission, StudentIcpcProgress } from '@/types/icpc';
import { IcpcProctorGuard, checkSuspiciousPaste } from '@/components/icpc/IcpcProctorGuard';
import { AntiPhotoWatermarkGuard } from '@/components/icpc/AntiPhotoWatermarkGuard';

function getDefaultStarter(lang: 'cpp' | 'python' | 'java'): string {
  if (lang === 'cpp') {
    return `#include <iostream>\n\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    \n    return 0;\n}`;
  }
  if (lang === 'java') {
    return `import java.util.*;\nimport java.io.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n        \n    }\n}`;
  }
  return `import sys\n\n# Write your solution here\n`;
}

function getCleanStarter(problem: IcpcProblem | null, lang: 'cpp' | 'python' | 'java'): string {
  const code = problem?.starterCode?.[lang];
  if (code && !code.includes('TODO:') && !code.includes('cin >> a[i]') && !code.includes('cin >> n >> m') && !code.includes('coins')) {
    return code;
  }
  return getDefaultStarter(lang);
}

const WEEKLY_LEADERBOARD = [
  { rank: 1, name: 'mayankgoyal335', points: 640, streak: 12, accuracy: 98, college: 'Apex Institute of Tech', avatar: '👑' },
  { rank: 2, name: 'arjun_sharma', points: 510, streak: 9, accuracy: 94, college: 'SRM University', avatar: '🥈' },
  { rank: 3, name: 'priya_patel', points: 460, streak: 7, accuracy: 91, college: 'VIT Vellore', avatar: '🥉' },
  { rank: 4, name: 'rohit_kumar', points: 390, streak: 5, accuracy: 89, college: 'DTU Delhi', avatar: '⚡' },
  { rank: 5, name: 'sneha_rao', points: 340, streak: 4, accuracy: 86, college: 'BMS College of Engg', avatar: '🎯' },
];

const OVERALL_LEADERBOARD = [
  { rank: 1, name: 'mayankgoyal335', points: 2840, streak: 12, accuracy: 98, college: 'Apex Institute of Tech', avatar: '👑' },
  { rank: 2, name: 'vikas_coder', points: 2410, streak: 18, accuracy: 96, college: 'IIT Roorkee Network', avatar: '🥈' },
  { rank: 3, name: 'arjun_sharma', points: 2120, streak: 9, accuracy: 94, college: 'SRM University', avatar: '🥉' },
  { rank: 4, name: 'dev_ansh', points: 1890, streak: 14, accuracy: 92, college: 'BITS Pilani', avatar: '⚡' },
  { rank: 5, name: 'priya_patel', points: 1650, streak: 7, accuracy: 91, college: 'VIT Vellore', avatar: '🎯' },
];

export default function IcpcCollegiateArenaPage() {
  const { user, profile } = useAuth();
  const [contests, setContests] = useState<IcpcContest[]>([]);
  const [isArenaLive, setIsArenaLive] = useState<boolean>(true);
  const [isLeaderboardLive, setIsLeaderboardLive] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTrack, setSelectedTrack] = useState<'placement' | 'faculty' | 'icpc'>('placement');
  const [filterStatus, setFilterStatus] = useState<'all' | 'live' | 'upcoming' | 'ended'>('all');
  const [leaderboardTab, setLeaderboardTab] = useState<'weekly' | 'all-time'>('weekly');
  const [passcodeModalContest, setPasscodeModalContest] = useState<IcpcContest | null>(null);
  const [upcomingLockedContest, setUpcomingLockedContest] = useState<IcpcContest | null>(null);
  const [questionPreview, setQuestionPreview] = useState<{
    contest: IcpcContest;
    problem: IcpcProblem;
  } | null>(null);

  function formatContestSchedule(iso?: string) {
    if (!iso) return 'Scheduled Soon';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return 'Scheduled Soon';
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch (e) {
      return 'Scheduled Soon';
    }
  }

  function getTimeUntilContest(iso?: string) {
    if (!iso) return '';
    try {
      const diffMs = new Date(iso).getTime() - Date.now();
      if (diffMs <= 0) return 'Starting now';
      const totalMinutes = Math.floor(diffMs / 60000);
      const days = Math.floor(totalMinutes / 1440);
      const hours = Math.floor((totalMinutes % 1440) / 60);
      const mins = totalMinutes % 60;
      if (days > 0) return `Starts in ${days}d ${hours}h`;
      if (hours > 0) return `Starts in ${hours}h ${mins}m`;
      return `Starts in ${mins}m`;
    } catch (e) {
      return '';
    }
  }
  const [pendingProblem, setPendingProblem] = useState<IcpcProblem | null>(null);
  const [enteredPasscode, setEnteredPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [unlockedContests, setUnlockedContests] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isHostModalOpen, setIsHostModalOpen] = useState(false);
  const [isFacultyNoticeOpen, setIsFacultyNoticeOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Student Arena Streak and Points progress (0 until authenticated/loaded)
  const [progress, setProgress] = useState<StudentIcpcProgress>({
    streak: 0,
    lastSolvedDate: undefined,
    totalPoints: 0,
    solvedProblemIds: [],
  });

  // Selected Problem for LeetCode-style solving
  const [selectedContest, setSelectedContest] = useState<IcpcContest | null>(null);
  const [activeProblem, setActiveProblem] = useState<IcpcProblem | null>(null);
  const [solverTab, setSolverTab] = useState<'editor' | 'solution'>('editor');
  const [selectedLanguage, setSelectedLanguage] = useState<'cpp' | 'python' | 'java'>('cpp');
  const [userCode, setUserCode] = useState('');
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>({});
  const [copiedSolution, setCopiedSolution] = useState(false);
  const [copiedContestId, setCopiedContestId] = useState<string | null>(null);
  const [consoleOutput, setConsoleOutput] = useState<{ status: 'idle' | 'running' | 'success' | 'error'; message: string }>({
    status: 'idle',
    message: '',
  });
  const [submissions, setSubmissions] = useState<ContestSubmission[]>([]);
  const [nextQuestionPrompt, setNextQuestionPrompt] = useState<{
    show: boolean;
    currentTitle: string;
    nextLetter: string;
    nextProblem: IcpcProblem;
    secondsLeft: number;
  } | null>(null);
  const [contestCompletionModal, setContestCompletionModal] = useState<{
    isOpen: boolean;
    contestTitle: string;
    totalSolved: number;
    totalPoints: number;
  } | null>(null);
  const [pasteWarning, setPasteWarning] = useState<string | null>(null);

  const userRole = (profile?.role as string) || '';
  const isFacultyUser =
    userRole === 'teacher' ||
    userRole === 'faculty' ||
    userRole === 'professor' ||
    userRole === 'coordinator';

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem('linkora_icpc_progress');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.streak === 'number') {
          setProgress(parsed);
        }
      }
    } catch (e) {}
  }, []);

  // Cross-Device Progress Sync: hydrate & merge Supabase progress when user logs in
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch('/api/icpc/progress', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!data?.success || !data?.progress || cancelled) return;

        const remote: StudentIcpcProgress = data.progress;
        let localParsed: StudentIcpcProgress = { streak: 0, totalPoints: 0, solvedProblemIds: [] };
        try {
          const raw = localStorage.getItem('linkora_icpc_progress');
          if (raw) localParsed = JSON.parse(raw);
        } catch {}

        const mergedSolved = Array.from(
          new Set([...(remote.solvedProblemIds || []), ...(localParsed.solvedProblemIds || [])])
        );
        const merged: StudentIcpcProgress = {
          streak: Math.max(remote.streak || 0, localParsed.streak || 0),
          lastSolvedDate: remote.lastSolvedDate || localParsed.lastSolvedDate || undefined,
          totalPoints: Math.max(remote.totalPoints || 0, localParsed.totalPoints || 0),
          solvedProblemIds: mergedSolved,
        };

        if (!cancelled) {
          setProgress(merged);
          try {
            localStorage.setItem('linkora_icpc_progress', JSON.stringify(merged));
          } catch {}
        }

        // If local had solves not yet in remote, push merge back to Supabase
        const remoteSet = new Set(remote.solvedProblemIds || []);
        if (mergedSolved.some((id) => !remoteSet.has(id))) {
          fetch('/api/icpc/progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ localMerge: merged }),
          }).catch(() => {});
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Countdown timer to automatically advance to the next problem upon correct answer
  useEffect(() => {
    if (!nextQuestionPrompt || nextQuestionPrompt.secondsLeft <= 0) return;

    const timer = setTimeout(() => {
      if (nextQuestionPrompt.secondsLeft === 1) {
        const target = nextQuestionPrompt.nextProblem;
        setNextQuestionPrompt(null);
        switchProblem(target);
      } else {
        setNextQuestionPrompt((prev) =>
          prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null
        );
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [nextQuestionPrompt]);

  // ICPC Exam Immersion Mode: hide global nav, banners, quick dock, lock page scroll
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeProblem) {
      document.documentElement.classList.add('icpc-exam-mode');
      document.body.classList.add('icpc-exam-mode');
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      window.dispatchEvent(new CustomEvent('linkora_exam_mode', { detail: { active: true } }));

      return () => {
        document.documentElement.classList.remove('icpc-exam-mode');
        document.body.classList.remove('icpc-exam-mode');
        document.body.style.overflow = originalOverflow;
        window.dispatchEvent(new CustomEvent('linkora_exam_mode', { detail: { active: false } }));
      };
    } else {
      document.documentElement.classList.remove('icpc-exam-mode');
      document.body.classList.remove('icpc-exam-mode');
      window.dispatchEvent(new CustomEvent('linkora_exam_mode', { detail: { active: false } }));
    }
  }, [activeProblem]);

  useEffect(() => {
    async function loadContests() {
      try {
        const uRole = (profile?.role || '').toLowerCase();
        const authQuery = user?.id ? `&viewer_id=${encodeURIComponent(user.id)}&role=${encodeURIComponent(uRole)}` : '';
        const res = await fetch(`/api/icpc?_t=${Date.now()}${authQuery}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.contests)) {
          setContests(data.contests);
        }
        if (typeof data.isArenaLive === 'boolean') {
          setIsArenaLive(data.isArenaLive);
        }
        if (typeof data.isLeaderboardLive === 'boolean') {
          setIsLeaderboardLive(data.isLeaderboardLive);
        }
      } catch (err) {
        console.warn('Could not load live contests:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadContests();
  }, [user?.id, profile?.role]);

  // Load official editorial code & explanation as soon as contest ends or editorial tab is opened
  useEffect(() => {
    if (!selectedContest || !activeProblem) return;
    const isContestEnded = selectedContest.endTime ? new Date() >= new Date(selectedContest.endTime) : true;
    const isMissingCode = !activeProblem.solutionCode || !activeProblem.solutionExplanation;

    if (solverTab === 'solution' && isMissingCode && isContestEnded) {
      const uRole = (profile?.role || '').toLowerCase();
      const authQuery = user?.id ? `&viewer_id=${encodeURIComponent(user.id)}&role=${encodeURIComponent(uRole)}` : '';
      fetch(`/api/icpc?_t=${Date.now()}${authQuery}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success && Array.isArray(data.contests)) {
            const updated = data.contests.find((c: IcpcContest) => c.id === selectedContest.id);
            if (updated) {
              setSelectedContest(updated);
              const updatedProb = updated.problems.find((p: IcpcProblem) => p.id === activeProblem.id);
              if (updatedProb && (updatedProb.solutionCode || updatedProb.solutionExplanation)) {
                setActiveProblem(updatedProb);
              }
            }
          }
        })
        .catch(() => {});
    }
  }, [solverTab, selectedContest?.id, selectedContest?.endTime, activeProblem?.id, activeProblem?.solutionCode, user?.id, profile?.role]);

  const handleHostContestClick = () => {
    if (isFacultyUser) {
      setIsHostModalOpen(true);
    } else {
      setIsFacultyNoticeOpen(true);
    }
  };

  const handleCopyRoomLink = (contest: IcpcContest) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kollabrix.in';
    const code = contest.passcode || '';
    const url = `${origin}/icpc?passcode=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(url);
    setCopiedContestId(contest.id);
    setTimeout(() => setCopiedContestId(null), 2200);
  };

  const handleCopySolutionCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedSolution(true);
    setTimeout(() => setCopiedSolution(false), 2000);
  };

  const switchProblem = (newProblem: IcpcProblem) => {
    if (activeProblem) {
      const currentKey = `${activeProblem.id}_${selectedLanguage}`;
      setCodeDrafts((prev) => ({ ...prev, [currentKey]: userCode }));
    }

    const allowed = (newProblem.allowedLanguages && newProblem.allowedLanguages.length > 0)
      ? newProblem.allowedLanguages
      : (['cpp', 'python', 'java'] as ('cpp' | 'python' | 'java')[]);
    const nextLang = allowed.includes(selectedLanguage) ? selectedLanguage : allowed[0];
    if (nextLang !== selectedLanguage) {
      setSelectedLanguage(nextLang);
    }

    setActiveProblem(newProblem);
    setSolverTab('editor');
    setConsoleOutput({ status: 'idle', message: '' });
    setNextQuestionPrompt(null);

    const targetKey = `${newProblem.id}_${nextLang}`;
    const existingDraft = codeDrafts[targetKey];
    if (existingDraft !== undefined) {
      setUserCode(existingDraft);
    } else {
      const starter = getCleanStarter(newProblem, nextLang);
      setUserCode(starter);
    }
  };

  const handleSelectLanguage = (lang: 'cpp' | 'python' | 'java') => {
    if (!activeProblem) return;
    const currentKey = `${activeProblem.id}_${selectedLanguage}`;
    setCodeDrafts((prev) => ({ ...prev, [currentKey]: userCode }));

    setSelectedLanguage(lang);
    const targetKey = `${activeProblem.id}_${lang}`;
    const existingDraft = codeDrafts[targetKey];
    if (existingDraft !== undefined) {
      setUserCode(existingDraft);
    } else {
      const starter = getCleanStarter(activeProblem, lang);
      setUserCode(starter);
    }
  };

  const handleInitiateArena = (contest: IcpcContest, problem?: IcpcProblem) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    // Global Verification Gate: Students must be verified for OA & Faculty Labs
    const isVerifiedUser = Boolean(
      profile?.college_verified ||
      (profile as any)?.student_verified ||
      user?.user_metadata?.college_verified ||
      profile?.role === 'teacher' ||
      profile?.role === 'admin' ||
      Boolean((profile as any)?.faculty_verified)
    );
    if (!isVerifiedUser && contest.contestType !== 'practice') {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('kollabrix:open-profile-modal', {
            detail: { step: 4 },
          })
        );
      }
      return;
    }
    const isUpcoming =
      contest.status === 'upcoming' ||
      (contest.contestType !== 'practice' &&
        contest.startTime &&
        new Date() < new Date(contest.startTime));
    if (isUpcoming) {
      const uRole = (profile?.role || '').toLowerCase();
      const isCreatorOrAdmin =
        uRole === 'admin' ||
        (user?.id && (contest.creatorId === user.id || contest.authorId === user.id));
      if (!isCreatorOrAdmin) {
        setUpcomingLockedContest(contest);
        return;
      }
    }
    if (contest.visibility === 'passcode' && !unlockedContests[contest.id]) {
      setPasscodeModalContest(contest);
      setPendingProblem(problem || contest.problems[0] || null);
      setEnteredPasscode('');
      setPasscodeError('');
      return;
    }

    const targetProblem =
      problem ||
      contest.problems.find((p) => !progress.solvedProblemIds.includes(p.id)) ||
      contest.problems[0];

    if (!targetProblem) return;
    setQuestionPreview({ contest, problem: targetProblem });
  };

  const handleOpenProblem = (contest: IcpcContest, problem: IcpcProblem) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    // Global Verification Gate: Students must be verified for OA & Faculty Labs
    const isVerifiedUser = Boolean(
      profile?.college_verified ||
      (profile as any)?.student_verified ||
      user?.user_metadata?.college_verified ||
      profile?.role === 'teacher' ||
      profile?.role === 'admin' ||
      Boolean((profile as any)?.faculty_verified)
    );
    if (!isVerifiedUser && contest.contestType !== 'practice') {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('kollabrix:open-profile-modal', {
            detail: { step: 4 },
          })
        );
      }
      return;
    }
    const isUpcoming = contest.status === 'upcoming' || (contest.contestType !== 'practice' && contest.startTime && new Date() < new Date(contest.startTime));
    if (isUpcoming) {
      const uRole = (profile?.role || '').toLowerCase();
      const isCreatorOrAdmin = uRole === 'admin' || (user?.id && (contest.creatorId === user.id || contest.authorId === user.id));
      if (!isCreatorOrAdmin) {
        setUpcomingLockedContest(contest);
        return;
      }
    }
    if (contest.visibility === 'passcode' && !unlockedContests[contest.id]) {
      setPasscodeModalContest(contest);
      setPendingProblem(problem);
      setEnteredPasscode('');
      setPasscodeError('');
      return;
    }
    const isContestConcluded = contest.contestType !== 'practice' && Boolean(contest.endTime) && new Date() >= new Date(contest.endTime);
    if (contest.contestType !== 'practice' && !isContestConcluded) {
      try {
        if (typeof document !== 'undefined' && !document.fullscreenElement) {
          const el = document.documentElement;
          if (el.requestFullscreen) {
            el.requestFullscreen().catch(() => {});
          } else if ((el as any).webkitRequestFullscreen) {
            (el as any).webkitRequestFullscreen();
          }
        }
      } catch (e) {}
    }
    setSelectedContest(contest);
    setActiveProblem(problem);
    setSolverTab('editor');
    setConsoleOutput({ status: 'idle', message: '' });
    setNextQuestionPrompt(null);

    const allowed = (problem.allowedLanguages && problem.allowedLanguages.length > 0)
      ? problem.allowedLanguages
      : (['cpp', 'python', 'java'] as ('cpp' | 'python' | 'java')[]);
    const nextLang = allowed.includes(selectedLanguage) ? selectedLanguage : allowed[0];
    if (nextLang !== selectedLanguage) {
      setSelectedLanguage(nextLang);
    }

    const targetKey = `${problem.id}_${nextLang}`;
    const existingDraft = codeDrafts[targetKey];
    if (existingDraft !== undefined) {
      setUserCode(existingDraft);
    } else {
      const starter = getCleanStarter(problem, nextLang);
      setUserCode(starter);
    }
  };

  const handleUnlockPasscode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!passcodeModalContest) return;

    const actual = enteredPasscode.trim().toUpperCase();
    if (!actual) {
      setPasscodeError('Please enter the room passcode.');
      return;
    }

    const expected = passcodeModalContest.passcode?.trim().toUpperCase();
    if (expected) {
      if (actual !== expected) {
        setPasscodeError('Invalid room passcode. Check with your professor.');
        return;
      }
    } else if (passcodeModalContest.hasPasscode) {
      try {
        const res = await fetch('/api/icpc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify_passcode',
            contestId: passcodeModalContest.id,
            passcode: actual,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.valid) {
          setPasscodeError(data?.error || 'Invalid room passcode. Check with your professor.');
          return;
        }
      } catch {
        setPasscodeError('Unable to verify passcode right now. Please try again.');
        return;
      }
    }

    const studentCollege = ((profile as any)?.college || (user as any)?.user_metadata?.college || '').trim().toLowerCase();
    const contestCollege = (passcodeModalContest.college || '').trim().toLowerCase();
    const uRole = (profile?.role || '').toLowerCase();
    const isAdminOrFaculty = uRole === 'admin' || uRole === 'teacher' || uRole === 'faculty' || uRole === 'professor' || isFacultyUser;

    if (!isAdminOrFaculty && contestCollege && contestCollege !== 'partner collegiate network' && contestCollege !== 'all campuses') {
      if (studentCollege && !studentCollege.includes(contestCollege) && !contestCollege.includes(studentCollege)) {
        setPasscodeError(`🔒 College Restriction: This lab is exclusively restricted to students of "${passcodeModalContest.college}". Your profile is registered under "${(profile as any)?.college}".`);
        return;
      }
    }

    const contestToOpen = passcodeModalContest;
    const problemToOpen = pendingProblem || contestToOpen.problems[0];

    setUnlockedContests((prev) => ({ ...prev, [contestToOpen.id]: true }));
    setPasscodeModalContest(null);
    setPendingProblem(null);
    setEnteredPasscode('');
    setPasscodeError('');

    if (problemToOpen) {
      setQuestionPreview({ contest: contestToOpen, problem: problemToOpen });
    }
  };

  const handleRunSample = async () => {
    if (!activeProblem || consoleOutput?.status === 'running') return;

    if (!userCode.trim()) {
      setConsoleOutput({
        status: 'error',
        message: '❌ No code written!\nPlease write your algorithm solution in the editor before running sample testcases.',
      });
      return;
    }

    setConsoleOutput({ status: 'running', message: `Compiling ${selectedLanguage.toUpperCase()} and executing against sample testcase...` });

    try {
      // Smooth 0.3s–3s client jitter spreads 1,000-user burst spikes evenly across the 8-core compiler
      await new Promise((r) => setTimeout(r, 300 + Math.floor(Math.random() * 2700)));
      const res = await fetch('/api/icpc/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceCode: userCode,
          language: selectedLanguage,
          stdin: activeProblem.sampleInput || '',
          expectedOutput: activeProblem.sampleOutput || '',
          cpuTimeLimit: activeProblem.timeLimit ? parseFloat(activeProblem.timeLimit) || 2 : 2,
          memoryLimitMb: activeProblem.memoryLimit ? parseInt(activeProblem.memoryLimit) || 256 : 256,
          examMode: selectedContest?.contestType !== 'practice',
        }),
      });

      const result = await res.json();

      if (!res.ok || result.error) {
        setConsoleOutput({
          status: 'error',
          message: `❌ Execution Failed\n\n${result.error || 'Server error occurred while executing code.'}`,
        });
        return;
      }

      if (result.status === 'Accepted' && result.passed === true) {
        setConsoleOutput({
          status: 'success',
          message: `✅ Sample Testcase Passed!\n\nStandard Input:\n${activeProblem.sampleInput}\n\nYour Output:\n${result.stdout || '(no output)'}\n\nExpected Output:\n${activeProblem.sampleOutput}\n\nCompiler / VM: ${result.compilerOutput ? '\n' + result.compilerOutput + '\n' : 'Zero warnings.'}\nExecution Time: ${result.time} | Memory: ${result.memory}`,
        });
      } else {
        let details = '';
        if (result.status === 'Compilation Error' && (result.compile_output || result.compileOutput || result.stderr)) {
          details = `Compilation Diagnostics:\n${result.compile_output || result.compileOutput || result.stderr}`;
        } else if (result.status === 'Runtime Error' && (result.stderr || result.message)) {
          details = `Runtime Error / Exception:\n${result.stderr || result.message}`;
        } else {
          details = `Standard Input:\n${activeProblem.sampleInput}\n\nYour Output:\n${result.stdout || '(no output)'}\n\nExpected Output:\n${activeProblem.sampleOutput}`;
        }

        setConsoleOutput({
          status: 'error',
          message: `❌ Verdict: ${result.status || 'Wrong Answer'} (${result.statusDescription || 'Outputs did not match'})\n\n${details}\n\nExecution Time: ${result.time || 'N/A'} | Memory: ${result.memory || 'N/A'}`,
        });
      }
    } catch (err: any) {
      setConsoleOutput({
        status: 'error',
        message: `❌ Network Error: Could not connect to judge execution server.\n${err.message || ''}`,
      });
    }
  };

  const handleSubmitSolution = async () => {
    if (!activeProblem || !selectedContest || consoleOutput?.status === 'running') return;

    if (!userCode.trim()) {
      setConsoleOutput({
        status: 'error',
        message: '❌ No code submitted!\nPlease write your algorithm solution in the editor before submitting to the testbench.',
      });
      return;
    }

    const testCases = (activeProblem.testCases && activeProblem.testCases.length > 0)
      ? activeProblem.testCases
      : [{ input: activeProblem.sampleInput, output: activeProblem.sampleOutput, isHidden: false }];

    setConsoleOutput({ status: 'running', message: `Compiling ${selectedLanguage.toUpperCase()} & evaluating against ${testCases.length} collegiate testcases in batch...` });

    try {
      // Smooth 0.3s–3s client jitter prevents thundering-herd CPU spikes on simultaneous contest submits
      await new Promise((r) => setTimeout(r, 300 + Math.floor(Math.random() * 2700)));
      const isExam = selectedContest.contestType !== 'practice';
      const res = await fetch('/api/icpc/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contestId: selectedContest.id,
          problemId: activeProblem.id,
          sourceCode: userCode,
          language: selectedLanguage,
          testCases,
          examMode: isExam,
          userId: user?.id,
        }),
      });

      const batch = await res.json();
      if (!res.ok && !batch?.verdict) {
        setConsoleOutput({
          status: 'error',
          message: `❌ Judge Error: ${batch?.error || 'Server error while evaluating submission.'}`,
        });
        return;
      }

      const maxTime = batch.maxTime || '0ms';
      const maxMemory = batch.maxMemory || '0MB';
      const totalCount = batch.totalCount || testCases.length;

      if (batch.passed === true) {
        // Automatic Points and Streak Credit
        const today = new Date().toISOString().split('T')[0];
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        const isAlreadySolved = progress.solvedProblemIds.includes(activeProblem.id);

        let newStreak = progress.streak;
        if (progress.lastSolvedDate === yesterday) {
          newStreak = progress.streak + 1;
        } else if (progress.lastSolvedDate === today) {
          newStreak = progress.streak;
        } else {
          newStreak = 1;
        }

        const pointsToAdd = isAlreadySolved ? 0 : activeProblem.points;
        const newTotalPoints = progress.totalPoints + pointsToAdd;
        const updatedSolved = isAlreadySolved
          ? progress.solvedProblemIds
          : [...progress.solvedProblemIds, activeProblem.id];

        const updatedProgress: StudentIcpcProgress = {
          streak: newStreak,
          lastSolvedDate: today,
          totalPoints: newTotalPoints,
          solvedProblemIds: updatedSolved,
        };

        setProgress(updatedProgress);
        try {
          localStorage.setItem('linkora_icpc_progress', JSON.stringify(updatedProgress));
        } catch (e) {}

        // Persist cross-device progress to Supabase
        if (user?.id) {
          fetch('/api/icpc/progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contestId: selectedContest.id,
              problemId: activeProblem.id,
              verifiedSubmissionToken: batch.verifiedSubmissionToken,
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((syncData) => {
              if (syncData?.success && syncData?.progress) {
                setProgress(syncData.progress);
                try {
                  localStorage.setItem('linkora_icpc_progress', JSON.stringify(syncData.progress));
                } catch {}
              }
            })
            .catch(() => {});
        }

        setConsoleOutput({
          status: 'success',
          message: `🎉 ACCEPTED (AC)\n\nVerdict: All ${totalCount}/${totalCount} Testcases Passed!\nLanguage: ${selectedLanguage.toUpperCase()} (Private Multicore Compiler)\nPeak Runtime: ${maxTime}\nPeak Memory: ${maxMemory}\n\n⚡ Points Credited: +${pointsToAdd} Arena Points (Total: ${newTotalPoints} pts)\n🔥 Daily Streak: ${newStreak} Day${newStreak > 1 ? 's' : ''} Active!\n${isAlreadySolved ? 'ℹ️ Problem previously solved — streak maintained.' : '🌟 First-time solve bonus credited to your collegiate rank!'}`,
        });

        const newSub: ContestSubmission = {
          id: `sub-${Date.now()}`,
          contestId: selectedContest.id,
          problemId: activeProblem.id,
          studentName: profile?.display_name || user?.email?.split('@')[0] || 'Anonymous Student',
          college: profile?.college || 'Collegiate Network',
          language: selectedLanguage.toUpperCase(),
          code: userCode,
          verdict: 'Accepted',
          runtime: maxTime,
          memory: maxMemory,
          submittedAt: 'Just now',
          pointsEarned: pointsToAdd,
        };

        setSubmissions((prev) => [newSub, ...prev]);

        // Submit verified correct solution to faculty desk (STRICT: only genuine Accepted solves)
        try {
          fetch('/api/icpc/proctor', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'record_submission',
              contestId: selectedContest.id,
              contestTitle: selectedContest.title,
              problemId: activeProblem.id,
              problemTitle: activeProblem.title,
              studentId: user?.id || 'anon',
              studentName: profile?.display_name || user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'Contestant',
              studentEmail: user?.email,
              college: (profile as any)?.college || 'Collegiate Network',
              language: selectedLanguage.toUpperCase(),
              code: userCode,
              verdict: 'Accepted',
              runtime: maxTime,
              memory: maxMemory,
              verifiedSubmissionToken: batch.verifiedSubmissionToken,
            }),
          }).catch(() => {});
        } catch {}

        // Auto-advance logic: If all questions in contest are answered, celebrate completion!
        // Otherwise, advance to the next question in the contest (e.g. A -> B).
        const contestProblems = selectedContest.problems;
        const currentProblemIndex = contestProblems.findIndex((p) => p.id === activeProblem.id);
        const hasNextProblem = currentProblemIndex >= 0 && currentProblemIndex + 1 < contestProblems.length;
        const nextProblem = hasNextProblem ? contestProblems[currentProblemIndex + 1] : null;
        const allContestProblemsSolved = contestProblems.every((p) => updatedSolved.includes(p.id));

        if (allContestProblemsSolved) {
          setNextQuestionPrompt(null);
          setContestCompletionModal({
            isOpen: true,
            contestTitle: selectedContest.title,
            totalSolved: contestProblems.length,
            totalPoints: newTotalPoints,
          });
        } else if (nextProblem) {
          const nextLetter = String.fromCharCode(65 + currentProblemIndex + 1);
          setNextQuestionPrompt({
            show: true,
            currentTitle: activeProblem.title,
            nextLetter,
            nextProblem,
            secondsLeft: 3,
          });
        }
      } else {
        setNextQuestionPrompt(null);
        const failedIdx = batch.failedCaseIndex || 1;
        let details = '';
        if (batch.verdict === 'Compilation Error' && (batch.compileOutput || batch.stderr)) {
          details = `Compilation Diagnostics:\n${batch.compileOutput || batch.stderr}`;
        } else if (batch.verdict === 'Runtime Error' && (batch.stderr || batch.message)) {
          details = `Runtime Error on Testcase #${failedIdx}:\n${batch.stderr || batch.message}`;
        } else if (batch.verdict === 'Judge Busy') {
          details = batch.error || 'Private exam compiler is temporarily busy. Please retry in a few seconds.';
        } else if (batch.failedIsHidden) {
          details = `Failed on Hidden Testcase #${failedIdx}.\n(Hidden testcase details are veiled to preserve competitive integrity)`;
        } else {
          details = `Failed on Testcase #${failedIdx}:\nInput:\n${batch.failedInput ?? ''}\n\nYour Output:\n${batch.stdout || '(no output)'}\n\nExpected Output:\n${batch.failedExpected ?? ''}`;
        }

        setConsoleOutput({
          status: 'error',
          message: `❌ Verdict: ${batch.verdict || 'Wrong Answer'} on Testcase ${failedIdx}/${totalCount}\n${batch.statusDescription ? '(' + batch.statusDescription + ')\n' : ''}\n${details}\n\nTime: ${maxTime} | Memory: ${maxMemory}`,
        });

        const newSub: ContestSubmission = {
          id: `sub-${Date.now()}`,
          contestId: selectedContest.id,
          problemId: activeProblem.id,
          studentName: profile?.display_name || user?.email?.split('@')[0] || 'Anonymous Student',
          college: profile?.college || 'Collegiate Network',
          language: selectedLanguage.toUpperCase(),
          code: userCode,
          verdict: batch.verdict === 'Compilation Error' ? 'Compilation Error' : (batch.verdict === 'Time Limit Exceeded' ? 'Time Limit Exceeded' : (batch.verdict === 'Runtime Error' ? 'Runtime Error' : 'Wrong Answer')),
          runtime: maxTime,
          memory: maxMemory,
          submittedAt: 'Just now',
          pointsEarned: 0,
        };

        setSubmissions((prev) => [newSub, ...prev]);
      }
    } catch (err: any) {
      setConsoleOutput({
        status: 'error',
        message: `❌ Testbench Evaluation Error: Could not connect to judge execution server.\n${err.message || ''}`,
      });
    }
  };

  const filteredContests = contests.filter((c) => {
    // 🎓 College Isolation Gate for Faculty Private Labs
    const isFacultyLab = c.category === 'faculty' || c.visibility === 'passcode';
    if (isFacultyLab && c.college && c.college !== 'Partner Collegiate Network' && c.college !== 'All Campuses') {
      const uRole = (profile?.role || '').toLowerCase();
      const isAdminOrFaculty = uRole === 'admin' || uRole === 'teacher' || uRole === 'faculty' || uRole === 'professor' || isFacultyUser;
      const isUnlocked = unlockedContests[c.id];

      if (!isAdminOrFaculty && !isUnlocked) {
        if (!user) {
          // Unauthenticated visitors do not see private college labs
          return false;
        }
        const studentCollege = ((profile as any)?.college || (user as any)?.user_metadata?.college || '').trim().toLowerCase();
        const contestCollege = c.college.trim().toLowerCase();

        // If student has no college registered or it doesn't match the contest college, hide it
        if (!studentCollege || (!studentCollege.includes(contestCollege) && !contestCollege.includes(studentCollege))) {
          return false;
        }
      }
    }

    const cat = c.category || (c.companyTag ? 'placement' : c.visibility === 'passcode' ? 'faculty' : 'icpc');
    if (cat !== selectedTrack) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = c.title.toLowerCase().includes(q);
      const matchOrganizer = c.organizer.toLowerCase().includes(q);
      const matchCompany = (c.companyTag || '').toLowerCase().includes(q);
      const matchProblems = c.problems.some((p) => p.title.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q)));
      if (!matchTitle && !matchOrganizer && !matchCompany && !matchProblems) return false;
    }
    return true;
  });

  // If Arena is OFFLINE, show maintenance screen
  if (!isArenaLive) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="max-w-md w-full p-8 rounded-3xl bg-charcoal-900 border border-charcoal-750 shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-3xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
              ARENA OFFLINE // MAINTENANCE
            </span>
            <h1 className="text-2xl font-black text-white">Competitive Practice Temporarily Paused</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              The collegiate competitive programming arena is undergoing scheduled maintenance or problem revisions.
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            <Link href="/">
              <Button size="md" variant="primary" className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs">
                Return to Campus Home
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050608] text-zinc-100 flex flex-col relative overflow-x-clip selection:bg-emerald-500/25 selection:text-emerald-200">
      {/* Subtle Misty Emerald-Sage Top Atmospheric Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 inset-x-0 h-[540px] z-0"
        style={{
          background:
            'radial-gradient(ellipse 92% 400px at 45% 0%, rgba(68, 134, 106, 0.46) 0%, rgba(36, 78, 62, 0.30) 44%, rgba(5, 6, 8, 0) 78%), radial-gradient(ellipse 60% 280px at 78% 20px, rgba(84, 152, 122, 0.20) 0%, rgba(5, 6, 8, 0) 72%)',
        }}
      />

      <main className="flex-1 pb-24 relative z-10">

        {/* Matte Obsidian Hero Header */}
        <section className="relative pt-10 pb-10 border-b border-white/[0.07]">
          <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 2xl:px-16">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              {/* Left Column: Brand Pill, Pure White Title & High-Contrast CTAs */}
              <div className="space-y-4 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.11] text-zinc-300 text-[11px] font-mono tracking-[0.14em] uppercase backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>Zero-Cheat Placement Engine</span>
                </div>

                <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08]">
                  Competitive Practice.
                </h1>

                <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
                  Real timed Online Assessments with fullscreen lock and verified coding scores.
                </p>

                <div className="flex items-center gap-3 pt-1 flex-wrap">
                  <a
                    href="#practice-contests"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] font-semibold text-xs sm:text-sm transition-colors shadow-[0_1px_18px_rgba(255,255,255,0.14)]"
                  >
                    <span>Start Mock OA</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={handleHostContestClick}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-zinc-200 hover:text-white border border-white/[0.12] font-medium text-xs sm:text-sm transition-colors cursor-pointer"
                  >
                    <span>Host Faculty Lab</span>
                  </button>

                  {isFacultyUser && (
                    <Link
                      href="/teacher/dashboard?tab=icpc"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium text-xs sm:text-sm transition-colors"
                    >
                      <ShieldAlert className="w-4 h-4 text-emerald-400" />
                      <span>Faculty Proctor Desk</span>
                    </Link>
                  )}
                </div>
              </div>

              {/* Right Column: Compact 3-Metric Obsidian Telemetry Card */}
              {user ? (
                <div className="flex items-center gap-6 px-6 py-4 rounded-2xl bg-[#0B0D12]/90 border border-white/[0.08] backdrop-blur-md shadow-2xl self-start lg:self-auto">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">Streak</div>
                    <div className="text-lg font-bold text-white mt-0.5 tabular-nums">
                      {progress.streak}{' '}
                      <span className="text-xs font-normal text-zinc-400">day{progress.streak === 1 ? '' : 's'}</span>
                    </div>
                  </div>

                  <div className="w-px h-9 bg-white/[0.08]" />

                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">Solved</div>
                    <div className="text-lg font-bold text-emerald-400 mt-0.5 tabular-nums">
                      {progress.solvedProblemIds.length}{' '}
                      <span className="text-xs font-normal text-zinc-400">probs</span>
                    </div>
                  </div>

                  <div className="w-px h-9 bg-white/[0.08]" />

                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">Arena Points</div>
                    <div className="text-lg font-bold text-white mt-0.5 tabular-nums">
                      {progress.totalPoints}{' '}
                      <span className="text-xs font-normal text-zinc-400">pts</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-5 px-5 py-4 rounded-2xl bg-[#0B0D12]/90 border border-white/[0.08] backdrop-blur-md shadow-2xl self-start lg:self-auto">
                  <div>
                    <div className="text-xs font-semibold text-white">Track your Streak &amp; Verified Score</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">Sign in to save solves and unlock rankings.</div>
                  </div>
                  <Link
                    href="/login?next=%2Ficpc"
                    className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B] text-xs font-semibold transition-colors shrink-0"
                  >
                    Sign In
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Campus Champions Leaderboard Section (Controlled via Admin Control Center Toggle) */}
        {isLeaderboardLive && (
          <section className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 2xl:px-16 pt-8">
            <div className="rounded-3xl bg-[#0B0D12] border border-white/[0.08] p-5 sm:p-6 shadow-2xl relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-200">
                    <Trophy className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base sm:text-lg font-semibold text-white">Campus Champions Leaderboard</h2>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                        LIVE
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      Top placement contenders ranked by verified solves and daily streak
                    </p>
                  </div>
                </div>

                {/* Weekly vs Overall Tab Switcher */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#06080C] border border-white/[0.08] self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setLeaderboardTab('weekly')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                      leaderboardTab === 'weekly'
                        ? 'bg-white/[0.1] text-white border border-white/[0.12]'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Weekly</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeaderboardTab('all-time')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                      leaderboardTab === 'all-time'
                        ? 'bg-white/[0.1] text-white border border-white/[0.12]'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5 text-zinc-300" />
                    <span>All-Time</span>
                  </button>
                </div>
              </div>

              {/* Leaderboard Grid */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-5 gap-3">
                {(leaderboardTab === 'weekly' ? WEEKLY_LEADERBOARD : OVERALL_LEADERBOARD).map((champ) => {
                  const isTop = champ.rank === 1;
                  return (
                    <div
                      key={champ.name}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        isTop
                          ? 'bg-[#11151E] border-emerald-500/35'
                          : 'bg-[#080A0E] border-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md ${
                            isTop
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-white/[0.06] text-zinc-400'
                          }`}
                        >
                          #{champ.rank}
                        </span>
                        <span className="text-sm">{champ.avatar}</span>
                      </div>
                      <div className="font-semibold text-white text-xs truncate" title={champ.name}>
                        {champ.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate mb-2" title={champ.college}>
                        {champ.college}
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono pt-2 border-t border-white/[0.06]">
                        <span className="text-zinc-200 font-semibold">{champ.points} pts</span>
                        <span className="text-emerald-400 flex items-center gap-0.5">
                          <Flame className="w-3 h-3" />
                          <span>{champ.streak}d</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Current User Standing Banner */}
              <div className="mt-4 px-4 py-3 rounded-2xl bg-[#080A0E] border border-white/[0.07] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center justify-center font-mono font-semibold text-xs">
                    #1
                  </div>
                  <div>
                    <span className="font-medium text-zinc-400">Your Standing: </span>
                    <span className="text-white font-mono font-semibold">
                      {profile?.display_name || user?.email?.split('@')[0] || 'You'} ({progress.totalPoints} pts • {progress.streak}d streak)
                    </span>
                  </div>
                </div>
                <div className="text-[11px] font-mono text-zinc-400 flex items-center gap-2">
                  <span className="text-emerald-400">✓ Daily streak active</span>
                  <span>•</span>
                  <span>Solve problems below to climb rank</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Controls Bar + Two-Column Assessment Workspace */}
        <section className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-14 2xl:px-16 pt-8 space-y-6">
          {/* Controls Header: Monochrome Segmented Tabs on Left & Minimalist Search on Right */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Monochrome Segmented Track Selector */}
            <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#0B0D12] border border-white/[0.08] overflow-x-auto select-none scrollbar-none self-start max-w-full">
              <button
                type="button"
                onClick={() => setSelectedTrack('placement')}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 border ${
                  selectedTrack === 'placement'
                    ? 'bg-white/[0.1] text-white border-white/[0.12] shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 border-transparent'
                }`}
              >
                <span>Company Placement</span>
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-white/[0.07] text-zinc-300 tabular-nums">
                  {contests.filter((c) => c.category === 'placement' || Boolean(c.companyTag)).length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTrack('faculty')}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 border ${
                  selectedTrack === 'faculty'
                    ? 'bg-white/[0.1] text-white border-white/[0.12] shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 border-transparent'
                }`}
              >
                <span>Faculty Labs</span>
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-white/[0.07] text-zinc-300 tabular-nums">
                  {contests.filter((c) => c.category === 'faculty' || c.visibility === 'passcode').length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTrack('icpc')}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 border ${
                  selectedTrack === 'icpc'
                    ? 'bg-white/[0.1] text-white border-white/[0.12] shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 border-transparent'
                }`}
              >
                <span>Speedrun Contests</span>
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-white/[0.07] text-zinc-300 tabular-nums">
                  {contests.filter((c) => c.category === 'icpc' || (!c.category && !c.companyTag && c.visibility !== 'passcode')).length}
                </span>
              </button>
            </div>

            {/* Minimalist Obsidian Search Input */}
            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company, topic, or faculty..."
                className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500/45 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Main 2-Column Workspace */}
          <div id="practice-contests" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (~65%): Unified Available Assessment Tracks */}
            <div className="lg:col-span-8 rounded-3xl bg-[#0B0D12] border border-white/[0.08] p-5 sm:p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
                <div>
                  <h2 className="text-base sm:text-lg font-semibold text-white">
                    Available Assessment Tracks
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Select a company simulation or launch any verified coding problem directly.
                  </p>
                </div>
                <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.08] text-zinc-400 shrink-0 tabular-nums">
                  {filteredContests.length} track{filteredContests.length === 1 ? '' : 's'}
                </span>
              </div>

              {isLoading ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-7 h-7 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-mono text-zinc-400">Loading assessment tracks...</p>
                </div>
              ) : filteredContests.length === 0 ? (
                <div className="py-14 text-center rounded-2xl bg-[#080A0E] border border-white/[0.06] space-y-3">
                  <Terminal className="w-8 h-8 text-zinc-500 mx-auto" />
                  <h3 className="text-sm font-semibold text-white">No Assessment Tracks Found</h3>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                    Try another track tab or clear your search filter.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredContests.map((contest, idx) => {
                    const isUpcoming =
                      contest.status === 'upcoming' ||
                      (contest.contestType !== 'practice' &&
                        Boolean(contest.startTime) &&
                        new Date() < new Date(contest.startTime!));
                    const isContestFullySolved =
                      contest.problems.length > 0 &&
                      contest.problems.every((p) => progress.solvedProblemIds.includes(p.id));
                    const solvedCount = contest.problems.filter((p) =>
                      progress.solvedProblemIds.includes(p.id)
                    ).length;

                    return (
                      <div
                        key={contest.id}
                        className={`rounded-2xl border p-5 transition-all space-y-4 ${
                          idx === 0
                            ? 'bg-[#10131C] border-white/[0.14]'
                            : 'bg-[#080A0E] border-white/[0.07] hover:border-white/[0.14]'
                        }`}
                      >
                        {/* Top Header & Primary Enter Action */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="space-y-2 min-w-0">
                            {/* Subtle Status & Metadata Badges */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-zinc-300">
                                {contest.category === 'placement' || contest.companyTag
                                  ? contest.companyTag || 'Placement'
                                  : contest.category === 'faculty' || contest.visibility === 'passcode'
                                  ? 'Faculty Lab'
                                  : 'Speedrun'}
                              </span>

                              <span
                                className={`inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                                  contest.status === 'live'
                                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                                    : isUpcoming
                                    ? 'bg-white/[0.05] text-zinc-300 border-white/[0.1]'
                                    : 'bg-white/[0.05] text-zinc-400 border-white/[0.08]'
                                }`}
                              >
                                {contest.status === 'live' && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                )}
                                <span>
                                  {contest.status === 'live' ? 'Live' : isUpcoming ? 'Upcoming' : 'Practice'}
                                </span>
                              </span>

                              {contest.visibility === 'passcode' && (
                                <>
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.09] text-zinc-300">
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>Private</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleCopyRoomLink(contest);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[10px] font-mono text-zinc-300 transition-colors cursor-pointer"
                                    title="Copy Direct Classroom Invite Link"
                                  >
                                    {copiedContestId === contest.id ? (
                                      <>
                                        <Check className="w-2.5 h-2.5 text-emerald-400" />
                                        <span className="text-emerald-300">Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-2.5 h-2.5" />
                                        <span>Copy Link</span>
                                      </>
                                    )}
                                  </button>
                                </>
                              )}
                            </div>

                            <div>
                              <h3 className="text-base sm:text-lg font-semibold text-white leading-snug">
                                {contest.title}
                              </h3>
                              <p className="text-xs text-zinc-400 mt-1">{contest.subtitle}</p>
                            </div>

                            {/* Compact Meta Row */}
                            <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-zinc-400">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-zinc-500" />
                                <span>{contest.durationMinutes} min</span>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <GraduationCap className="w-3.5 h-3.5 text-zinc-500" />
                                <span className="text-zinc-300">{contest.organizer}</span>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3 h-3 text-zinc-500" />
                                <span>{contest.participantCount} Registered</span>
                              </span>
                            </div>
                          </div>

                          {/* Crisp Primary Track Action */}
                          <div className="shrink-0">
                            {isUpcoming ? (
                              <button
                                type="button"
                                onClick={() => setUpcomingLockedContest(contest)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 text-xs font-mono cursor-pointer transition-colors"
                              >
                                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{formatContestSchedule(contest.startTime)}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleInitiateArena(contest)}
                                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                  !user
                                    ? 'bg-white/[0.08] hover:bg-white/[0.14] text-zinc-100 border border-white/[0.12]'
                                    : contest.visibility === 'passcode' && !unlockedContests[contest.id]
                                    ? 'bg-white/[0.1] hover:bg-white/[0.16] text-white border border-white/[0.14]'
                                    : isContestFullySolved
                                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30'
                                    : idx === 0
                                    ? 'bg-[#FAFAFA] hover:bg-[#E4E4E7] text-[#09090B]'
                                    : 'bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/[0.12]'
                                }`}
                              >
                                <span>
                                  {!user
                                    ? 'Sign In to Enter'
                                    : contest.visibility === 'passcode' && !unlockedContests[contest.id]
                                    ? 'Enter Passcode'
                                    : isContestFullySolved
                                    ? `Solved (${solvedCount}/${contest.problems.length})`
                                    : solvedCount > 0
                                    ? `Resume (${solvedCount}/${contest.problems.length})`
                                    : 'Enter'}
                                </span>
                                {!user || (contest.visibility === 'passcode' && !unlockedContests[contest.id]) ? (
                                  <Lock className="w-3.5 h-3.5" />
                                ) : isContestFullySolved ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  <ArrowRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Upcoming Countdown Banner */}
                        {isUpcoming && contest.startTime && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-white/[0.08] flex items-center justify-between text-xs font-mono text-zinc-300">
                            <span className="flex items-center gap-2">
                              <Clock className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Opens: {formatContestSchedule(contest.startTime)}</span>
                            </span>
                            <span className="text-[11px] text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-500/25">
                              {getTimeUntilContest(contest.startTime)}
                            </span>
                          </div>
                        )}

                        {/* Interactive Problem Pills Row */}
                        <div className="pt-3 border-t border-white/[0.06] space-y-2">
                          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                            <span>PROBLEM SET ({contest.problems.length})</span>
                            <span>SCORING: {(contest.scoringType || 'icpc').toUpperCase()}</span>
                          </div>

                          <div className="space-y-1.5">
                            {contest.problems.map((problem, pIdx) => {
                              const isProblemSolved = progress.solvedProblemIds.includes(problem.id);
                              return (
                                <div
                                  key={problem.id}
                                  onClick={() => {
                                    if (isUpcoming) {
                                      setUpcomingLockedContest(contest);
                                      return;
                                    }
                                    handleInitiateArena(contest, problem);
                                  }}
                                  className={`px-3.5 py-2.5 rounded-xl bg-[#050608]/80 border border-white/[0.06] transition-all flex items-center justify-between gap-3 ${
                                    isUpcoming
                                      ? 'cursor-not-allowed opacity-70'
                                      : 'hover:bg-white/[0.04] hover:border-white/[0.14] cursor-pointer group/prob'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="text-xs font-mono font-semibold text-zinc-400 shrink-0">
                                      {String.fromCharCode(65 + pIdx)}.
                                    </span>
                                    <span className="text-xs font-medium text-zinc-200 group-hover/prob:text-white truncate">
                                      {problem.title}
                                    </span>
                                    <span
                                      className={`text-[10px] font-mono px-2 py-0.5 rounded-md border shrink-0 ${
                                        problem.difficulty === 'Easy'
                                          ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                                          : problem.difficulty === 'Hard'
                                          ? 'bg-rose-500/10 border-rose-500/25 text-rose-400'
                                          : 'bg-white/[0.05] border-white/[0.1] text-zinc-300'
                                      }`}
                                    >
                                      {problem.difficulty}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-[11px] font-mono text-zinc-500">+{problem.points} pts</span>
                                    {isProblemSolved ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 text-[10px] font-mono font-semibold">
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Solved</span>
                                      </span>
                                    ) : isUpcoming ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-zinc-400 text-[10px] font-mono">
                                        <Lock className="w-2.5 h-2.5" />
                                        <span>Locked</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] group-hover/prob:bg-[#FAFAFA] group-hover/prob:text-[#09090B] border border-white/[0.1] text-zinc-200 text-[10px] font-semibold transition-colors">
                                        <span>Solve</span>
                                        <ChevronRight className="w-3 h-3" />
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {isFacultyUser && (contest.category === 'faculty' || contest.visibility === 'passcode') && (
                          <div className="pt-1 flex justify-end">
                            <Link
                              href="/teacher/dashboard?tab=icpc"
                              className="text-[11px] font-mono text-emerald-400 hover:text-emerald-300 underline"
                            >
                              Open Faculty Proctor Desk
                            </Link>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column (~35%): Proctor & Integrity Guard Panel */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-3xl bg-[#0B0D12] border border-white/[0.08] p-5 sm:p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">Proctor &amp; Integrity Guard</h2>
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-zinc-400">
                  Engine
                </span>
              </div>

              {/* Crisp Dark Sandbox Preview Visual */}
              <div className="rounded-2xl bg-[#06080C] border border-white/[0.08] overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/[0.06] bg-white/[0.02]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-zinc-700" />
                    <span className="w-2 h-2 rounded-full bg-zinc-700" />
                    <span className="w-2 h-2 rounded-full bg-zinc-700" />
                    <span className="text-[10px] font-mono text-zinc-500 ml-1.5">oa-sandbox.cpp</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-[10px] font-mono text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Lockdown Ready</span>
                  </span>
                </div>

                <div className="p-4 font-mono text-[11px] leading-relaxed text-zinc-400 space-y-1 select-none">
                  <div>
                    <span className="text-zinc-500">1</span>{' '}
                    <span className="text-emerald-400/90">int</span>{' '}
                    <span className="text-zinc-100">maxUniqueWindow</span>(string s) {'{'}
                  </div>
                  <div>
                    <span className="text-zinc-500">2</span>{' '}
                    <span className="pl-3 text-zinc-400">vector&lt;int&gt; seen(256, -1);</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">3</span>{' '}
                    <span className="pl-3 text-zinc-400">int left = 0, best = 0;</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">4</span>{' '}
                    <span className="pl-3 text-emerald-400/90">for</span> (int r = 0; r &lt; s.size(); ++r) {'{'}
                  </div>
                  <div>
                    <span className="text-zinc-500">5</span>{' '}
                    <span className="pl-6 text-zinc-300">best = max(best, r - left + 1);</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">6</span>{' '}
                    <span className="pl-3 text-zinc-500">{'}'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">7</span>{' '}
                    <span className="text-zinc-100">{'}'}</span>
                  </div>
                </div>
              </div>

              {/* Verification Checklist */}
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                  <span className="flex items-center gap-2.5 text-zinc-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Fullscreen Lock</span>
                  </span>
                  <span className="font-mono text-white font-medium">Active</span>
                </div>

                <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                  <span className="flex items-center gap-2.5 text-zinc-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Tab-Switch Guard</span>
                  </span>
                  <span className="font-mono text-white font-medium">Enforced</span>
                </div>

                <div className="flex items-center justify-between py-2">
                  <span className="flex items-center gap-2.5 text-zinc-300">
                    <Camera className="w-4 h-4 text-zinc-400 shrink-0" />
                    <span>Dual-Lens Phone Cam</span>
                  </span>
                  <span className="font-mono text-zinc-400">Optional</span>
                </div>
              </div>

              {/* Rankings Unlock Note */}
              <div className="pt-3 border-t border-white/[0.07] flex items-center gap-2.5 text-xs text-zinc-400">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Rankings unlock after 1 verified solve</span>
              </div>
            </aside>
          </div>
        </section>

        {/* LeetCode-style Problem Solver Modal with Recruiter-Grade Proctoring */}
        {mounted && Boolean(user) && activeProblem && selectedContest && typeof document !== 'undefined' && createPortal(
          <div id="icpc-exam-proctor-portal" className="fixed inset-0 z-[99999] bg-charcoal-950 overflow-hidden">
            {(() => {
              const isContestTimeEnded = selectedContest.contestType !== 'practice' && Boolean(selectedContest.endTime) && new Date() >= new Date(selectedContest.endTime);
              const isProctorRequired = selectedContest.contestType !== 'practice' && !isContestTimeEnded;

              const handleExitArena = () => {
                if (typeof document !== 'undefined' && document.fullscreenElement) {
                  document.exitFullscreen().catch(() => {});
                }
                if (user?.id) {
                  try {
                    const payload = JSON.stringify({ action: 'exit_session', studentId: user.id });
                    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
                      navigator.sendBeacon('/api/icpc/proctor', new Blob([payload], { type: 'application/json' }));
                    } else {
                      fetch('/api/icpc/proctor', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: payload,
                        keepalive: true,
                      }).catch(() => {});
                    }
                  } catch {}
                }
                setActiveProblem(null);
              };

              const arenaContent = (
                <div className="fixed inset-0 z-0 bg-charcoal-950 flex flex-col text-white w-full h-[100dvh] max-h-[100dvh] overflow-hidden animate-in fade-in duration-150 select-none">
                  {/* Top Navigation Bar (56px) */}
                  <header className="h-14 shrink-0 px-4 bg-charcoal-900 border-b border-charcoal-800 flex items-center justify-between gap-3 select-none">
                    {/* Left: Exit Arena, Contest Title, and Problem Switcher */}
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={handleExitArena}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-charcoal-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-charcoal-700 hover:border-rose-500/40 text-xs font-mono font-bold transition-all cursor-pointer shrink-0"
                        title="Exit Arena & Restore Standard Window"
                      >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Exit Arena</span>
                  </button>

                  <div className="h-5 w-[1px] bg-charcoal-750 shrink-0" />

                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-white truncate max-w-[140px] sm:max-w-xs">
                      {selectedContest.title}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shrink-0">
                      Competitive Practice
                    </span>
                  </div>

                  {/* Problem selector tabs [A], [B], [C] */}
                  <div className="hidden md:flex items-center gap-1 shrink-0 ml-2">
                    {selectedContest.problems.map((prob, idx) => {
                      const isCurr = prob.id === activeProblem.id;
                      const isSolved = progress.solvedProblemIds.includes(prob.id);
                      return (
                        <button
                          key={prob.id}
                          type="button"
                          onClick={() => switchProblem(prob)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all flex items-center gap-1 cursor-pointer ${
                            isCurr
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-xs'
                              : isSolved
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:border-emerald-400'
                              : 'bg-charcoal-800/80 text-slate-400 hover:text-white border border-charcoal-700'
                          }`}
                          title={`Problem ${String.fromCharCode(65 + idx)}: ${prob.title} ${isSolved ? '(Solved)' : ''}`}
                        >
                          {isSolved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                          <span>{String.fromCharCode(65 + idx)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Middle: Live Proctor, Full-Screen & Siri Status */}
                <div className="hidden lg:flex items-center gap-2 shrink-0 text-xs font-mono">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-charcoal-800 border border-charcoal-700 text-slate-300">
                    <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="text-[11px]">Full-Screen Locked</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-charcoal-800 border border-cyan-500/30 text-cyan-300">
                    <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="text-[11px]">AI Proctor Guard Live</span>
                  </div>
                  <div
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 transition-colors"
                    title="Dual-Feed Proctoring: Entire Screen Share is actively monitored"
                  >
                    <Monitor className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-[11px] font-bold">Screen Share Live</span>
                  </div>
                </div>

                {/* Right: Problem Meta info */}
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                      activeProblem.difficulty === 'Easy'
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                        : activeProblem.difficulty === 'Hard'
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                        : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                    }`}
                  >
                    {activeProblem.difficulty}
                  </span>
                  <span className="text-xs font-mono font-bold text-cyan-300 px-2 py-0.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
                    +{activeProblem.points} pts
                  </span>
                </div>
              </header>

              {/* Main 2-Column Split Arena View */}
              <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0 select-text">
                {/* LEFT COLUMN: Problem Statement & Editorial */}
                <div className="w-full lg:w-1/2 h-full flex flex-col border-r border-charcoal-800 bg-charcoal-950 overflow-hidden min-h-0">
                  {/* Left Tab Strip */}
                  <div className="h-11 shrink-0 px-4 border-b border-charcoal-800 flex items-center justify-between bg-charcoal-900/60 select-none">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSolverTab('editor')}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          solverTab === 'editor'
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-xs'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        <span>Problem Statement</span>
                      </button>

                      {selectedContest.contestType !== 'practice' && (activeProblem.solutionCode || activeProblem.solutionExplanation || activeProblem.isSolutionLocked) && (
                        <button
                          type="button"
                          onClick={() => setSolverTab('solution')}
                          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            solverTab === 'solution'
                              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-xs'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                          <span>💡 Official Editorial</span>
                          {(() => {
                            const isContestEnded = selectedContest.endTime ? new Date() >= new Date(selectedContest.endTime) : false;
                            const isSolutionLocked = !isContestEnded;
                            return isSolutionLocked ? (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                <Lock className="w-2.5 h-2.5" />
                                <span>Locked</span>
                              </span>
                            ) : (
                              <span className="text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                Unlocked
                              </span>
                            );
                          })()}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
                      <span>⏱ {activeProblem.timeLimit}</span>
                      <span>💾 {activeProblem.memoryLimit}</span>
                    </div>
                  </div>

                  {/* Left Column Scrollable Content */}
                  <div className="flex-1 overflow-y-auto p-5 text-slate-200 relative">
                    <AntiPhotoWatermarkGuard
                      studentName={profile?.display_name || user?.user_metadata?.full_name || 'Contestant'}
                      studentEmail={user?.email || ''}
                      studentCollege={(profile as any)?.college || (user as any)?.user_metadata?.college || ''}
                      contestId={selectedContest?.id || ''}
                      className="min-h-full space-y-5"
                    >
                    {solverTab === 'editor' ? (
                      <>
                        <div>
                          <h2 className="text-xl font-bold text-white mb-2">{activeProblem.title}</h2>
                          <div className="leading-relaxed whitespace-pre-line text-sm text-slate-300">
                            {activeProblem.description}
                          </div>
                        </div>

                        <div className="space-y-3 pt-3 border-t border-charcoal-800">
                          <div>
                            <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">Input Format</h4>
                            <p className="text-xs text-slate-300 leading-relaxed">{activeProblem.inputFormat}</p>
                          </div>
                          <div>
                            <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">Output Format</h4>
                            <p className="text-xs text-slate-300 leading-relaxed">{activeProblem.outputFormat}</p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-charcoal-800">
                          <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5">Constraints</h4>
                          <code className="inline-block text-amber-300 font-mono text-xs bg-charcoal-900 px-2.5 py-1 rounded-lg border border-charcoal-800">
                            {activeProblem.constraints}
                          </code>
                        </div>

                        {/* Sample Testcase */}
                        <div className="space-y-3 pt-3 border-t border-charcoal-800 font-mono text-xs">
                          <div>
                            <span className="font-bold text-slate-300 block mb-1 font-sans">Sample Input:</span>
                            <pre className="p-3 rounded-xl bg-charcoal-900 border border-charcoal-800 text-emerald-300 overflow-x-auto leading-relaxed">
                              {activeProblem.sampleInput}
                            </pre>
                          </div>
                          <div>
                            <span className="font-bold text-slate-300 block mb-1 font-sans">Sample Output:</span>
                            <pre className="p-3 rounded-xl bg-charcoal-900 border border-charcoal-800 text-cyan-300 overflow-x-auto leading-relaxed">
                              {activeProblem.sampleOutput}
                            </pre>
                          </div>
                        </div>
                      </>
                    ) : (
                      /* Tab 2: Editorial */
                      (() => {
                        const isContestEnded = selectedContest.endTime ? new Date() >= new Date(selectedContest.endTime) : false;
                        const isSolutionLocked = !isContestEnded;

                        if (isSolutionLocked) {
                          const minutesLeft = Math.max(0, Math.round((new Date(selectedContest.endTime).getTime() - Date.now()) / 60000));
                          return (
                            <div className="p-8 rounded-3xl bg-charcoal-900 border border-charcoal-750 text-center space-y-4 my-auto">
                              <div className="w-16 h-16 rounded-3xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400 shadow-sm">
                                <Lock className="w-8 h-8" />
                              </div>
                              <div className="max-w-md mx-auto space-y-2">
                                <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  ICPC INTEGRITY LOCK // LIVE CONTEST
                                </span>
                                <h3 className="text-xl font-bold text-white">
                                  Official Editorial & Solution Locked
                                </h3>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                  This contest is actively in session. To preserve academic fairness and prevent code sharing during the competition, the professor's official solution and editorial unlock automatically when the contest ends.
                                </p>
                                <div className="p-3 rounded-2xl bg-charcoal-950 border border-charcoal-800 text-xs font-mono text-cyan-300">
                                  ⏱ Countdown: ~{minutesLeft} min remaining (Ends {new Date(selectedContest.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                                </div>
                              </div>
                              <div className="pt-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSolverTab('editor')}
                                  leftIcon={<Code2 className="w-3.5 h-3.5 text-cyan-400" />}
                                  className="text-xs font-mono text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/10"
                                >
                                  Return to Problem Statement
                                </Button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-4">
                            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 flex items-start justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <GraduationCap className="w-4 h-4 text-indigo-400" />
                                  <span className="text-xs font-bold text-white">
                                    Verified Faculty Editorial • {selectedContest.organizer}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-300 mt-1">
                                  Official algorithmic explanation and optimal reference code authored by faculty for post-contest study and interview mastery.
                                </p>
                              </div>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                                Editorial Unlocked
                              </span>
                            </div>

                            <div className="p-4 rounded-2xl bg-charcoal-900 border border-charcoal-750 space-y-2">
                              <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
                                Algorithmic Approach & Complexity
                              </h4>
                              <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                                {activeProblem.solutionExplanation || activeProblem.explanation || 'Optimal mathematical and dynamic programming approach with minimal state transitions.'}
                              </p>
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                                <span>Official Solution Code ({activeProblem.solutionLanguage?.toUpperCase() || 'C++'})</span>
                                {activeProblem.solutionCode && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopySolutionCode(activeProblem.solutionCode || '')}
                                    className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-white transition-colors cursor-pointer"
                                  >
                                    {copiedSolution ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                                        <span className="text-emerald-300">Copied!</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Copy Solution</span>
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>

                              <pre className="p-4 rounded-2xl bg-charcoal-950 border border-charcoal-700 text-xs font-mono text-cyan-200 overflow-x-auto leading-relaxed max-h-[350px]">
                                {activeProblem.solutionCode || '// The faculty mentor has not uploaded reference solution code for this problem yet.'}
                              </pre>
                            </div>
                          </div>
                        );
                      })()
                    )}
                    </AntiPhotoWatermarkGuard>
                  </div>
                </div>

                {/* RIGHT COLUMN: Code Editor & Testbench */}
                {(() => {
                  const allowedLanguages = (activeProblem.allowedLanguages && activeProblem.allowedLanguages.length > 0)
                    ? activeProblem.allowedLanguages
                    : (['cpp', 'python', 'java'] as ('cpp' | 'python' | 'java')[]);

                  const isContestTimeEnded = selectedContest.contestType !== 'practice' && Boolean(selectedContest.endTime) && new Date() >= new Date(selectedContest.endTime);
                  const isAllContestProblemsSolved = selectedContest.problems.length > 0 && selectedContest.problems.every((p) => progress.solvedProblemIds.includes(p.id));
                  const isArenaReadOnly = isContestTimeEnded || isAllContestProblemsSolved;

                  return (
                    <div className="w-full lg:w-1/2 h-full flex flex-col bg-charcoal-900/40 overflow-hidden min-h-0">
                      {/* Editor Toolbar (h-11) */}
                      <div className="h-11 shrink-0 px-4 border-b border-charcoal-800 flex items-center justify-between bg-charcoal-900 select-none gap-2">
                        {/* Language switcher depending on allowed languages */}
                        <div className="flex items-center gap-1.5">
                          {allowedLanguages.map((lang) => (
                            <button
                              key={lang}
                              type="button"
                              onClick={() => handleSelectLanguage(lang)}
                              className={`px-2.5 py-1 rounded-lg uppercase text-xs font-mono font-bold transition-all cursor-pointer ${
                                selectedLanguage === lang
                                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-xs'
                                  : 'text-slate-400 hover:text-white border border-transparent'
                              }`}
                            >
                              {lang}
                            </button>
                          ))}
                        </div>

                        {/* Action buttons (Run & Submit) right in the Editor Toolbar */}
                        <div className="flex items-center gap-2">
                          <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-mono text-slate-400 mr-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            <span>Anti-Cheat</span>
                          </div>

                          <button
                            type="button"
                            disabled={isArenaReadOnly}
                            onClick={handleRunSample}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-mono font-bold transition-all shadow-xs ${
                              isArenaReadOnly
                                ? 'bg-charcoal-800 text-slate-500 border-charcoal-700 cursor-not-allowed'
                                : 'bg-charcoal-800 hover:bg-charcoal-700 text-slate-200 hover:text-white border-charcoal-700 cursor-pointer active:scale-95'
                            }`}
                            title={isArenaReadOnly ? 'Assessment has concluded (Read-only mode)' : 'Run sample testcase and compile code'}
                          >
                            <Play className={`w-3.5 h-3.5 ${isArenaReadOnly ? 'text-slate-500 fill-slate-500/20' : 'text-cyan-400 fill-cyan-400/20'}`} />
                            <span>Run</span>
                          </button>

                          <button
                            type="button"
                            disabled={isArenaReadOnly}
                            onClick={handleSubmitSolution}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-lg border text-xs font-mono font-bold transition-all shadow-sm ${
                              isArenaReadOnly
                                ? 'bg-charcoal-800 text-slate-500 border-charcoal-700 cursor-not-allowed'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500/50 cursor-pointer active:scale-95'
                            }`}
                            title={isArenaReadOnly ? 'All problems submitted or contest time ended (Read-only mode)' : 'Submit code against all testcases'}
                          >
                            <CheckCircle2 className={`w-3.5 h-3.5 ${isArenaReadOnly ? 'text-slate-500' : 'text-emerald-200'}`} />
                            <span>{isArenaReadOnly ? 'Submitted (Read-Only)' : 'Submit'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Next Question Auto-Advance Toast / Banner */}
                      {nextQuestionPrompt && (
                        <div className="px-4 py-2.5 bg-emerald-950/90 border-b border-emerald-500/40 flex items-center justify-between gap-3 text-xs animate-in slide-in-from-top-2 duration-200 backdrop-blur-sm select-none">
                          <div className="flex items-center gap-2 text-emerald-300 font-mono">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>
                              <strong>Correct! Solution Accepted!</strong> Advancing to Problem {nextQuestionPrompt.nextLetter} in {nextQuestionPrompt.secondsLeft}s...
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => switchProblem(nextQuestionPrompt.nextProblem)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors shadow-sm"
                            >
                              <span>Problem {nextQuestionPrompt.nextLetter} Now</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setNextQuestionPrompt(null)}
                              className="px-2 py-1 rounded-lg text-slate-400 hover:text-white text-xs cursor-pointer"
                            >
                              Stay Here
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Read-Only Status Banner when submissions are locked */}
                      {isArenaReadOnly && (
                        <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-300 font-mono select-none">
                          <div className="flex items-center gap-2">
                            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                              {isContestTimeEnded
                                ? '⏰ Contest Time Ended — Submissions are closed. Editor is in read-only mode.'
                                : '🏆 Assessment Completed — All questions submitted! Editor is in read-only review mode.'}
                            </span>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold shrink-0">
                            Read Only Mode
                          </span>
                        </div>
                      )}

                      {/* Full-Height Code Editor Area */}
                      <div className="flex-1 relative min-h-0 bg-charcoal-950 flex flex-col">
                        <textarea
                          value={userCode}
                          readOnly={isArenaReadOnly}
                          disabled={isArenaReadOnly}
                          onChange={(e) => {
                            if (isArenaReadOnly) return;
                            const val = e.target.value;
                            setUserCode(val);
                            if (activeProblem) {
                              const k = `${activeProblem.id}_${selectedLanguage}`;
                              setCodeDrafts((prev) => ({ ...prev, [k]: val }));
                            }
                          }}
                      onKeyDown={(e) => {
                        // Anti-Cheat: Intercept keyboard paste (Cmd+V / Ctrl+V)
                        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
                          e.preventDefault();
                          const reason = 'Proctoring Alert: Keyboard paste (Cmd/Ctrl + V) blocked. Copy-pasting code into the compiler is disabled in competitive practice. Code must be typed directly.';
                          if (selectedContest && activeProblem) {
                            fetch('/api/icpc/proctor', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                studentId: user?.id || 'anon',
                                studentName: profile?.display_name || user?.user_metadata?.display_name || 'Contestant',
                                studentEmail: user?.email,
                                college: (profile as any)?.college || 'Collegiate Builder',
                                contestId: selectedContest.id,
                                contestTitle: selectedContest.title,
                                problemId: activeProblem.id,
                                problemTitle: activeProblem.title,
                                violationType: 'SUSPICIOUS_PASTE',
                                details: reason,
                                severity: 'high',
                              }),
                            }).catch(() => {});
                          }
                          setPasteWarning(reason);
                          return;
                        }

                        // Allow tab key indentation inside code editor
                        if (e.key === 'Tab') {
                          e.preventDefault();
                          const target = e.currentTarget;
                          const start = target.selectionStart;
                          const end = target.selectionEnd;
                          const val = target.value;
                          const newVal = val.substring(0, start) + '    ' + val.substring(end);
                          setUserCode(newVal);
                          if (activeProblem) {
                            const k = `${activeProblem.id}_${selectedLanguage}`;
                            setCodeDrafts((prev) => ({ ...prev, [k]: newVal }));
                          }
                          requestAnimationFrame(() => {
                            target.selectionStart = target.selectionEnd = start + 4;
                          });
                        }
                      }}
                      onPaste={(e) => {
                        // Anti-Cheat: Strictly block external paste into compiler
                        e.preventDefault();
                        const pasted = e.clipboardData?.getData('text') || '';
                        const check = checkSuspiciousPaste(pasted);
                        const reason = check.isSuspicious
                          ? check.reason
                          : `Proctoring Alert: External code paste blocked (${pasted.length || 'clipboard'} characters). Copy-pasting into the competitive compiler is disabled. Code must be typed directly.`;

                        if (selectedContest && activeProblem) {
                          fetch('/api/icpc/proctor', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              studentId: user?.id || 'anon',
                              studentName: profile?.display_name || user?.user_metadata?.display_name || 'Contestant',
                              studentEmail: user?.email,
                              college: (profile as any)?.college || 'Collegiate Builder',
                              contestId: selectedContest.id,
                              contestTitle: selectedContest.title,
                              problemId: activeProblem.id,
                              problemTitle: activeProblem.title,
                              violationType: 'SUSPICIOUS_PASTE',
                              details: reason,
                              severity: 'high',
                            }),
                          }).catch(() => {});
                        }
                        setPasteWarning(reason);
                      }}
                      placeholder={
                        isArenaReadOnly
                          ? 'Submissions closed for this contest session.'
                          : selectedLanguage === 'python'
                          ? `# Write your Python 3 solution here...\n# Read from sys.stdin and print to sys.stdout\nimport sys\n\ndef solve():\n    pass\n\nif __name__ == '__main__':\n    solve()`
                          : selectedLanguage === 'java'
                          ? `// Write your Java solution here...\n// Class must be named Main\nimport java.util.*;\nimport java.io.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}`
                          : `// Write your C++ solution here...\n#include <iostream>\nusing namespace std;\n\nint main() {\n    ios_base::sync_with_stdio(false);\n    cin.tie(NULL);\n    return 0;\n}`
                      }
                      className="w-full flex-1 p-4 font-mono text-xs text-cyan-200 bg-transparent border-none resize-none focus:outline-none selection:bg-cyan-500/30 leading-relaxed"
                      spellCheck={false}
                    />

                    {/* Console Output Drawer */}
                    {consoleOutput.message && (
                      <div className="max-h-48 overflow-y-auto shrink-0 border-t border-charcoal-800 p-3 bg-charcoal-900/95 font-mono text-xs whitespace-pre-line leading-relaxed">
                        <div className="flex items-center justify-between pb-1 mb-1 border-b border-charcoal-800 text-[10px] text-slate-400">
                          <span>Testbench Console Output</span>
                          <button
                            type="button"
                            onClick={() => setConsoleOutput({ status: 'idle', message: '' })}
                            className="text-slate-400 hover:text-white"
                          >
                            Clear
                          </button>
                        </div>
                        <div
                          className={
                            consoleOutput.status === 'running'
                              ? 'text-indigo-300'
                              : consoleOutput.status === 'success'
                              ? 'text-emerald-300'
                              : 'text-rose-300'
                          }
                        >
                          {consoleOutput.message}
                        </div>
                        {consoleOutput.status === 'error' && activeProblem && (
                          <SparkExplainErrorButton
                            code={userCode}
                            language={selectedLanguage}
                            problemTitle={activeProblem.title}
                            problemDescription={activeProblem.description}
                            verdict="Failed Testcase / Error"
                            errorOutput={consoleOutput.message}
                            stdin={activeProblem.sampleInput}
                            expectedOutput={activeProblem.sampleOutput}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right Column Footer (h-14) */}
                  <footer className="h-14 shrink-0 px-4 border-t border-charcoal-800 bg-charcoal-900 flex items-center justify-between select-none">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isArenaReadOnly}
                      onClick={handleRunSample}
                      leftIcon={<Play className={`w-3.5 h-3.5 ${isArenaReadOnly ? 'text-slate-500' : 'text-cyan-400'}`} />}
                      className={`border-charcoal-700 text-xs font-mono ${isArenaReadOnly ? 'text-slate-500 cursor-not-allowed opacity-50' : 'text-slate-200 hover:text-white'}`}
                    >
                      Run Sample Testcase
                    </Button>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={isArenaReadOnly}
                        onClick={handleSubmitSolution}
                        leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        className={`font-bold text-xs shadow-md ${isArenaReadOnly ? 'bg-charcoal-800 text-slate-500 border border-charcoal-700 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}`}
                      >
                        {isArenaReadOnly ? 'Contest Concluded (Read-Only)' : 'Submit Solution'}
                      </Button>
                    </div>
                  </footer>
                </div>
              );
            })()}
              </div>
            </div>
          );

          return isProctorRequired ? (
            <IcpcProctorGuard
              contestId={selectedContest.id}
              contestTitle={selectedContest.title}
              problemId={activeProblem.id}
              problemTitle={activeProblem.title}
              studentId={user?.id || 'anon'}
              studentName={profile?.display_name || user?.user_metadata?.display_name || 'Contestant'}
              studentEmail={user?.email}
              college={(profile as any)?.college || 'Collegiate Builder'}
              isActive={true}
              onCloseArena={handleExitArena}
            >
              {arenaContent}
            </IcpcProctorGuard>
          ) : (
            arenaContent
          );
        })()}
      </div>,
      document.body
    )}

        {/* Host ICPC Contest Modal */}
        <CreateIcpcContestModal
          isOpen={isHostModalOpen}
          onClose={() => setIsHostModalOpen(false)}
          organizerName={profile?.display_name || 'Faculty Mentor'}
          collegeName={profile?.college || 'Collegiate Network'}
          isFacultyMode={true}
          onCreated={(newContest) => {
            setContests((prev) => [newContest, ...prev]);
          }}
        />

        {/* Faculty Restriction Notice Modal */}
        <Modal
          isOpen={isFacultyNoticeOpen}
          onClose={() => setIsFacultyNoticeOpen(false)}
          title="Faculty ICPC Desk Access"
          maxWidth="md"
        >
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center mx-auto text-violet-400 shadow-sm">
              <GraduationCap className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30">
                FACULTY ONLY // VERIFICATION REQUIRED
              </span>
              <h3 className="text-base font-bold text-white">
                Faculty & Professor Authorization Required
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Hosting ICPC contests and creating problem sets is strictly restricted to verified university professors, faculty advisors, and campus contest coordinators.
              </p>
              <div className="p-3 rounded-xl bg-charcoal-950 text-left text-xs font-mono text-slate-400 border border-charcoal-800 space-y-1">
                <p className="text-slate-300 font-bold">How to get Faculty Access:</p>
                <p>1. Switch your role to "Faculty" in your Profile settings.</p>
                <p>2. Or contact your university campus coordinator to receive the verified educator badge.</p>
              </div>
            </div>
            <div className="pt-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() => setIsFacultyNoticeOpen(false)}
                className="w-full bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs"
              >
                Understood
              </Button>
            </div>
          </div>
        </Modal>

        {/* Contest Completion Celebration Modal (All questions answered) */}
        <Modal
          isOpen={contestCompletionModal?.isOpen || false}
          onClose={() => setContestCompletionModal(null)}
          title="Contest Completed"
          maxWidth="md"
        >
          <div className="p-6 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400 shadow-md">
              <Award className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-mono font-bold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                100% CONTEST COMPLETE
              </span>
              <h3 className="text-xl font-bold text-white">
                Magnificent! All Problems Solved!
              </h3>
              <p className="text-xs text-slate-300 max-w-sm mx-auto leading-relaxed">
                You successfully solved all {contestCompletionModal?.totalSolved} questions in &quot;{contestCompletionModal?.contestTitle}&quot; with full testcase passes!
              </p>
            </div>

            {/* Solved Problems checklist */}
            {selectedContest && (
              <div className="p-3.5 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-2 text-left">
                <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wider font-bold">
                  Solved Problem Set:
                </p>
                <div className="space-y-1.5">
                  {selectedContest.problems.map((p, idx) => (
                    <div key={p.id} className="flex items-center justify-between text-xs font-mono py-1 px-2.5 rounded-lg bg-charcoal-900/80 border border-charcoal-800">
                      <span className="text-slate-200 flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate max-w-[240px]">Problem {String.fromCharCode(65 + idx)}: {p.title.split(': ')[1] || p.title}</span>
                      </span>
                      <span className="text-cyan-400 font-bold shrink-0">+{p.points} pts</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setContestCompletionModal(null)}
                className="w-full text-xs font-mono border-charcoal-700 text-slate-300 hover:text-white"
              >
                Review My Solutions
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setContestCompletionModal(null);
                  if (user?.id) {
                    try {
                      const payload = JSON.stringify({ action: 'exit_session', studentId: user.id });
                      if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
                        navigator.sendBeacon('/api/icpc/proctor', new Blob([payload], { type: 'application/json' }));
                      }
                    } catch {}
                  }
                  setActiveProblem(null);
                  setSelectedContest(null);
                  try {
                    if (typeof document !== 'undefined' && document.fullscreenElement) {
                      document.exitFullscreen().catch(() => {});
                    }
                  } catch (e) {}
                }}
                className="w-full text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                Exit Arena
              </Button>
            </div>
          </div>
        </Modal>

        {/* Suspicious External Paste Warning Modal (Restores & Guarantees Full-Screen on OK) */}
        {pasteWarning && (
          <div className="fixed inset-0 z-[600] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none animate-in fade-in duration-150">
            <div className="max-w-md w-full bg-charcoal-900 border-2 border-amber-500 rounded-3xl p-6 space-y-4 shadow-2xl shadow-amber-500/25 text-center animate-in zoom-in-95 duration-150">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center mx-auto text-amber-400">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 text-left">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Proctoring Alert: External Code Paste Blocked</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed font-mono bg-charcoal-950 p-3 rounded-xl border border-charcoal-800 whitespace-pre-line">
                  {pasteWarning}
                </p>
                <p className="text-[11px] text-slate-400 pt-1 leading-snug">
                  This incident has been logged for proctor review. Tapping OK will automatically return you to full-screen mode to resume your contest.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-extrabold text-xs py-3 rounded-xl shadow-lg shadow-amber-500/30 cursor-pointer"
                onClick={async () => {
                  setPasteWarning(null);
                  try {
                    if (typeof document !== 'undefined' && !document.fullscreenElement) {
                      const el = document.documentElement;
                      if (el.requestFullscreen) {
                        await el.requestFullscreen();
                      } else if ((el as any).webkitRequestFullscreen) {
                        await (el as any).webkitRequestFullscreen();
                      }
                    }
                  } catch (err) {
                    console.warn('Failed to restore fullscreen after paste warning:', err);
                  }
                }}
              >
                OK (Return to Full-Screen Arena)
              </Button>
            </div>
          </div>
        )}

        {/* Student Account Required Modal */}
        <Modal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
          title="Account Required"
          maxWidth="md"
        >
          <div className="space-y-5 text-center p-2">
            <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto shadow-lg">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-black text-white">Log In to Enter Arena</h3>
              <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
                You must be logged in with your student account to enter live ICPC contests, run proctored submissions, and rank on the collegiate leaderboard.
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Link href="/login" className="w-full">
                <Button
                  variant="primary"
                  className="w-full justify-center bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold py-2.5 rounded-xl shadow-lg shadow-cyan-600/20"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Log In / Create Account
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={() => setShowAuthModal(false)}
                className="w-full justify-center border-charcoal-700 text-slate-400 hover:text-white"
              >
                Cancel
              </Button>
            </div>
          </div>
        </Modal>

        {/* Passcode Unlock Modal for Private Faculty Assessments */}
        <Modal
          isOpen={Boolean(passcodeModalContest)}
          onClose={() => {
            setPasscodeModalContest(null);
            setPendingProblem(null);
            setEnteredPasscode('');
            setPasscodeError('');
          }}
          title="Classroom Lab Passcode Required"
          maxWidth="md"
        >
          {passcodeModalContest && (
            <form onSubmit={handleUnlockPasscode} className="p-3 space-y-5">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-purple-500/15 border border-purple-500/30 text-purple-400 flex items-center justify-center mx-auto shadow-md">
                  <Lock className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-black text-white">{passcodeModalContest.title}</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Authored by <span className="text-white font-semibold">{passcodeModalContest.organizer}</span> ({passcodeModalContest.college}).
                  This private assessment is protected by live Anti-Cheat Proctoring.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-charcoal-950 border border-charcoal-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Anti-Cheat Mode:</span>
                  <span className="font-mono text-emerald-400 font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Active Telemetry Watchdog</span>
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Demo Classroom Code:</span>
                  <button
                    type="button"
                    onClick={() => setEnteredPasscode(passcodeModalContest.passcode || 'LAB2026')}
                    className="font-mono text-cyan-300 font-bold hover:underline cursor-pointer"
                  >
                    Click to insert &quot;{passcodeModalContest.passcode || 'LAB2026'}&quot;
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono font-bold text-slate-300 block">
                  ENTER ROOM PASSCODE
                </label>
                <input
                  type="text"
                  value={enteredPasscode}
                  onChange={(e) => {
                    setEnteredPasscode(e.target.value.toUpperCase());
                    setPasscodeError('');
                  }}
                  placeholder="e.g. LAB2026"
                  className="w-full px-4 py-3 rounded-xl bg-charcoal-950 border border-charcoal-750 text-white font-mono text-center tracking-widest text-lg focus:outline-none focus:border-cyan-400"
                  autoFocus
                />
                {passcodeError && (
                  <p className="text-xs text-rose-400 font-mono flex items-center gap-1 pt-1 justify-center">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{passcodeError}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPasscodeModalContest(null);
                    setPendingProblem(null);
                    setEnteredPasscode('');
                    setPasscodeError('');
                  }}
                  className="border-charcoal-700 text-slate-300 hover:text-white text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs"
                >
                  Unlock &amp; Start Lab
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* Upcoming Contest Locked Schedule Dialog */}
        <Modal
          isOpen={Boolean(upcomingLockedContest)}
          onClose={() => setUpcomingLockedContest(null)}
          title="Contest Has Not Started Yet"
          maxWidth="md"
        >
          {upcomingLockedContest && (
            <div className="p-4 space-y-5 text-center">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto shadow-md">
                <Clock className="w-7 h-7 animate-pulse" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-black text-white">{upcomingLockedContest.title}</h3>
                <p className="text-xs text-slate-400">
                  {upcomingLockedContest.subtitle}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-charcoal-950 border border-charcoal-800 text-left space-y-2.5 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Scheduled Start:</span>
                  <span className="text-indigo-300 font-bold">
                    {formatContestSchedule(upcomingLockedContest.startTime)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Scheduled End:</span>
                  <span className="text-slate-300">
                    {formatContestSchedule(upcomingLockedContest.endTime)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Duration:</span>
                  <span className="text-cyan-300 font-bold">
                    {upcomingLockedContest.durationMinutes} minutes
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-charcoal-800">
                  <span className="text-slate-400">Status:</span>
                  <span className="text-indigo-400 font-bold flex items-center gap-1">
                    <span>⏳</span>
                    <span>{getTimeUntilContest(upcomingLockedContest.startTime) || 'Upcoming'}</span>
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed font-mono">
                🔒 Problems and code execution testbenches will unlock automatically when this contest starts. Please return when the scheduled time arrives!
              </p>

              <Button
                type="button"
                variant="primary"
                onClick={() => setUpcomingLockedContest(null)}
                className="w-full font-bold text-xs py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                Understood, I&apos;ll Return When Live
              </Button>
            </div>
          )}
        </Modal>

        {/* Question & Assessment Details Preview Modal (Dual-Lens Entry Gate) */}
        <Modal
          isOpen={Boolean(questionPreview)}
          onClose={() => setQuestionPreview(null)}
          title="Collegiate Assessment Brief"
          maxWidth="2xl"
        >
          {questionPreview && (
            <div className="p-2 sm:p-4 space-y-5 text-left">
              {/* Contest Context Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-charcoal-950 border border-charcoal-800">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-[10px] font-mono text-cyan-400 font-bold uppercase tracking-wider block">
                    {questionPreview.contest.title}
                  </span>
                  <span className="text-xs text-slate-300 font-mono">
                    Organized by {questionPreview.contest.organizer} • {questionPreview.contest.college}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 font-bold">
                    ⏱ {questionPreview.contest.durationMinutes} Mins
                  </span>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/30 font-bold">
                    {(questionPreview.contest.scoringType || 'icpc').toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Problem Switcher Tabs (if contest has multiple problems) */}
              {questionPreview.contest.problems.length > 1 && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
                    Problem Set ({questionPreview.contest.problems.length} Problems):
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {questionPreview.contest.problems.map((prob, idx) => {
                      const isSelected = prob.id === questionPreview.problem.id;
                      const isProbSolved = progress.solvedProblemIds.includes(prob.id);
                      return (
                        <button
                          key={prob.id}
                          type="button"
                          onClick={() => setQuestionPreview({ contest: questionPreview.contest, problem: prob })}
                          className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-2 cursor-pointer ${
                            isSelected
                              ? 'bg-cyan-600 text-white shadow-md shadow-cyan-500/20 border border-cyan-400'
                              : isProbSolved
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                              : 'bg-charcoal-800 text-slate-300 border border-charcoal-700 hover:text-white hover:bg-charcoal-750'
                          }`}
                        >
                          <span>{String.fromCharCode(65 + idx)}. {prob.title}</span>
                          {isProbSolved ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <span className="text-[10px] opacity-75">+{prob.points}pts</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Problem Header & Badges */}
              <div className="p-4 rounded-2xl bg-charcoal-900 border border-charcoal-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-black text-white tracking-tight">
                    {questionPreview.problem.title}
                  </h3>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                        questionPreview.problem.difficulty === 'Easy'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                          : questionPreview.problem.difficulty === 'Hard'
                          ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                          : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      }`}
                    >
                      {questionPreview.problem.difficulty}
                    </span>
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
                      +{questionPreview.problem.points} ICPC Points
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-400 pt-1 border-t border-charcoal-800/80">
                  <span>⏱ CPU Limit: <strong className="text-white">{questionPreview.problem.timeLimit || '2.0s'}</strong></span>
                  <span>💾 Memory Limit: <strong className="text-white">{questionPreview.problem.memoryLimit || '256MB'}</strong></span>
                  <span>💻 Allowed: <strong className="text-cyan-300 font-bold uppercase">{((questionPreview.problem.allowedLanguages && questionPreview.problem.allowedLanguages.length > 0) ? questionPreview.problem.allowedLanguages : ['cpp', 'python', 'java']).join(', ')}</strong></span>
                  {questionPreview.problem.tags && questionPreview.problem.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {questionPreview.problem.tags.map((tag) => (
                        <span key={tag} className="text-[10px] px-2 py-0.5 rounded-md bg-charcoal-950 text-slate-300 border border-charcoal-800">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Problem Statement */}
                <div className="pt-2 text-xs text-slate-200 leading-relaxed whitespace-pre-line max-h-60 overflow-y-auto pr-1">
                  {questionPreview.problem.description}
                </div>

                {/* Input / Output Format */}
                {(questionPreview.problem.inputFormat || questionPreview.problem.outputFormat) && (
                  <div className="space-y-2 pt-2 border-t border-charcoal-800/60 text-xs">
                    {questionPreview.problem.inputFormat && (
                      <div>
                        <strong className="text-slate-400 font-mono text-[11px] block">Input Format:</strong>
                        <p className="text-slate-300 font-mono text-[11px] whitespace-pre-line">{questionPreview.problem.inputFormat}</p>
                      </div>
                    )}
                    {questionPreview.problem.outputFormat && (
                      <div>
                        <strong className="text-slate-400 font-mono text-[11px] block">Output Format:</strong>
                        <p className="text-slate-300 font-mono text-[11px] whitespace-pre-line">{questionPreview.problem.outputFormat}</p>
                      </div>
                    )}
                    {questionPreview.problem.constraints && (
                      <div>
                        <strong className="text-slate-400 font-mono text-[11px] block">Constraints:</strong>
                        <p className="text-slate-300 font-mono text-[11px] whitespace-pre-line">{questionPreview.problem.constraints}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Sample I/O */}
                {(questionPreview.problem.sampleInput || questionPreview.problem.sampleOutput) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    {questionPreview.problem.sampleInput && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono font-bold uppercase text-slate-400">Sample Input:</span>
                        <pre className="p-2.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-[11px] font-mono text-cyan-300 overflow-x-auto">
                          {questionPreview.problem.sampleInput}
                        </pre>
                      </div>
                    )}
                    {questionPreview.problem.sampleOutput && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono font-bold uppercase text-slate-400">Sample Output:</span>
                        <pre className="p-2.5 rounded-xl bg-charcoal-950 border border-charcoal-800 text-[11px] font-mono text-emerald-300 overflow-x-auto">
                          {questionPreview.problem.sampleOutput}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Dual-Lens Proctoring Gate Notice */}
              <div className="p-3.5 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-300 shrink-0 mt-0.5">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-white flex items-center gap-2">
                    <span>Dual-Lens Proctoring Gate</span>
                    <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">
                      Anti-Cheat Active
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Tapping <strong className="text-cyan-300">&quot;Enter Arena&quot;</strong> will engage full-screen examination mode and prompt you to grant <strong>Webcam</strong> access and <strong>Entire Screen Share</strong> before you can write code.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQuestionPreview(null)}
                  className="border-charcoal-700 text-slate-300 hover:text-white text-xs px-4"
                >
                  Close
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const { contest, problem } = questionPreview;
                    setQuestionPreview(null);
                    handleOpenProblem(contest, problem);
                  }}
                  className="bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white font-extrabold text-xs px-5 shadow-lg shadow-cyan-500/20 flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Enter Arena</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </main>
    </div>
  );
}
