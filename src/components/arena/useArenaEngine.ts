'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { supabase } from '@/lib/supabase/client';
import { DuelQuestion, DEFAULT_ARENA_QUESTIONS } from '@/types/arenaDuel';
import { selectBestQuestion } from '@/lib/arena/questionSelector';
import { verifyTestOutput } from '@/lib/arena/testCaseVerifier';
import { evaluateWebCoordinateGraph, WebGraphEvaluation } from '@/lib/arena/webCoordinateGraph';
import {
  playArcadeCoinSound,
  playBattleSlamSound,
  playCheatWarningSiren,
  playCompileErrorSound,
  playCompileSuccessSound,
  playCyberSwordClashSound,
  playTacticalSelectSound,
  playVictorySound,
} from '@/lib/arena/soundEffects';
import { trackEvent } from '@/lib/analytics/tracker';
import {
  AlgoLanguage,
  ArenaStage,
  ArenaStatsSummary,
  BotProfile,
  CheatAlertInfo,
  CombatModeId,
  EditorTab,
  GameProtocolId,
  MatchFormat,
  OpponentSolutionBuffer,
  PROVING_GROUNDS_AVATARS,
  RANDOM_CALLSIGNS,
  StackLanguage,
  TestCaseVerdict,
  computeExpectedQuestionTests,
  enrichQuestion,
  generateGuestCallsign,
  getSmartDurationSeconds,
  getTierFromElo,
  getVisibleWebTabs,
  isWebArenaQuestion,
  mapModeToConfig,
  sanitizeCallsign,
} from './arenaTypes';
import { getStoredSeenQuestionIds, persistSeenQuestionId, pickRivalProfile } from './arenaHelpers';
import { useArenaSocket } from './useArenaSocket';

export interface ArenaEngineProps {
  onClose: () => void;
  initialRoomCode?: string;
  initialQuestion?: DuelQuestion;
  currentUser?: { displayName?: string; username?: string; avatarUrl?: string };
}

export interface ArenaMatchHistoryEntry {
  id: string;
  date: string;
  outcome: 'win' | 'loss' | 'draw' | 'left';
  delta: number;
  newElo: number;
  opponent: string;
  arena?: string;
  questionTitle?: string;
}

function getDuelHistoryStorageKey(uid?: string | null): string {
  return `kollabrix_arena_duels_v1_${uid || 'guest'}`;
}

function readLocalDuelHistory(uid?: string | null): ArenaMatchHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getDuelHistoryStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalDuelHistory(uid: string | null | undefined, items: ArenaMatchHistoryEntry[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getDuelHistoryStorageKey(uid), JSON.stringify(items.slice(0, 25)));
  } catch {}
}

function mergeDuelHistories(
  localItems: ArenaMatchHistoryEntry[],
  serverItems?: Array<{
    date: string;
    outcome: 'win' | 'loss' | 'draw';
    delta: number;
    newElo: number;
    opponent: string;
    arena?: string;
  }>
): ArenaMatchHistoryEntry[] {
  const combined: ArenaMatchHistoryEntry[] = [...localItems];
  if (Array.isArray(serverItems)) {
    for (const s of serverItems) {
      const sTime = new Date(s.date).getTime();
      const dupIdx = combined.findIndex(
        (c) =>
          c.opponent === s.opponent &&
          Math.abs(new Date(c.date).getTime() - sTime) < 12000
      );
      if (dupIdx >= 0) {
        combined[dupIdx] = {
          ...combined[dupIdx],
          delta: s.delta,
          newElo: s.newElo,
          arena: combined[dupIdx].arena || s.arena,
        };
      } else {
        combined.push({
          id: `srv-${s.date}-${s.opponent}`,
          date: s.date,
          outcome: s.outcome,
          delta: s.delta,
          newElo: s.newElo,
          opponent: s.opponent,
          arena: s.arena,
        });
      }
    }
  }
  return combined
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 25);
}

/**
 * Core state & side-effect orchestrator for the 4-stage Kollabrix KΛ ARENA.
 */
export function useArenaEngine({ onClose, initialRoomCode, initialQuestion, currentUser }: ArenaEngineProps) {
  const { user, profile, openAuthModal } = useAuth();
  const isGuest = !user?.id;
  const [stage, setStage] = useState<ArenaStage>('lobby');
  const stageRef = useRef<ArenaStage>('lobby');
  stageRef.current = stage;

  // Player identity: guests receive an ephemeral random alphanumeric ID (resets on tab change/new tab);
  // logged-in users hydrate & lock their unique claimed Arena callsign on the server.
  const [myPlayerId] = useState(() => `p-${Math.random().toString(36).slice(2, 9)}`);
  const [playerName, setPlayerName] = useState<string>(() =>
    user?.id
      ? sanitizeCallsign(
          currentUser?.displayName || profile?.display_name || currentUser?.username || profile?.username || user.email?.split('@')[0] || 'Builder'
        )
      : generateGuestCallsign()
  );
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('available');
  const [usernameMessage, setUsernameMessage] = useState<string>(
    user?.id ? 'Verified callsign ready' : 'Ephemeral guest preview ID'
  );
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>('walker');
  const [binaryUid, setBinaryUid] = useState<string>('');
  const [customAvatarUrl, setCustomAvatarUrl] = useState<string>('');
  const [hasCompletedIdentitySetup, setHasCompletedIdentitySetup] = useState<boolean>(true);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const playerCollege = user?.id ? ((profile as any)?.college || (profile as any)?.university || 'DTU') : 'GUEST';

  // Sync identity: reset cleanly for guests; hydrate server + user-scoped identity for logged-in accounts
  useEffect(() => {
    if (!user?.id) {
      let cachedGuestName = '';
      try {
        cachedGuestName = localStorage.getItem('kollabrix_arena_guest_callsign') || '';
      } catch {}
      setPlayerName(cachedGuestName ? sanitizeCallsign(cachedGuestName) : generateGuestCallsign());
      setSelectedAvatarId('walker');
      setBinaryUid('');
      setCustomAvatarUrl('');
      setHasCompletedIdentitySetup(true);
      setStats({ elo: 1200, wins: 0, losses: 0, winStreak: 0, tier: 'SILVER I' });
      setEloBefore(1200);
      return;
    }

    let cancelled = false;
    const storageKey = `kollabrix_arena_identity_${user.id}`;
    const fallbackCallsign = sanitizeCallsign(
      profile?.username || profile?.display_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Builder'
    );

    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.callsign) setPlayerName(sanitizeCallsign(parsed.callsign));
        if (parsed?.avatarId) setSelectedAvatarId(parsed.avatarId);
        if (typeof parsed?.customAvatarUrl === 'string') {
          setCustomAvatarUrl(parsed.customAvatarUrl);
        }
        setHasCompletedIdentitySetup(true);
      } else {
        setPlayerName(fallbackCallsign);
      }
    } catch {
      setPlayerName(fallbackCallsign);
    }

    fetch(`/api/arena/identity?userId=${encodeURIComponent(user.id)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        const bin = d?.binaryUid || d?.identity?.binaryUid || '';
        if (bin) setBinaryUid(bin);
        if (d?.identity?.callsign) {
          const clean = sanitizeCallsign(d.identity.callsign);
          const avId = d.identity.avatarId || 'walker';
          const customUrl = typeof d.identity.customAvatarUrl === 'string' ? d.identity.customAvatarUrl : '';
          setPlayerName(clean);
          setSelectedAvatarId(avId);
          setCustomAvatarUrl(customUrl);
          setHasCompletedIdentitySetup(true);
          try {
            localStorage.setItem(
              storageKey,
              JSON.stringify({ callsign: clean, avatarId: avId, customAvatarUrl: customUrl })
            );
          } catch {}
        } else {
          let hasCached = false;
          try {
            hasCached = Boolean(localStorage.getItem(storageKey));
          } catch {}
          if (!hasCached) {
            setHasCompletedIdentitySetup(false);
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user?.id, profile?.username, profile?.display_name, user?.email, user?.user_metadata?.full_name]);

  const saveGamerIdentity = useCallback(
    async (callsign: string, avatarId: string, customUrl?: string): Promise<{ ok: boolean; error?: string }> => {
      const normalizedCustomUrl = typeof customUrl === 'string' ? customUrl.trim() : '';
      if (!user?.id) {
        const cleanGuest = callsign.trim().length >= 3 ? sanitizeCallsign(callsign) : generateGuestCallsign();
        setPlayerName(cleanGuest);
        try {
          localStorage.setItem('kollabrix_arena_guest_callsign', cleanGuest);
        } catch {}
        setSelectedAvatarId(avatarId);
        setCustomAvatarUrl(normalizedCustomUrl);
        setHasCompletedIdentitySetup(true);
        return { ok: true };
      }

      const clean = sanitizeCallsign(callsign);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'x-user-id': user.id,
        };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const res = await fetch('/api/arena/identity', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            userId: user.id,
            callsign: clean,
            avatarId,
            customAvatarUrl: normalizedCustomUrl,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) {
          const msg = data?.error || 'This Arena name could not be claimed.';
          if (res.status === 409 || data?.code === 'CALLSIGN_TAKEN') {
            setUsernameStatus('taken');
            setUsernameMessage(msg);
          }
          return { ok: false, error: msg };
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Unable to verify & save Arena identity.' };
      }

      setPlayerName(clean);
      setSelectedAvatarId(avatarId);
      setCustomAvatarUrl(normalizedCustomUrl);
      setHasCompletedIdentitySetup(true);
      setUsernameStatus('available');
      setUsernameMessage('Exclusive callsign locked to your account');
      try {
        localStorage.setItem(
          `kollabrix_arena_identity_${user.id}`,
          JSON.stringify({ callsign: clean, avatarId, customAvatarUrl: normalizedCustomUrl })
        );
      } catch {}
      return { ok: true };
    },
    [user?.id]
  );

  const selectAvatarModel = useCallback(
    async (avatarId: string) => {
      setSelectedAvatarId(avatarId);
      setCustomAvatarUrl('');
      if (!user?.id) {
        try {
          localStorage.setItem('kollabrix_arena_guest_avatar', avatarId);
        } catch {}
        return;
      }
      const clean = sanitizeCallsign(playerName);
      try {
        localStorage.setItem(
          `kollabrix_arena_identity_${user.id}`,
          JSON.stringify({ callsign: clean, avatarId, customAvatarUrl: '' })
        );
      } catch {}
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'x-user-id': user.id,
        };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        await fetch('/api/arena/identity', {
          method: 'POST',
          headers,
          body: JSON.stringify({ userId: user.id, callsign: clean, avatarId, customAvatarUrl: '' }),
        });
        window.dispatchEvent(new CustomEvent('kollabrix:arena-elo-updated'));
      } catch {}
    },
    [user?.id, playerName]
  );

  const rollGuestPreviewId = useCallback(() => {
    if (!user?.id) {
      setPlayerName(generateGuestCallsign());
    }
  }, [user?.id]);

  const activeAvatarUrl =
    customAvatarUrl ||
    PROVING_GROUNDS_AVATARS.find((a) => a.id === selectedAvatarId)?.image ||
    PROVING_GROUNDS_AVATARS[0].image;

  // Player rating & stats
  const [stats, setStats] = useState<ArenaStatsSummary>({ elo: 1200, wins: 0, losses: 0, winStreak: 0, tier: 'SILVER I' });
  const [eloBefore, setEloBefore] = useState<number>(1200);
  const [matchHistory, setMatchHistory] = useState<ArenaMatchHistoryEntry[]>([]);
  const wasForfeitedRef = useRef<boolean>(false);

  // Lobby combat config
  const [combatMode, setCombatMode] = useState<CombatModeId>('blitz');
  const [gameProtocol, setGameProtocol] = useState<GameProtocolId>('breach');
  const [algoLanguage, setAlgoLanguage] = useState<StackLanguage>('python');
  const [empUsed, setEmpUsed] = useState<boolean>(false);
  const [stealthUsed, setStealthUsed] = useState<boolean>(false);
  const [empActiveUntil, setEmpActiveUntil] = useState<number>(0);
  const [stealthActiveUntil, setStealthActiveUntil] = useState<number>(0);
  const [webTags, setWebTags] = useState<string[]>(['html', 'css', 'javascript']);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [matchFormat, setMatchFormat] = useState<MatchFormat>('single');
  const [teamSize, setTeamSize] = useState<'1v1' | '2v2'>('1v1');
  const [timeLimit, setTimeLimit] = useState<number>(300);

  const selectCombatMode = (nextMode: CombatModeId) => {
    setEmpUsed(false);
    setStealthUsed(false);
    setEmpActiveUntil(0);
    setStealthActiveUntil(0);
    setLobbyNotice('');
    setCombatMode(nextMode);
    let nextStack = algoLanguage;
    if (nextMode === 'blitz' && nextStack === 'web') {
      nextStack = 'python';
      setAlgoLanguage('python');
    }
    const smartSecs = getSmartDurationSeconds(nextMode, difficulty, nextStack);
    setTimeLimit(smartSecs);
    setTimeLeft(smartSecs);
  };

  const selectDifficulty = (nextDiff: 'easy' | 'medium' | 'hard') => {
    setLobbyNotice('');
    setDifficulty(nextDiff);
    const smartSecs = getSmartDurationSeconds(combatMode, nextDiff, algoLanguage);
    setTimeLimit(smartSecs);
    setTimeLeft(smartSecs);
  };

  const selectStackLanguage = (nextStack: StackLanguage) => {
    setLobbyNotice('');
    setAlgoLanguage(nextStack);
    if (combatMode === 'custom') {
      const smartSecs = getSmartDurationSeconds(combatMode, difficulty, nextStack);
      setTimeLimit(smartSecs);
      setTimeLeft(smartSecs);
    }
  };

  // Room & Matchmaking
  const [roomCode, setRoomCode] = useState<string>('');
  const [roomData, setRoomData] = useState<any>(null);
  const [isHost, setIsHost] = useState<boolean>(true);
  const [isGhostDuel, setIsGhostDuel] = useState<boolean>(true);
  const [isRankedMatch, setIsRankedMatch] = useState<boolean>(true);
  const isRankedMatchRef = useRef<boolean>(true);
  isRankedMatchRef.current = isRankedMatch;
  const [rivalProfile, setRivalProfile] = useState<BotProfile>(() => pickRivalProfile(1200));
  const [faceOffStatus, setFaceOffStatus] = useState<'scanning' | 'locked' | 'countdown'>('scanning');
  const [inlineSearching, setInlineSearching] = useState<boolean>(false);
  const [countdownNum, setCountdownNum] = useState<number | 'COMPILE!'>(3);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isJoiningRoom, setIsJoiningRoom] = useState<boolean>(false);

  // Round & BO3 state
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [roundWins, setRoundWins] = useState<{ you: number; rival: number }>({ you: 0, rival: 0 });

  // Active Battle HUD + Code Buffers
  const questionPoolRef = useRef<DuelQuestion[]>([]);
  const previewInteractUntilRef = useRef<number>(0);
  const queueTicketIdRef = useRef<string | null>(null);
  const markPreviewInteraction = useCallback(() => {
    previewInteractUntilRef.current = Date.now() + 2000;
  }, []);
  const [availableQuestionsCount, setAvailableQuestionsCount] = useState<number | null>(null);
  const [lobbyNotice, setLobbyNotice] = useState<string>('');
  const [activeQuestion, setActiveQuestion] = useState<DuelQuestion>(enrichQuestion(initialQuestion));
  const [activeTab, setActiveTab] = useState<EditorTab>('python');
  const [htmlCode, setHtmlCode] = useState<string>('');
  const [cssCode, setCssCode] = useState<string>('');
  const [jsCode, setJsCode] = useState<string>('');
  const [pythonCode, setPythonCode] = useState<string>('# Your Python solution\n');
  const [javaCode, setJavaCode] = useState<string>('// Your Java solution\n');
  const [cppCode, setCppCode] = useState<string>('// Your C++ solution\n');

  const [timeLeft, setTimeLeft] = useState<number>(180);
  const [totalTests, setTotalTests] = useState<number>(5);
  const [userTestsPassed, setUserTestsPassed] = useState<number>(0);
  const [rivalTestsPassed, setRivalTestsPassed] = useState<number>(0);
  const [myWpm, setMyWpm] = useState<number>(0);
  const [peakWpm, setPeakWpm] = useState<number>(0);
  const [rivalWpm, setRivalWpm] = useState<number>(0);
  const [rivalLine, setRivalLine] = useState<number>(1);
  const [rivalActivityText, setRivalActivityText] = useState<string>('THINKING');
  const [rivalToast, setRivalToast] = useState<string>('');

  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [totalRuns, setTotalRuns] = useState<number>(0);
  const [testVerdicts, setTestVerdicts] = useState<Record<number, TestCaseVerdict>>({});
  const [webEvaluation, setWebEvaluation] = useState<WebGraphEvaluation | null>(null);
  const [statusNotice, setStatusNotice] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const [winnerSide, setWinnerSide] = useState<'you' | 'rival' | 'draw' | null>(null);
  const [combatAttackEvent, setCombatAttackEvent] = useState<any>(null);
  const [rivalSolution, setRivalSolution] = useState<OpponentSolutionBuffer>({});

  // Fullscreen & Anti-cheat
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [myCheatStrikes, setMyCheatStrikes] = useState<number>(0);
  const [showCheatModal, setShowCheatModal] = useState<boolean>(false);
  const [rivalCheatAlert, setRivalCheatAlert] = useState<CheatAlertInfo | null>(null);

  const keystrokesRef = useRef<number[]>([]);
  const lastKeyTimeRef = useRef<number>(0);
  const hasRecordedEloRef = useRef<boolean>(false);
  const matchEndedRef = useRef<boolean>(false);
  const userTestsPassedRef = useRef<number>(0);
  const rivalTestsPassedRef = useRef<number>(0);
  userTestsPassedRef.current = userTestsPassed;
  rivalTestsPassedRef.current = rivalTestsPassed;

  const finalizeMatchResult = useCallback(
    (side: 'you' | 'rival' | 'draw') => {
      if (matchEndedRef.current) return;
      matchEndedRef.current = true;
      if (audioEnabled) {
        if (side === 'you') playVictorySound();
        else if (side === 'rival') playCompileErrorSound();
      }
      setWinnerSide(side);
      setStage('results');
    },
    [audioEnabled]
  );

  // Guest isolation: if an unauthenticated user switches tabs while in lobby/results, reset ELO, skin & roll fresh alphanumeric ID
  useEffect(() => {
    if (!isGuest) return;
    const onVisibilityReset = () => {
      if (document.visibilityState === 'hidden' && (stageRef.current === 'lobby' || stageRef.current === 'results')) {
        setStats({ elo: 1200, wins: 0, losses: 0, winStreak: 0, tier: 'SILVER I' });
        setEloBefore(1200);
        setSelectedAvatarId('walker');
        setCustomAvatarUrl('');
        setWinnerSide(null);
        setStage('lobby');
        setPlayerName(generateGuestCallsign());
      }
    };
    document.addEventListener('visibilitychange', onVisibilityReset);
    return () => document.removeEventListener('visibilitychange', onVisibilityReset);
  }, [isGuest]);

  // Fetch player rating (logged-in accounts only), match history, and server question bank on mount
  const ratingUserId = user?.id || '';
  useEffect(() => {
    const localHistory = readLocalDuelHistory(ratingUserId);
    setMatchHistory(localHistory);

    if (ratingUserId) {
      fetch(`/api/arena/rating?userId=${encodeURIComponent(ratingUserId)}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.stats) {
            const elo = d.stats.elo || 1200;
            setStats({
              elo,
              wins: d.stats.wins || 0,
              losses: d.stats.losses || 0,
              winStreak: d.stats.winStreak || 0,
              tier: getTierFromElo(elo),
            });
            if (stageRef.current === 'lobby') setEloBefore(elo);
            const merged = mergeDuelHistories(readLocalDuelHistory(ratingUserId), d.stats.history);
            setMatchHistory(merged);
            writeLocalDuelHistory(ratingUserId, merged);
          }
        })
        .catch(() => {});
    }

    fetch('/api/arena/questions?summary=true', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.total === 'number') {
          setAvailableQuestionsCount(d.total);
        }
      })
      .catch(() => {});
  }, [ratingUserId]);

  // Debounced callsign uniqueness check (logged-in accounts only)
  useEffect(() => {
    if (isGuest) {
      setUsernameStatus('available');
      setUsernameMessage('Temporary guest preview ID');
      return;
    }
    const clean = playerName.trim();
    if (clean.length < 3) {
      setUsernameStatus('idle');
      setUsernameMessage('Minimum 3 characters required');
      return;
    }
    setUsernameStatus('checking');
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/profile/check-username?username=${encodeURIComponent(clean)}&userId=${encodeURIComponent(user?.id || '')}`);
        const d = await res.json();
        setUsernameStatus(d.available === false ? 'taken' : 'available');
        setUsernameMessage(d.available === false ? d.message || 'Callsign taken' : 'Verified callsign ready');
      } catch {
        setUsernameStatus('available');
        setUsernameMessage('Verified callsign ready');
      }
    }, 300);
    return () => clearTimeout(t);
  }, [playerName, user?.id, isGuest]);

  // Populate editor buffers for a chosen DuelQuestion
  const loadQuestionIntoWorkspace = useCallback(
    (q: DuelQuestion, durationSecs: number, lang: StackLanguage, mode: CombatModeId) => {
      const enriched = enrichQuestion({ ...q, timeLimitSeconds: durationSecs });
      const webMode = isWebArenaQuestion(enriched, mode);
      setActiveQuestion(enriched);
      setHtmlCode(enriched.starterHtml || (webMode ? enriched.codeWithBug || '' : ''));
      setCssCode(enriched.starterCss || '');
      setJsCode(enriched.starterJs || '');
      setPythonCode(enriched.starterPython || (!webMode && enriched.codeWithBug ? enriched.codeWithBug : '# Write your Python solution\n'));
      setJavaCode(enriched.starterJava || (!webMode && enriched.codeWithBug ? enriched.codeWithBug : '// Write your Java solution\n'));
      setCppCode(enriched.starterCpp || (!webMode && enriched.codeWithBug ? enriched.codeWithBug : '// Write your C++ solution\n'));
      setTotalTests(computeExpectedQuestionTests(enriched));
      setUserTestsPassed(0);
      setRivalTestsPassed(0);
      setTotalRuns(0);
      setTestVerdicts({});
      setWebEvaluation(null);
      setStatusNotice(null);
      setRivalSolution({});
      setTimeLimit(durationSecs);
      setTimeLeft(durationSecs);
      setWinnerSide(null);
      matchEndedRef.current = false;
      setMyCheatStrikes(0);
      setShowCheatModal(false);

      if (webMode) {
        const visibleTabs = getVisibleWebTabs(enriched);
        const hasCss = visibleTabs.includes('css');
        const hasJs = visibleTabs.includes('js');
        if (!hasCss) setCssCode('');
        if (!hasJs) setJsCode('');

        const htmlSame = Boolean(enriched.starterHtml && enriched.targetComponentHtml && enriched.starterHtml.replace(/\s+/g, '') === enriched.targetComponentHtml.replace(/\s+/g, ''));
        const cssSame = !hasCss || !enriched.targetComponentCss || Boolean(enriched.starterCss && enriched.starterCss.replace(/\s+/g, '') === enriched.targetComponentCss.replace(/\s+/g, ''));
        if (htmlSame && !cssSame && hasCss) setActiveTab('css');
        else if (htmlSame && cssSame && hasJs) setActiveTab('js');
        else setActiveTab('html');
      } else {
        const qTags = (enriched.tags || []).map((t) => t.toLowerCase().trim());
        const inferredLang: AlgoLanguage =
          lang !== 'web'
            ? lang
            : qTags.includes('cpp') || qTags.includes('c++') || Boolean(enriched.starterCpp)
              ? 'cpp'
              : qTags.includes('java') || Boolean(enriched.starterJava)
                ? 'java'
                : 'python';
        setActiveTab(inferredLang);
      }
    },
    []
  );

  // Pick next question based on current Lobby configuration (returns null if Admin bank has no matching question)
  const pickQuestionForConfig = useCallback(
    async (mode: CombatModeId, lang: StackLanguage, diff: 'easy' | 'medium' | 'hard', secs: number): Promise<DuelQuestion | null> => {
      if (initialQuestion) return enrichQuestion(initialQuestion);
      const { arena, bugDomain, tags } = mapModeToConfig(mode, lang, webTags);
      const isRandomWebBug = arena === 'bug_hunt' && bugDomain === 'web';
      const seenIds = isGuest ? [] : getStoredSeenQuestionIds();
      let chosen: DuelQuestion | null = null;
      try {
        const qs = new URLSearchParams({
          arena,
          difficulty: isRandomWebBug ? 'random' : diff,
          tags: tags.join(','),
          ...(mode !== 'bug_hunt' ? { timeLimit: String(secs) } : {}),
          seenIds: seenIds.join(','),
          ...(bugDomain ? { bugDomain } : {}),
        });
        const res = await fetch(`/api/arena/questions?${qs.toString()}`, { cache: 'no-store' });
        const d = await res.json();
        if (Array.isArray(d?.questions) && d.questions.length > 0) {
          chosen = selectBestQuestion(d.questions, {
            arena,
            bugDomain,
            selectedTags: tags,
            difficulty: isRandomWebBug ? undefined : diff,
            timeLimit: mode === 'bug_hunt' ? undefined : secs,
            seenQuestionIds: seenIds,
          });
        }
      } catch {}
      if (!chosen && questionPoolRef.current.length > 0) {
        const hasMatch = questionPoolRef.current.some((q) => {
          if (q.arena !== arena) return false;
          if (arena === 'bug_hunt' && bugDomain) {
            const qIsWeb = q.bugDomain === 'web' || Boolean(q.targetComponentHtml);
            return bugDomain === 'web' ? qIsWeb : !qIsWeb;
          }
          return true;
        });
        if (hasMatch) {
          chosen = selectBestQuestion(questionPoolRef.current, {
            arena,
            bugDomain,
            selectedTags: tags,
            difficulty: diff,
            timeLimit: mode === 'bug_hunt' ? undefined : secs,
            seenQuestionIds: seenIds,
          });
        }
      }
      if (!chosen) return null;
      if (chosen.id && !isGuest) persistSeenQuestionId(chosen.id);
      return enrichQuestion(chosen);
    },
    [initialQuestion, webTags, isGuest]
  );

  const toggleFullscreen = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
      } else {
        document.documentElement.requestFullscreen?.().catch(() => {});
        setIsFullscreen(true);
      }
    } catch {}
  }, []);

  // Socket hook
  const { sendEvent } = useArenaSocket({
    active: (stage === 'room' || stage === 'faceoff' || stage === 'battle') && !isGhostDuel,
    roomCode,
    myPlayerId,
    playerName,
    isHost,
    stage,
    onRoomSync: (rm) => {
      setRoomData(rm);
      if (rm.status === 'closed') {
        setStage('lobby');
        setStatusNotice({ type: 'info', text: 'Room closed by host.' });
        return;
      }
      const amHost = rm.hostId ? rm.hostId === myPlayerId : isHost;
      const oppTeam = amHost ? rm.omegaPlayers : rm.alphaPlayers;
      const realOpp = oppTeam?.find((p: any) => p.id !== 'bot-rival' && p.id !== myPlayerId);
      if (realOpp) {
        setIsGhostDuel(false);
        setRivalProfile((prev) => ({
          ...prev,
          name: realOpp.name,
          college: prev.college === 'DTU Delhi' && realOpp.name !== prev.name ? 'Campus Builder' : prev.college,
          branch: 'Live Rival',
          tag: 'ONLINE',
          avatarIdx: realOpp.avatarIdx || prev.avatarIdx || 0,
          avatarEmoji: '',
          baseWpm: realOpp.wpm || prev.baseWpm || 60,
        }));
        if (typeof realOpp.testsPassed === 'number') {
          setRivalTestsPassed((prev) => Math.max(prev, realOpp.testsPassed));
        }
        if (typeof realOpp.wpm === 'number' && realOpp.wpm > 0) {
          setRivalWpm(realOpp.wpm);
          setRivalActivityText('TYPING');
        }
      }
      if (stageRef.current === 'room' && (rm.status === 'starting' || rm.status === 'in_progress')) {
        const roomMode: CombatModeId = rm.arena === 'web_dev' ? 'web_clash' : rm.arena === 'bug_hunt' ? 'bug_hunt' : 'blitz';
        const qTags = [...(rm.selectedTags || []), ...(rm.question?.tags || [])].map((t: string) => String(t).toLowerCase().trim());
        const isWebRoom = roomMode === 'web_clash' || Boolean(rm.question?.targetComponentHtml) || qTags.includes('web') || qTags.includes('html');
        const roomLang: StackLanguage = isWebRoom ? 'web' : (qTags.includes('cpp') || qTags.includes('c++')) ? 'cpp' : qTags.includes('java') ? 'java' : 'python';
        setCombatMode(roomMode);
        setAlgoLanguage(roomLang);
        if (rm.question) loadQuestionIntoWorkspace(rm.question, rm.timeLimit || timeLimit, roomLang, roomMode);
        setFaceOffStatus('countdown');
        setCountdownNum(3);
        setStage('faceoff');
      }
      if (rm.status === 'finished' && rm.winnerTeam && (stageRef.current === 'battle' || stageRef.current === 'faceoff')) {
        const iWon = (rm.winnerTeam === 'Team Alpha' && isHost) || (rm.winnerTeam === 'Team Omega' && !isHost);
        finalizeMatchResult(iWon ? 'you' : 'rival');
      }
    },
    onMatchWon: (payload) => {
      if (stageRef.current !== 'battle') return;
      const iWon =
        payload.winnerId === myPlayerId ||
        (payload.winnerTeam && payload.winnerTeam === (isHost ? 'Team Alpha' : 'Team Omega'));
      finalizeMatchResult(iWon ? 'you' : 'rival');
    },
    onProgress: (testsPassed, wpm, cursorLine) => {
      if (typeof testsPassed === 'number') {
        if (testsPassed > rivalTestsPassed) setRivalToast(`🔥 Rival just passed Case ${testsPassed}/${totalTests}`);
        setRivalTestsPassed(testsPassed);
      }
      if (typeof wpm === 'number') {
        setRivalWpm(wpm);
        setRivalActivityText(wpm > 0 ? 'TYPING' : 'THINKING');
      }
      if (typeof cursorLine === 'number') setRivalLine(cursorLine);
    },
    onCheatAlert: setRivalCheatAlert,
    onRivalSolution: setRivalSolution,
    onRoomClosed: () => setStage('lobby'),
    onNotice: (text) => setStatusNotice({ type: 'info', text }),
    onCombatAttack: (payload) => setCombatAttackEvent({ ...payload, _ts: Date.now() }),
  });

  // Auto-hide rival toast after 4s
  useEffect(() => {
    if (!rivalToast) return;
    const t = setTimeout(() => setRivalToast(''), 4000);
    return () => clearTimeout(t);
  }, [rivalToast]);

  // Launch 1-click Quick Blitz / Bug Hunt / Web Clash OR Warmup vs Ghost
  const launchInstantMatch = async (ghostOnly: boolean, inlineSearch = false) => {
    if (usernameStatus === 'taken') return;
    setLobbyNotice('');
    const duration = combatMode === 'bug_hunt' ? 60 : (timeLimit || getSmartDurationSeconds(combatMode, difficulty, algoLanguage));
    const chosenQ = await pickQuestionForConfig(combatMode, algoLanguage, difficulty, duration);
    if (!chosenQ) {
      setLobbyNotice('No questions published yet for this selection. Add challenges in Admin Control Center → KΛ ARENA.');
      return;
    }

    if (audioEnabled) playBattleSlamSound();
    const fallbackCode = `KBX-${Math.floor(1000 + Math.random() * 9000)}`;
    setRoomCode(fallbackCode);
    setIsHost(true);
    setTeamSize('1v1');
    setEloBefore(stats.elo);
    wasForfeitedRef.current = false;
    setRoundNumber(1);
    setRoundWins({ you: 0, rival: 0 });
    loadQuestionIntoWorkspace(chosenQ, duration, algoLanguage, combatMode);

    if (ghostOnly) {
      setIsGhostDuel(true);
      setIsRankedMatch(false);
      setRivalProfile(pickRivalProfile(stats.elo, playerName));
      setFaceOffStatus('locked');
      if (inlineSearch) {
        setInlineSearching(true);
      } else {
        setStage('faceoff');
      }
      trackEvent('arena_match_started', { mode: combatMode, ghostOnly: true, language: algoLanguage });
      return;
    }

    setIsRankedMatch(true);

    // Ranked Matchmaking: Scan for real human contender first!
    setRivalProfile(pickRivalProfile(stats.elo, playerName));
    setFaceOffStatus('scanning');
    if (inlineSearch) {
      setInlineSearching(true);
    } else {
      setStage('faceoff');
    }

    try {
      const res = await fetch('/api/arena/matchmake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          playerId: myPlayerId,
          playerName,
          college: playerCollege || 'Campus Contender',
          avatarIdx: Math.max(0, PROVING_GROUNDS_AVATARS.findIndex((a) => a.id === selectedAvatarId)),
          elo: stats.elo,
          combatMode,
          algoLanguage,
          webTags,
          difficulty,
          timeLimit: duration,
          question: chosenQ,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.matched && data?.roomInfo) {
          // Immediately paired with another real waiting player!
          const info = data.roomInfo;
          setIsGhostDuel(false);
          setRoomCode(info.code);
          setIsHost(info.isHost);
          setRivalProfile({
            name: info.opponent.name,
            college: info.opponent.college || 'Campus Contender',
            branch: 'Live Contender',
            tag: (info.opponent.college || 'ONLINE').slice(0, 12).toUpperCase(),
            avatarIdx: info.opponent.avatarIdx ?? 0,
            avatarEmoji: '',
            baseWpm: 66,
            elo: info.opponent.elo || 1200,
          });
          if (!info.isHost && info.question) {
            loadQuestionIntoWorkspace(info.question, info.timeLimit, algoLanguage, combatMode);
          }
          setFaceOffStatus('locked');
          if (audioEnabled) playArcadeCoinSound();
          trackEvent('arena_match_started', { mode: combatMode, ghostOnly: false, humanPvP: true });
          return;
        } else if (data?.ticketId) {
          queueTicketIdRef.current = data.ticketId;
        }
      }
    } catch (_) {}

    trackEvent('arena_match_started', { mode: combatMode, ghostOnly: false, language: algoLanguage });
  };

  // Launch Custom / 2v2 Private Room Lobby
  const autoStartFriendRoomRef = useRef<boolean>(false);

  const createCustomRoom = async (opts?: {
    autoStartOnJoin?: boolean;
    modeOverride?: CombatModeId;
  }): Promise<string | null> => {
    if (usernameStatus === 'taken') return null;
    setLobbyNotice('');
    const requestedMode = opts?.modeOverride || combatMode;
    const effectiveMode: CombatModeId =
      requestedMode === 'custom'
        ? algoLanguage === 'web'
          ? 'web_clash'
          : 'blitz'
        : requestedMode;
    const chosenQ = await pickQuestionForConfig(effectiveMode, algoLanguage, difficulty, timeLimit);
    if (!chosenQ) {
      setLobbyNotice('No questions published yet for this Custom selection. Add challenges in Admin Control Center → KΛ ARENA.');
      return null;
    }

    autoStartFriendRoomRef.current = Boolean(opts?.autoStartOnJoin);
    setCombatMode(effectiveMode);

    if (audioEnabled) playArcadeCoinSound();
    const code = `KBX-${Math.floor(1000 + Math.random() * 9000)}`;
    setRoomCode(code);
    setIsHost(true);
    setIsGhostDuel(false);
    setIsRankedMatch(false);
    setEloBefore(stats.elo);
    loadQuestionIntoWorkspace(chosenQ, timeLimit, algoLanguage, effectiveMode);
    setStage('room');

    const { arena, bugDomain, tags } = mapModeToConfig(effectiveMode, algoLanguage, webTags);
    try {
      const res = await fetch('/api/arena/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          hostName: playerName,
          hostId: myPlayerId,
          format: teamSize,
          arena,
          bugDomain,
          selectedTags: tags,
          difficulty,
          timeLimit,
          isBotEnabled: false,
          question: chosenQ,
        }),
      });
      const d = await res.json();
      if (d?.room) setRoomData(d.room);
      return code;
    } catch {}
    return code;
  };

  // Join existing room by code or pasted ?room= link
  const joinRoomByCode = async (rawInput: string) => {
    let extracted = rawInput.trim();
    const roomQueryMatch = extracted.match(/[?&]room=([A-Za-z0-9-]+)/i);
    if (roomQueryMatch?.[1]) {
      extracted = roomQueryMatch[1];
    }
    const clean = extracted.trim().toUpperCase();
    if (!clean) {
      setJoinError('Enter a room code or paste invite link');
      return false;
    }
    setIsJoiningRoom(true);
    setJoinError(null);
    try {
      const res = await fetch('/api/arena/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean, player: { id: myPlayerId, name: playerName, avatarIdx: 1 } }),
      });
      const d = await res.json();
      if (!res.ok || !d?.success || !d?.room) {
        setJoinError(d?.error || `Room ${clean} not found.`);
        return false;
      }
      setIsHost(false);
      setIsGhostDuel(false);
      setIsRankedMatch(false);
      setRoomData(d.room);
      setRoomCode(d.room.code);
      setTeamSize(d.room.format || '1v1');
      const rm = d.room;
      const roomMode: CombatModeId = rm.arena === 'web_dev' ? 'web_clash' : rm.arena === 'bug_hunt' ? 'bug_hunt' : 'blitz';
      const qTags = [...(rm.selectedTags || []), ...(rm.question?.tags || [])].map((t: string) => String(t).toLowerCase().trim());
      const isWebRoom = roomMode === 'web_clash' || Boolean(rm.question?.targetComponentHtml) || qTags.includes('web') || qTags.includes('html');
      const roomLang: StackLanguage = isWebRoom ? 'web' : (qTags.includes('cpp') || qTags.includes('c++')) ? 'cpp' : qTags.includes('java') ? 'java' : 'python';
      setCombatMode(roomMode);
      setAlgoLanguage(roomLang);
      if (rm.question) loadQuestionIntoWorkspace(rm.question, rm.timeLimit || 300, roomLang, roomMode);
      setStage('room');
      return true;
    } catch (e: any) {
      setJoinError(e?.message || 'Unable to join room.');
      return false;
    } finally {
      setIsJoiningRoom(false);
    }
  };

  // Handle ?room= URL entry
  useEffect(() => {
    if (initialRoomCode) joinRoomByCode(initialRoomCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomCode]);

  // Start match from Custom Room
  const startCustomRoomMatch = () => {
    autoStartFriendRoomRef.current = false;
    const hasHuman = roomData?.omegaPlayers?.some((p: any) => p.id !== 'bot-rival');
    if (!hasHuman) setIsGhostDuel(true);
    setFaceOffStatus('countdown');
    setCountdownNum(3);
    setStage('faceoff');
    sendEvent('match_starting', { room: { ...roomData, status: 'starting', question: activeQuestion } });
    fetch('/api/arena/rooms/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: roomCode, action: 'start_match', payload: { question: activeQuestion, timeLimit } }),
    }).catch(() => {});
  };

  // Auto-start immediately when both squad friends have entered the shared room
  useEffect(() => {
    if (stage !== 'room' || !isHost || !autoStartFriendRoomRef.current) return;
    const hasFriendInRoom = roomData?.omegaPlayers?.some((p: any) => p.id !== 'bot-rival');
    if (hasFriendInRoom) {
      autoStartFriendRoomRef.current = false;
      const t = setTimeout(() => {
        startCustomRoomMatch();
      }, 250);
      return () => clearTimeout(t);
    }
  }, [stage, isHost, roomData]);

  // Face-off Queue Scanner (max 4.2s) -> Real PvP match OR seamless bot fallback -> Lock -> 3-2-1-COMPILE Countdown -> Battle
  useEffect(() => {
    if (stage !== 'faceoff' && !inlineSearching) return;
    if (faceOffStatus === 'scanning') {
      let isSubscribed = true;
      const ticketId = queueTicketIdRef.current;

      // Fast polling loop to check if matched with another human contender
      const pollInterval = setInterval(async () => {
        if (!ticketId || !isSubscribed) return;
        try {
          const res = await fetch(`/api/arena/matchmake?ticketId=${ticketId}`);
          if (!res.ok) return;
          const data = await res.json();
          if (data?.matched && data?.roomInfo && isSubscribed) {
            clearInterval(pollInterval);
            clearTimeout(scanTimer);
            queueTicketIdRef.current = null;
            const info = data.roomInfo;
            setIsGhostDuel(false);
            setRoomCode(info.code);
            setIsHost(info.isHost);
            setRivalProfile({
              name: info.opponent.name,
              college: info.opponent.college || 'Campus Contender',
              branch: 'Live Contender',
              tag: (info.opponent.college || 'ONLINE').slice(0, 12).toUpperCase(),
              avatarIdx: info.opponent.avatarIdx ?? 0,
              avatarEmoji: '',
              baseWpm: 66,
              elo: info.opponent.elo || 1200,
            });
            if (!info.isHost && info.question) {
              loadQuestionIntoWorkspace(info.question, info.timeLimit, algoLanguage, combatMode);
            }
            setFaceOffStatus('locked');
            if (audioEnabled) playArcadeCoinSound();
          }
        } catch (_) {}
      }, 500);

      // Wait 6–11s randomized window for a real human contender before seamless bot fallback
      const waitWindowMs = 6000 + Math.floor(Math.random() * 5000);
      const scanTimer = setTimeout(() => {
        if (!isSubscribed) return;
        clearInterval(pollInterval);
        if (ticketId) {
          fetch(`/api/arena/matchmake?ticketId=${ticketId}`, { method: 'DELETE' }).catch(() => {});
          queueTicketIdRef.current = null;
        }
        setIsGhostDuel(true);
        setFaceOffStatus('locked');
        if (audioEnabled) playArcadeCoinSound();
      }, waitWindowMs);

      return () => {
        isSubscribed = false;
        clearInterval(pollInterval);
        clearTimeout(scanTimer);
        if (queueTicketIdRef.current) {
          const staleId = queueTicketIdRef.current;
          queueTicketIdRef.current = null;
          fetch(`/api/arena/matchmake?ticketId=${staleId}`, { method: 'DELETE' }).catch(() => {});
        }
      };
    }
    if (faceOffStatus === 'locked') {
      const lockTimer = setTimeout(() => {
        setCountdownNum(3);
        setFaceOffStatus('countdown');
      }, 1100);
      return () => clearTimeout(lockTimer);
    }
    if (faceOffStatus === 'countdown') {
      const steps: Array<[number | 'COMPILE!', number | 'COMPILE!', () => void]> = [
        [3, 2, () => audioEnabled && playTacticalSelectSound()],
        [2, 1, () => audioEnabled && playTacticalSelectSound()],
        [1, 'COMPILE!', () => audioEnabled && playBattleSlamSound()],
      ];
      const match = steps.find(([cur]) => cur === countdownNum);
      if (match) {
        const t = setTimeout(() => {
          match[2]();
          setCountdownNum(match[1]);
        }, 850);
        return () => clearTimeout(t);
      }
      if (countdownNum === 'COMPILE!') {
        if (audioEnabled) playCyberSwordClashSound();
        const t = setTimeout(() => {
          setInlineSearching(false);
          setStage('battle');
          if (!isGhostDuel && roomCode) {
            fetch('/api/arena/rooms/sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code: roomCode, action: 'in_progress' }),
            }).catch(() => {});
          }
        }, 650);
        return () => clearTimeout(t);
      }
    }
  }, [stage, inlineSearching, faceOffStatus, countdownNum, audioEnabled, roomCode]);

  const cancelInlineMatchmaking = useCallback(() => {
    setInlineSearching(false);
    setFaceOffStatus('scanning');
    const staleId = queueTicketIdRef.current;
    if (staleId) {
      queueTicketIdRef.current = null;
      fetch(`/api/arena/matchmake?ticketId=${staleId}`, { method: 'DELETE' }).catch(() => {});
    }
  }, []);

  // Countdown clock during battle (uses refs so test passes never stall the 1s tick interval)
  useEffect(() => {
    if (stage !== 'battle') return;
    const iv = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(iv);
          const uPassed = userTestsPassedRef.current;
          const rPassed = rivalTestsPassedRef.current;
          const side: 'you' | 'rival' | 'draw' =
            uPassed > rPassed ? 'you' : rPassed > uPassed ? 'rival' : 'draw';
          finalizeMatchResult(side);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [stage, finalizeMatchResult]);

  // Ref snapshot for safe unmount / pagehide leave-forfeit without false triggers on stage transitions or re-renders
  const livePvpRef = useRef({
    active: false,
    roomCode: '',
    isHost: true,
    myPlayerId: '',
    rivalName: '',
    sendEvent: (_ev: string, _p: Record<string, any>) => {},
  });
  livePvpRef.current = {
    active: !isGhostDuel && Boolean(roomCode) && stage === 'battle' && !matchEndedRef.current,
    roomCode,
    isHost,
    myPlayerId,
    rivalName: rivalProfile.name,
    sendEvent,
  };

  // Tab close / refresh / Next.js route unmount auto-forfeit ONLY when truly leaving an active PvP battle
  useEffect(() => {
    let sentLeave = false;
    const notifyLeaveForfeit = () => {
      const snap = livePvpRef.current;
      if (!snap.active || sentLeave || matchEndedRef.current) return;
      sentLeave = true;
      const oppTeam = snap.isHost ? 'Team Omega' : 'Team Alpha';
      const body = JSON.stringify({
        code: snap.roomCode,
        action: 'match_won',
        playerId: snap.myPlayerId,
        payload: { forfeit: true, winnerTeam: oppTeam },
      });
      try {
        snap.sendEvent('match_won', { winnerName: snap.rivalName, winnerTeam: oppTeam });
      } catch {}
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          navigator.sendBeacon('/api/arena/rooms/sync', new Blob([body], { type: 'application/json' }));
          return;
        }
      } catch {}
      fetch('/api/arena/rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    };

    window.addEventListener('pagehide', notifyLeaveForfeit);
    window.addEventListener('beforeunload', notifyLeaveForfeit);
    return () => {
      window.removeEventListener('pagehide', notifyLeaveForfeit);
      window.removeEventListener('beforeunload', notifyLeaveForfeit);
      notifyLeaveForfeit();
    };
  }, []);

  // Periodic PvP heartbeat during active battle to detect silent opponent disconnects
  useEffect(() => {
    if (stage !== 'battle' || isGhostDuel || !roomCode) return;
    const hb = setInterval(() => {
      if (matchEndedRef.current || stageRef.current !== 'battle') return;
      fetch('/api/arena/rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: roomCode, action: 'heartbeat', playerId: myPlayerId }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.room?.status === 'finished' && d?.room?.winnerTeam && !matchEndedRef.current) {
            const amHost = d.room.hostId ? d.room.hostId === myPlayerId : isHost;
            const iWon = (d.room.winnerTeam === 'Team Alpha' && amHost) || (d.room.winnerTeam === 'Team Omega' && !amHost);
            finalizeMatchResult(iWon ? 'you' : 'rival');
          }
        })
        .catch(() => {});
    }, 5000);
    return () => clearInterval(hb);
  }, [stage, isGhostDuel, roomCode, isHost, myPlayerId, finalizeMatchResult]);

  // Typing cadence tracker
  const handleCodeChange = (nextCode: string, setter: (v: string) => void) => {
    setter(nextCode);
    const now = Date.now();
    lastKeyTimeRef.current = now;
    keystrokesRef.current = [...keystrokesRef.current.filter((t) => now - t <= 6000), now];
    const wpm = Math.min(180, Math.round(keystrokesRef.current.length * 2));
    setMyWpm(wpm);
    if (wpm > peakWpm) setPeakWpm(wpm);
    const lineCount = nextCode.split('\n').length;
    sendEvent('progress_sync', { playerId: myPlayerId, testsPassed: userTestsPassed, wpm, cursorLine: lineCount });
  };

  // Adaptive human-like contender state machine (only runs when paired against fallback contender)
  useEffect(() => {
    if (stage !== 'battle' || !isGhostDuel) return;
    const startMs = Date.now();
    const isSprint = timeLimit <= 75;

    // 1. Variable spec-reading phase (8–18s normal, 5–9s on 60s Bug Hunt)
    const readSec = isSprint
      ? 5 + Math.floor(Math.random() * 5)
      : 8 + Math.floor(Math.random() * 11);

    // 2. Adaptive ELO-scaled target completion fraction (~55% user-winnable pace, ~45% tight race)
    const diffBoost = difficulty === 'hard' ? 0.12 : difficulty === 'easy' ? -0.06 : 0.03;
    const eloSlowdown = Math.max(-0.14, Math.min(0.24, (1320 - (rivalProfile.elo || 1200)) / 950));
    const dice = Math.random();
    const canTimeout = dice > 0.84; // ~16% chance contender gets stuck on edge case and doesn't finish before clock
    const finishRatio = canTimeout
      ? 1.08
      : Math.max(0.58, Math.min(0.96, 0.72 + eloSlowdown + diffBoost + (Math.random() * 0.22 - 0.11)));

    const tFinish = Math.max(readSec + 18, Math.floor(timeLimit * finishRatio));
    const codingSpan = Math.max(12, tFinish - readSec);
    const tEarlyFail = readSec + Math.floor(codingSpan * (0.28 + Math.random() * 0.12));
    const tCase1 = readSec + Math.floor(codingSpan * (0.44 + Math.random() * 0.12));
    const tCase2 = readSec + Math.floor(codingSpan * (0.72 + Math.random() * 0.14));

    let passed = 0;
    let currentLine = 1;
    let didEarlyFail = false;
    let phase: 'reading' | 'typing' | 'thinking' | 'testing' | 'debugging' = 'reading';
    let phaseEndsAt = readSec;
    let burstWpm = rivalProfile.baseWpm || 58;

    const iv = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startMs) / 1000);

      // Phase 1: Reading spec
      if (elapsed < readSec) {
        setRivalWpm(0);
        setRivalActivityText('READING SPEC');
        setRivalLine(1);
        return;
      }

      // Check early failed test run (human realism: fails edge case once before fixing)
      if (!didEarlyFail && elapsed >= tEarlyFail && passed === 0) {
        didEarlyFail = true;
        phase = 'debugging';
        phaseEndsAt = elapsed + (isSprint ? 5 : 8 + Math.floor(Math.random() * 7));
        currentLine = Math.max(2, currentLine - (1 + Math.floor(Math.random() * 2)));
        setRivalWpm(0);
        setRivalActivityText('TESTING...');
        setRivalLine(currentLine);
        setTimeout(() => {
          if (stageRef.current === 'battle') {
            setRivalActivityText('DEBUGGING EDGE CASE');
          }
        }, 1200);
        return;
      }

      // Transition between human coding bursts and thinking/editing pauses
      if (elapsed >= phaseEndsAt) {
        if (phase === 'debugging' || phase === 'thinking' || phase === 'testing' || phase === 'reading') {
          phase = 'typing';
          phaseEndsAt = elapsed + 4 + Math.floor(Math.random() * 6);
          burstWpm = Math.max(
            35,
            Math.min(85, (rivalProfile.baseWpm || 58) + Math.floor(Math.random() * 27 - 12))
          );
        } else {
          // Finish a typing burst -> pause to think (with occasional backspace/edit)
          phase = 'thinking';
          phaseEndsAt = elapsed + 3 + Math.floor(Math.random() * 5);
          if (Math.random() < 0.35 && currentLine > 2) {
            currentLine = Math.max(2, currentLine - 1);
          }
        }
      }

      if (phase === 'debugging') {
        setRivalWpm(Math.floor(Math.random() * 14));
        setRivalActivityText('DEBUGGING EDGE CASE');
        setRivalLine(currentLine);
      } else if (phase === 'thinking') {
        setRivalWpm(Math.floor(Math.random() * 10));
        setRivalActivityText('THINKING');
        setRivalLine(currentLine);
      } else {
        const wpmJitter = Math.floor(Math.random() * 13) - 6;
        setRivalWpm(Math.max(35, Math.min(85, burstWpm + wpmJitter)));
        setRivalActivityText('TYPING');
        if (Math.random() < 0.55) {
          currentLine = Math.min(16, currentLine + 1);
        }
        setRivalLine(currentLine);
      }

      // Test case progression with realistic 'TESTING...' moment
      if (elapsed >= tCase1 && passed < 1 && totalTests >= 2) {
        passed = 1;
        phase = 'testing';
        phaseEndsAt = elapsed + 2;
        setRivalActivityText('TESTING...');
        setRivalTestsPassed(1);
        setRivalToast(`${rivalProfile.name} passed Case 1/${totalTests}`);
      } else if (elapsed >= tCase2 && passed < Math.min(2, Math.max(1, totalTests - 1)) && totalTests >= 3) {
        passed = 2;
        phase = 'testing';
        phaseEndsAt = elapsed + 2;
        setRivalActivityText('TESTING...');
        setRivalTestsPassed(2);
        setRivalToast(`${rivalProfile.name} passed Case 2/${totalTests}`);
      } else if (!canTimeout && elapsed >= tFinish && passed < totalTests) {
        passed = totalTests;
        setRivalActivityText('SUBMITTED AC');
        setRivalTestsPassed(totalTests);
        const refPy =
          activeQuestion.starterPython ||
          `def solve():\n    # Submitted in ${elapsed}s\n    pass\n`;
        const refHtml = activeQuestion.targetComponentHtml || activeQuestion.starterHtml || '';
        const refCss = activeQuestion.targetComponentCss || activeQuestion.starterCss || '';
        const refJs = activeQuestion.targetComponentJs || activeQuestion.starterJs || '';
        setRivalSolution({
          pythonCode: refPy,
          cppCode: activeQuestion.starterCpp || '',
          javaCode: activeQuestion.starterJava || '',
          htmlCode: refHtml,
          cssCode: refCss,
          jsCode: refJs,
        });
        finalizeMatchResult('rival');
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [stage, isGhostDuel, timeLimit, difficulty, rivalProfile, totalTests, activeQuestion, finalizeMatchResult]);

  // Immediate match termination invariant: as soon as Rival completes ALL tests, Rival wins
  useEffect(() => {
    if (stage === 'battle' && totalTests > 0 && rivalTestsPassed >= totalTests) {
      finalizeMatchResult('rival');
    }
  }, [stage, rivalTestsPassed, totalTests, finalizeMatchResult]);

  // Anti-cheat tab/window focus sentinel during active battle (ignores clicks inside live preview iframes)
  useEffect(() => {
    if (stage !== 'battle') return;
    let lastFlag = 0;
    let blurTimer: ReturnType<typeof setTimeout> | null = null;

    const flag = (reason: string) => {
      const now = Date.now();
      if (now - lastFlag < 2000) return;
      lastFlag = now;
      setMyCheatStrikes((s) => {
        const next = s + 1;
        if (audioEnabled) playCheatWarningSiren();
        setShowCheatModal(true);
        sendEvent('cheat_alert', { playerId: myPlayerId, name: playerName, strikes: next, reason });
        return next;
      });
    };

    const onVis = () => document.visibilityState === 'hidden' && flag('Tab switched away from Arena');
    const onBlur = () => {
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (document.hidden || document.visibilityState === 'hidden') return;
        const activeEl = document.activeElement;
        if (
          activeEl &&
          (activeEl.tagName === 'IFRAME' || activeEl.getAttribute('data-arena-preview') === 'true')
        ) {
          return;
        }
        if (Date.now() < previewInteractUntilRef.current) return;
        if (document.hasFocus()) return;
        flag('Window focus lost during duel');
      }, 90);
    };

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onBlur);
    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur);
    };
  }, [stage, audioEnabled, myPlayerId, playerName, sendEvent]);

  // Claim win on server first so rival loses immediately on race condition
  const claimWinAuthoritatively = async (passedCount: number) => {
    const myTeam = isHost ? 'Team Alpha' : 'Team Omega';
    if (!isGhostDuel && roomCode) {
      try {
        const res = await fetch('/api/arena/rooms/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: roomCode,
            action: 'match_won',
            playerId: myPlayerId,
            payload: { playerName, testsPassed: passedCount, winnerTeam: myTeam },
          }),
        });
        const d = await res.json();
        if (d?.alreadyFinished && d?.room?.winnerTeam && d.room.winnerTeam !== myTeam) {
          finalizeMatchResult('rival');
          return;
        }
      } catch {}
      sendEvent('match_won', { winnerId: myPlayerId, winnerName: playerName, winnerTeam: myTeam });
      sendEvent('room_sync', { room: { ...roomData, status: 'finished', winnerTeam: myTeam } });
    }
    finalizeMatchResult('you');
  };

  // Real Test Execution (Judge0 Compiler OR Web Coordinate Graph)
  const runOrSubmit = async (isSubmit: boolean) => {
    if (isSubmit) setIsSubmitting(true);
    else setIsCompiling(true);
    setTotalRuns((r) => r + 1);
    setStatusNotice(null);

    const isWeb = isWebArenaQuestion(activeQuestion, combatMode);
    if (isWeb) {
      const visibleTabs = getVisibleWebTabs(activeQuestion);
      const allowCss = visibleTabs.includes('css');
      const allowJs = visibleTabs.includes('js');
      const evalRes = evaluateWebCoordinateGraph(
        activeQuestion.id,
        htmlCode,
        allowCss ? cssCode : '',
        activeQuestion.targetComponentHtml,
        allowCss ? activeQuestion.targetComponentCss : '',
        {
          tags: activeQuestion.tags || webTags,
          jsCode: allowJs ? jsCode : '',
          targetJs: allowJs ? activeQuestion.targetComponentJs : '',
          starterHtml: activeQuestion.starterHtml,
          starterCss: allowCss ? activeQuestion.starterCss : '',
          starterJs: allowJs ? activeQuestion.starterJs : '',
          isBugHunt: activeQuestion.arena === 'bug_hunt',
          validationCriteria: activeQuestion.validationCriteria,
        }
      );
      setWebEvaluation(evalRes);
      setTotalTests(evalRes.totalTests);
      setUserTestsPassed(evalRes.testsPassed);
      sendEvent('progress_sync', { playerId: myPlayerId, testsPassed: evalRes.testsPassed, wpm: myWpm });
      if (!isGhostDuel && roomCode) {
        fetch('/api/arena/rooms/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: roomCode, action: 'progress', playerId: myPlayerId, payload: { testsPassed: evalRes.testsPassed, wpm: myWpm } }),
        }).catch(() => {});
      }

      const verdicts: Record<number, TestCaseVerdict> = {};
      evalRes.results.forEach((r, idx) => {
        verdicts[idx] = { status: r.passed ? 'Accepted' : 'Wrong Answer', stdout: r.message };
      });
      setTestVerdicts(verdicts);

      if (evalRes.passed) {
        if (isSubmit) {
          await claimWinAuthoritatively(evalRes.testsPassed);
        } else {
          if (audioEnabled) playCompileSuccessSound();
          setStatusNotice({ type: 'ok', text: `All ${evalRes.totalTests} layout checks passed! Click Submit Solution to claim victory.` });
        }
      } else {
        if (audioEnabled) playCompileErrorSound();
        setStatusNotice({ type: 'err', text: `${evalRes.testsPassed}/${evalRes.totalTests} checks passed. Refine HTML/CSS/JS before submitting.` });
      }
      setIsCompiling(false);
      setIsSubmitting(false);
      return;
    }

    // Compiler Execution (Python / Java / C++) — fail-fast on Case #1 for syntax/compile errors
    // Smooth 0.3s–3s client jitter spreads simultaneous match submissions evenly while loading spinner runs
    await new Promise((r) => setTimeout(r, 300 + Math.floor(Math.random() * 2700)));
    const lang = activeTab === 'java' ? 'java' : activeTab === 'cpp' ? 'cpp' : 'python';
    const code = lang === 'python' ? pythonCode : lang === 'java' ? javaCode : cppCode;
    const tcs = activeQuestion.testCases || [];

    const runSingleCase = async (tc: any, idx: number) => {
      try {
        const res = await fetch('/api/compiler/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: lang, code, stdin: tc.input || '' }),
        });
        const d = await res.json();
        const out = (d.stdout || '').trim();
        const errText = (d.stderr || d.compile_output || (!d.success ? d.error : '') || '').trim();
        const pass = Boolean(d.success) && verifyTestOutput(activeQuestion.id, out, (tc.expectedOutput || '').trim(), tc.input || '');
        return {
          idx,
          verdict: {
            status: (!d.success ? 'Error' : pass ? 'Accepted' : 'Wrong Answer') as TestCaseVerdict['status'],
            stdout: out || (errText ? '' : '(No output)'),
            stderr: errText || undefined,
            executionTimeMs: d.executionTimeMs || 15,
          },
        };
      } catch {
        return { idx, verdict: { status: 'Error' as const, stdout: '', stderr: 'Execution service unreachable' } };
      }
    };

    let results: Array<{ idx: number; verdict: TestCaseVerdict }> = [];
    if (tcs.length > 0) {
      const firstResult = await runSingleCase(tcs[0], 0);
      results.push(firstResult);
      if (firstResult.verdict.status === 'Error' && tcs.length > 1) {
        // Mirror compile/runtime failure across cases without burning 5x compiler calls
        for (let i = 1; i < tcs.length; i++) {
          results.push({ idx: i, verdict: firstResult.verdict });
        }
      } else if (tcs.length > 1) {
        const restResults = await Promise.all(tcs.slice(1).map((tc, offset) => runSingleCase(tc, offset + 1)));
        results = [...results, ...restResults];
      }
    }

    const map: Record<number, TestCaseVerdict> = {};
    let passed = 0;
    let firstErrSnippet = '';
    results.forEach(({ idx, verdict }) => {
      map[idx] = verdict;
      if (verdict.status === 'Accepted') passed++;
      else if (!firstErrSnippet && verdict.stderr) {
        firstErrSnippet = verdict.stderr.split('\n').map((l: string) => l.trim()).filter(Boolean).pop() || '';
      }
    });
    setTestVerdicts(map);
    setUserTestsPassed(passed);
    sendEvent('progress_sync', { playerId: myPlayerId, testsPassed: passed, wpm: myWpm });
    if (!isGhostDuel && roomCode) {
      fetch('/api/arena/rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: roomCode, action: 'progress', playerId: myPlayerId, payload: { testsPassed: passed, wpm: myWpm } }),
      }).catch(() => {});
    }

    if (passed === tcs.length && tcs.length > 0) {
      if (isSubmit) {
        await claimWinAuthoritatively(passed);
      } else {
        if (audioEnabled) playCompileSuccessSound();
        setStatusNotice({ type: 'ok', text: `All ${tcs.length} test cases accepted! Ready to Submit Solution.` });
      }
    } else {
      if (audioEnabled) playCompileErrorSound();
      setStatusNotice({
        type: 'err',
        text: firstErrSnippet
          ? `${passed}/${tcs.length} passed · ${firstErrSnippet}`
          : `${passed}/${tcs.length} cases passed. Check Test Runner details on the left.`,
      });
    }
    setIsCompiling(false);
    setIsSubmitting(false);
  };

  // Post ELO & BO3 round updates when reaching Results
  useEffect(() => {
    if (stage !== 'results') {
      hasRecordedEloRef.current = false;
      return;
    }
    if (hasRecordedEloRef.current) return;
    hasRecordedEloRef.current = true;

    sendEvent('match_solution_reveal', {
      playerId: myPlayerId,
      playerName,
      htmlCode,
      cssCode,
      jsCode,
      pythonCode,
      javaCode,
      cppCode,
    });

    const isLeft = wasForfeitedRef.current;
    const outcome = winnerSide === 'you' ? 'win' : winnerSide === 'rival' ? 'loss' : 'draw';
    const ranked = isRankedMatchRef.current;
    const optimisticDelta = !ranked ? 0 : outcome === 'win' ? 24 : outcome === 'loss' ? -16 : 0;
    const optimisticElo = ranked ? Math.max(800, eloBefore + optimisticDelta) : stats.elo;

    const newEntry: ArenaMatchHistoryEntry = {
      id: `duel-${Date.now()}`,
      date: new Date().toISOString(),
      outcome: isLeft ? 'left' : outcome,
      delta: optimisticDelta,
      newElo: optimisticElo,
      opponent: rivalProfile.name,
      arena: activeQuestion.arena || combatMode,
      questionTitle: activeQuestion.title,
    };

    setMatchHistory((prev) => {
      const updated = [newEntry, ...prev].slice(0, 25);
      writeLocalDuelHistory(ratingUserId, updated);
      return updated;
    });

    if (!ranked) {
      return;
    }

    setStats((prev) => ({
      ...prev,
      elo: optimisticElo,
      wins: prev.wins + (outcome === 'win' ? 1 : 0),
      losses: prev.losses + (outcome === 'loss' ? 1 : 0),
      tier: getTierFromElo(optimisticElo),
      winStreak: outcome === 'win' ? prev.winStreak + 1 : 0,
    }));

    // Guests keep temporary ELO in React memory; logged-in users save to server
    if (!ratingUserId) {
      return;
    }

    fetch('/api/arena/rating', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: ratingUserId,
        userName: playerName,
        outcome,
        timeRemaining: timeLeft,
        matchDuration: timeLimit,
        testsPassed: userTestsPassed,
        totalTests,
        opponentName: rivalProfile.name,
        arena: activeQuestion.arena,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && d?.stats) {
          const nextElo = d.stats.elo || d.newElo || optimisticElo;
          setStats((prev) => ({
            elo: nextElo,
            wins: typeof d.stats.wins === 'number' ? d.stats.wins : prev.wins,
            losses: typeof d.stats.losses === 'number' ? d.stats.losses : prev.losses,
            winStreak: typeof d.stats.winStreak === 'number' ? d.stats.winStreak : prev.winStreak,
            tier: getTierFromElo(nextElo),
          }));
          const merged = mergeDuelHistories(readLocalDuelHistory(ratingUserId), d.stats.history);
          setMatchHistory(merged);
          writeLocalDuelHistory(ratingUserId, merged);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('kollabrix:arena-elo-updated', { detail: { nextElo } }));
          }
        }
      })
      .catch(() => {});
  }, [stage, winnerSide, ratingUserId, myPlayerId, eloBefore, stats.elo, combatMode, activeQuestion.title, playerName, timeLeft, timeLimit, userTestsPassed, totalTests, rivalProfile.name, activeQuestion.arena, matchFormat, htmlCode, cssCode, jsCode, pythonCode, javaCode, cppCode, sendEvent]);

  // Record a "left" duel entry if the user closes/leaves the tab mid-battle
  useEffect(() => {
    if (stage !== 'battle') return;
    const onPageExit = () => {
      if (matchEndedRef.current) return;
      matchEndedRef.current = true;
      const ranked = isRankedMatchRef.current;
      const delta = ranked ? -16 : 0;
      const nextElo = ranked ? Math.max(800, eloBefore + delta) : stats.elo;
      const exitEntry: ArenaMatchHistoryEntry = {
        id: `left-${Date.now()}`,
        date: new Date().toISOString(),
        outcome: 'left',
        delta,
        newElo: nextElo,
        opponent: rivalProfile.name,
        arena: activeQuestion.arena || combatMode,
        questionTitle: activeQuestion.title,
      };
      const existing = readLocalDuelHistory(ratingUserId);
      writeLocalDuelHistory(ratingUserId, [exitEntry, ...existing]);
      if (ratingUserId && ranked && typeof navigator !== 'undefined' && navigator.sendBeacon) {
        const payload = JSON.stringify({
          userId: ratingUserId,
          userName: playerName,
          outcome: 'loss',
          timeRemaining: 0,
          matchDuration: timeLimit,
          testsPassed: userTestsPassedRef.current,
          totalTests,
          opponentName: rivalProfile.name,
          arena: activeQuestion.arena,
        });
        navigator.sendBeacon('/api/arena/rating', new Blob([payload], { type: 'application/json' }));
      }
    };
    window.addEventListener('pagehide', onPageExit);
    return () => window.removeEventListener('pagehide', onPageExit);
  }, [stage, ratingUserId, eloBefore, stats.elo, rivalProfile.name, activeQuestion.arena, activeQuestion.title, combatMode, playerName, timeLimit, totalTests]);

  const rollCallsign = () => {
    if (audioEnabled) playTacticalSelectSound();
    setPlayerName(RANDOM_CALLSIGNS[Math.floor(Math.random() * RANDOM_CALLSIGNS.length)]);
  };

  const cancelMatchmaking = () => {
    if (queueTicketIdRef.current) {
      const staleId = queueTicketIdRef.current;
      queueTicketIdRef.current = null;
      fetch(`/api/arena/matchmake?ticketId=${staleId}`, { method: 'DELETE' }).catch(() => {});
    }
    setStage('lobby');
  };

  const handleForfeit = () => {
    wasForfeitedRef.current = true;
    if (!isGhostDuel && roomCode) {
      const oppTeam = isHost ? 'Team Omega' : 'Team Alpha';
      sendEvent('match_won', { winnerName: rivalProfile.name, winnerTeam: oppTeam });
      fetch('/api/arena/rooms/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: roomCode,
          action: 'match_won',
          playerId: myPlayerId,
          payload: { forfeit: true, winnerTeam: oppTeam },
        }),
      }).catch(() => {});
    }
    finalizeMatchResult('rival');
  };

  const activateEmpDrop = useCallback(() => {
    if (empUsed || userTestsPassed < 1 || stage !== 'battle') return;
    setEmpUsed(true);
    setEmpActiveUntil(Date.now() + 8000);
    if (audioEnabled) playCyberSwordClashSound();
    setRivalActivityText('⚡ EMP JAMMED (8s)');
    setStatusNotice({ type: 'info', text: '⚡ EMP Strike launched! Rival telemetry jammed for 8 seconds.' });
    if (!isGhostDuel && roomCode) {
      sendEvent('progress_sync', { playerId: myPlayerId, testsPassed: userTestsPassed, wpm: myWpm, emp: true });
    }
  }, [empUsed, userTestsPassed, stage, audioEnabled, isGhostDuel, roomCode, sendEvent, myPlayerId, myWpm]);

  const activateStealthDrop = useCallback(() => {
    if (stealthUsed || userTestsPassed < 1 || stage !== 'battle') return;
    setStealthUsed(true);
    setStealthActiveUntil(Date.now() + 10000);
    if (audioEnabled) playTacticalSelectSound();
    setStatusNotice({ type: 'info', text: '🕶️ Stealth Cloak active for 10s — your solve progress is masked!' });
  }, [stealthUsed, userTestsPassed, stage, audioEnabled]);

  return {
    onClose,
    isGuest,
    userId: user?.id || '',
    binaryUid,
    openAuthForArena: () => openAuthModal('login'),
    rollGuestPreviewId,
    stage,
    setStage,
    playerName,
    setPlayerName,
    usernameStatus,
    usernameMessage,
    rollCallsign,
    activeAvatarUrl,
    selectedAvatarId,
    setSelectedAvatarId,
    selectAvatarModel,
    customAvatarUrl,
    setCustomAvatarUrl,
    hasCompletedIdentitySetup,
    setHasCompletedIdentitySetup,
    saveGamerIdentity,
    playerCollege,
    stats,
    matchHistory,
    eloBefore,
    audioEnabled,
    setAudioEnabled,
    combatMode,
    setCombatMode,
    gameProtocol,
    setGameProtocol,
    empUsed,
    stealthUsed,
    empActiveUntil,
    stealthActiveUntil,
    activateEmpDrop,
    activateStealthDrop,
    selectCombatMode,
    algoLanguage,
    setAlgoLanguage,
    webTags,
    setWebTags,
    difficulty,
    setDifficulty,
    selectDifficulty,
    selectStackLanguage,
    matchFormat,
    setMatchFormat,
    availableQuestionsCount,
    lobbyNotice,
    setLobbyNotice,
    teamSize,
    setTeamSize,
    timeLimit,
    setTimeLimit,
    roomCode,
    roomData,
    isHost,
    isGhostDuel,
    isRankedMatch,
    rivalProfile,
    faceOffStatus,
    inlineSearching,
    cancelInlineMatchmaking,
    countdownNum,
    joinError,
    isJoiningRoom,
    roundNumber,
    roundWins,
    activeQuestion,
    activeTab,
    setActiveTab,
    htmlCode,
    setHtmlCode,
    cssCode,
    setCssCode,
    jsCode,
    setJsCode,
    pythonCode,
    setPythonCode,
    javaCode,
    setJavaCode,
    cppCode,
    setCppCode,
    handleCodeChange,
    timeLeft,
    totalTests,
    userTestsPassed,
    rivalTestsPassed,
    myWpm,
    peakWpm,
    rivalWpm,
    rivalLine,
    rivalActivityText,
    rivalToast,
    isCompiling,
    isSubmitting,
    totalRuns,
    testVerdicts,
    webEvaluation,
    statusNotice,
    winnerSide,
    rivalSolution,
    isFullscreen,
    toggleFullscreen,
    myCheatStrikes,
    showCheatModal,
    setShowCheatModal,
    rivalCheatAlert,
    launchInstantMatch,
    createCustomRoom,
    joinRoomByCode,
    startCustomRoomMatch,
    runOrSubmit,
    markPreviewInteraction,
    cancelMatchmaking,
    handleForfeit,
    sendEvent,
    combatAttackEvent,
    finalizeMatchResult,
  };
}
