'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Brain,
  Camera,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileEdit,
  FileText,
  Flag,
  Globe,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Mic,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Square,
  SquarePen,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';
import { useAuth } from '@/components/auth/AuthProvider';
import type { EverydayLang, EverydayMode } from '@/app/api/kai-ai/chat/route';
import type { KaiPlanId } from '@/lib/kai-ai/supabaseAdmin';
import { KaAiEverydayMarkdown } from '@/components/ka-ai/KaAiEverydayMarkdown';
import { KaAiEverydaySidebar, type EverydayThread } from '@/components/ka-ai/KaAiEverydaySidebar';
import { KaAiPhotoDropzone, type EverydayAttachment } from '@/components/ka-ai/KaAiPhotoDropzone';
import { KaAiAuthGate } from '@/components/ka-ai/KaAiAuthGate';
import { KaAiQuotaModal } from '@/components/ka-ai/KaAiQuotaModal';
import { KaAiSettingsModal } from '@/components/ka-ai/KaAiSettingsModal';
import { KaAiImageLightboxModal } from '@/components/ka-ai/KaAiImageLightboxModal';
import { KaAiAnswerCards } from '@/components/ka-ai/KaAiAnswerCards';
import { classifyEverydayOutputIntent } from '@/lib/kai-ai/kaiIntentRouter';
import {
  createLightThumbnail,
  exportAnswerAsPdf,
  exportAnswerAsPngCard,
} from '@/lib/kai-ai/kaiAnswerExport';

const THREADS_KEY = 'kai_ai_everyday_threads_v1';
const THEME_KEY = 'kai_ai_everyday_theme_v1';
const FILE_ACCEPT = 'image/*,.pdf,.docx,.csv,.xlsx,.xls,.txt';

const MODE_OPTIONS: Array<{
  id: EverydayMode;
  shortLabel: string;
  label: string;
  desc: string;
}> = [
  { id: 'ask', shortLabel: 'Ask', label: 'Ask Anything', desc: 'Everyday answers, life clarity & web' },
  { id: 'study', shortLabel: 'Study', label: 'Study & Exams', desc: 'Concepts, derivations & practice MCQs' },
  { id: 'photo', shortLabel: 'Photo & Docs', label: 'Photo & Papers', desc: 'Bills, homework, PDFs & spreadsheets' },
  { id: 'write', shortLabel: 'Write', label: 'Write & Translate', desc: 'Letters, KYC requests & messages' },
];

const LANG_OPTIONS: Array<{
  id: EverydayLang;
  shortLabel: string;
  label: string;
}> = [
  { id: 'auto', shortLabel: 'Auto', label: 'Auto (Smart)' },
  { id: 'hinglish', shortLabel: 'Hinglish', label: 'Hinglish' },
  { id: 'hi', shortLabel: 'हिंदी', label: 'हिंदी (Hindi)' },
  { id: 'en', shortLabel: 'EN', label: 'English' },
];

const QUICK_CHIPS: Array<{
  id: string;
  label: string;
  mode: EverydayMode;
  openPhoto?: boolean;
  openImage?: boolean;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'photo',
    label: 'Explain a photo',
    mode: 'photo',
    openPhoto: true,
    prompt: '',
    icon: Camera,
  },
  {
    id: 'study',
    label: 'Study notes',
    mode: 'study',
    prompt: 'Class 10 Science ka Photosynthesis topic ekdam easy example ke saath samjhao.',
    icon: BookOpen,
  },
  {
    id: 'write',
    label: 'Draft message',
    mode: 'write',
    prompt: 'Write a short, polite application to the Bank Manager for KYC update.',
    icon: FileEdit,
  },
  {
    id: 'image',
    label: 'Create image',
    mode: 'ask',
    openImage: true,
    prompt: '',
    icon: ImageIcon,
  },
];

function getPersonalGreeting(mode: EverydayMode, firstName?: string): { heading: string; sub: string } {
  const who = firstName ? `, ${firstName}` : '';
  if (mode === 'study') {
    return {
      heading: `Ready to study${who}?`,
      sub: 'Step-by-step concepts, derivations & quick MCQs in your language.',
    };
  }
  if (mode === 'write') {
    return {
      heading: `What shall we write${who}?`,
      sub: 'Crisp letters, applications, emails, and natural Hinglish/Hindi translations.',
    };
  }
  if (mode === 'photo') {
    return {
      heading: 'Upload any photo or file',
      sub: 'Scan bills, notices, handwritten questions, PDFs, or spreadsheets.',
    };
  }
  return {
    heading: firstName ? `Namaste, ${firstName}` : 'Namaste — how can I help?',
    sub: 'Ask anything, snap a bill or doubt, and switch naturally across English, Hindi & Hinglish.',
  };
}

function detectTtsLang(text: string): 'hi-IN' | 'en-IN' {
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  if (/\b(kya|kaise|samjhao|batao|chahiye|hai|hain|mein|nahi|haan)\b/i.test(text)) return 'hi-IN';
  return 'en-IN';
}

export default function KaiAiPage() {
  const { user, profile, isLoading: authLoading, signOut } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isLight, setIsLight] = useState(true);
  const [mode, setMode] = useState<EverydayMode>('ask');
  const [selectedLang, setSelectedLang] = useState<EverydayLang>('auto');
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [memoryCount, setMemoryCount] = useState<number>(0);

  const [threads, setThreads] = useState<EverydayThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<EverydayThread['messages']>([]);

  const [input, setInput] = useState('');
  const [imageMode, setImageMode] = useState(false);
  const [attachments, setAttachments] = useState<EverydayAttachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceLang, setVoiceLang] = useState<'en-IN' | 'hi-IN'>('en-IN');
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [reportedIdx, setReportedIdx] = useState<Record<number, boolean>>({});
  const [moreMenuIdx, setMoreMenuIdx] = useState<number | null>(null);
  const [editingMsgIdx, setEditingMsgIdx] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Subscription, Server-Enforced Taper Meta, Upgrade Sheet & Settings Modal states
  const [activePlan, setActivePlan] = useState<KaiPlanId>('free');
  const [freeUsageMeta, setFreeUsageMeta] = useState<{
    threadOrder: string[];
    threadTurns: Record<string, number>;
    chatTurnCaps: number[];
    chatsAllowedToday: number;
  }>({
    threadOrder: [],
    threadTurns: {},
    chatTurnCaps: [10, 8, 7, 5],
    chatsAllowedToday: 4,
  });
  const [quotaModalOpen, setQuotaModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; name?: string } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const voiceRafRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceBaseInputRef = useRef('');
  const peakVoiceRef = useRef(0);
  const voiceLangRef = useRef<'en-IN' | 'hi-IN'>('en-IN');
  const listeningRef = useRef(false);
  const manualStopRef = useRef(false);

  const threadsStorageKey = user?.id ? `${THREADS_KEY}_${user.id}` : THREADS_KEY;

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (modeMenuRef.current && !modeMenuRef.current.contains(target)) {
        setModeMenuOpen(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(target)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      setSidebarOpen(true);
    }
    try {
      const params = new URLSearchParams(window.location.search);
      const claimCode = params.get('pass') || params.get('claim') || localStorage.getItem('kai_pending_shop_pass_v1');
      if (claimCode) {
        window.location.replace(`/kai-ai/claim?pass=${encodeURIComponent(claimCode)}`);
        return;
      }
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === 'dark') setIsLight(false);
      else if (savedTheme === 'light') setIsLight(true);
    } catch {}
  }, []);

  // Load cloud-synced threads & daily usage on sign-in (with localStorage cache)
  useEffect(() => {
    if (!user?.id) {
      setThreads([]);
      setActiveThreadId(null);
      setMessages([]);
      return;
    }

    let localCached: EverydayThread[] = [];
    try {
      const raw = localStorage.getItem(threadsStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          localCached = parsed;
          setThreads(parsed);
        }
      }
    } catch {}

    fetch('/api/kai-ai/memory')
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (Array.isArray(m?.facts)) setMemoryCount(m.facts.length);
      })
      .catch(() => {});

    fetch('/api/kai-ai/threads')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (
          data.usage?.activePlan === 'go' ||
          data.usage?.activePlan === 'pro' ||
          data.usage?.activePlan === 'shop_pass' ||
          data.usage?.activePlan === 'shop_pro_pass' ||
          data.usage?.activePlan === 'free'
        ) {
          setActivePlan(data.usage.activePlan);
        }
        if (Array.isArray(data.usage?.chatTurnCaps)) {
          setFreeUsageMeta({
            threadOrder: Array.isArray(data.usage.threadOrder) ? data.usage.threadOrder : [],
            threadTurns:
              data.usage.threadTurns && typeof data.usage.threadTurns === 'object'
                ? data.usage.threadTurns
                : {},
            chatTurnCaps: data.usage.chatTurnCaps,
            chatsAllowedToday: Number(data.usage.chatsAllowedToday ?? 3),
          });
        }
        if (Array.isArray(data.threads) && data.threads.length > 0) {
          setThreads(data.threads);
          try {
            localStorage.setItem(threadsStorageKey, JSON.stringify(data.threads.slice(0, 30)));
          } catch {}
        } else if (localCached.length > 0) {
          // One-time backfill of local threads up to cloud
          localCached.slice(0, 10).forEach((t) => {
            void fetch('/api/kai-ai/threads', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(t),
            }).catch(() => {});
          });
        }
      })
      .catch(() => {});
  }, [user?.id, threadsStorageKey]);

  const toggleTheme = () => {
    setIsLight((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THEME_KEY, next ? 'light' : 'dark');
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, messages[messages.length - 1]?.content, streaming]);

  const saveThreadsLocal = (next: EverydayThread[]) => {
    setThreads(next);
    try {
      localStorage.setItem(threadsStorageKey, JSON.stringify(next.slice(0, 30)));
    } catch {
      try {
        // Fallback: keep text intact by trimming heavy inline image previews from older threads
        const slim = next.slice(0, 20).map((t, i) => ({
          ...t,
          messages: t.messages.map((m) =>
            i > 1 ? { ...m, attachmentImages: undefined, imageDataUrl: undefined } : m
          ),
        }));
        localStorage.setItem(threadsStorageKey, JSON.stringify(slim));
      } catch {}
    }
  };

  const syncThreadToCloud = (thread: EverydayThread) => {
    void fetch('/api/kai-ai/threads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(thread),
    }).catch(() => {});
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingIdx(null);
  };

  const toggleSpeakReply = (text: string, idx: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingIdx === idx) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    const cleanText = text.replace(/[#*`>_]/g, ' ').replace(/\[(.*?)\]\(.*?\)/g, '$1').trim();
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = detectTtsLang(cleanText);
    utter.rate = 0.98;
    utter.onend = () => setSpeakingIdx(null);
    utter.onerror = () => setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(utter);
  };

  const resizeComposer = () => {
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
    });
  };

  const cleanupVoiceAudioHardware = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (voiceRafRef.current) {
      cancelAnimationFrame(voiceRafRef.current);
      voiceRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {}
      audioCtxRef.current = null;
    }
    setVoiceLevel(0);
  };

  const stopVoiceInput = () => {
    manualStopRef.current = true;
    listeningRef.current = false;
    setListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    } else {
      cleanupVoiceAudioHardware();
    }
  };

  useEffect(() => {
    return () => {
      manualStopRef.current = true;
      listeningRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {}
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      cleanupVoiceAudioHardware();
    };
  }, []);

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve('');
      reader.onloadend = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.readAsDataURL(blob);
    });

  const startRecorderVoiceCapture = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Microphone recording is not supported in this browser.');
      listeningRef.current = false;
      setListening(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      micStreamRef.current = stream;
      voiceChunksRef.current = [];
      peakVoiceRef.current = 0;

      // Live mic level visualization + silent-input guard
      const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx: AudioContext = new AudioCtx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!listeningRef.current) return;
          analyser.getByteTimeDomainData(data);
          let peak = 0;
          for (let i = 0; i < data.length; i++) {
            const amp = Math.abs(data[i] - 128) / 128;
            if (amp > peak) peak = amp;
          }
          if (peak > peakVoiceRef.current) peakVoiceRef.current = peak;
          setVoiceLevel(Math.min(1, peak * 3.2));
          voiceRafRef.current = requestAnimationFrame(tick);
        };
        voiceRafRef.current = requestAnimationFrame(tick);
      }

      const preferredTypes = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
      const chosenMime = preferredTypes.find((t) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(t));
      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || chosenMime || 'audio/webm';
        const chunks = [...voiceChunksRef.current];
        const peak = peakVoiceRef.current;
        cleanupVoiceAudioHardware();
        mediaRecorderRef.current = null;
        listeningRef.current = false;
        setListening(false);

        if (chunks.length === 0 || peak < 0.015) {
          setErrorMsg('No voice detected — check your mic and speak clearly.');
          return;
        }

        const blob = new Blob(chunks, { type: finalMime });
        if (blob.size < 600) return;

        setTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const res = await fetch('/api/kai-ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType: finalMime, langHint: voiceLangRef.current }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok) {
            setErrorMsg(data?.error || 'Could not catch voice clearly. Please try again.');
            return;
          }
          const spoken = String(data?.transcript || '').trim();
          if (!spoken) {
            setErrorMsg('Could not catch words clearly — try speaking a little closer to the mic.');
            return;
          }
          const combined = [voiceBaseInputRef.current, spoken].filter(Boolean).join(' ');
          setInput(combined);
          resizeComposer();
          inputRef.current?.focus();
        } catch {
          setErrorMsg('Network issue while catching voice. Please try again.');
        } finally {
          setTranscribing(false);
        }
      };

      // Auto-stop after 22s so clips stay fast and concise
      silenceTimerRef.current = setTimeout(() => {
        if (listeningRef.current) stopVoiceInput();
      }, 22000);

      listeningRef.current = true;
      manualStopRef.current = false;
      setListening(true);
      recorder.start(250);
    } catch (err: any) {
      cleanupVoiceAudioHardware();
      listeningRef.current = false;
      setListening(false);
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setErrorMsg(
        denied
          ? 'Microphone permission blocked — allow mic access in browser settings and retry.'
          : 'Could not open your microphone. Check no other app is locking it.'
      );
    }
  };

  const toggleVoiceInput = (overrideLang?: 'en-IN' | 'hi-IN') => {
    if (typeof window === 'undefined' || transcribing) return;

    if (listening && !overrideLang) {
      stopVoiceInput();
      return;
    }

    if (listening && overrideLang) {
      setVoiceLang(overrideLang);
      voiceLangRef.current = overrideLang;
      if (mediaRecorderRef.current) return;
      stopVoiceInput();
      setTimeout(() => toggleVoiceInput(overrideLang), 120);
      return;
    }

    setErrorMsg('');
    const lastUserText = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    const autoLang: 'en-IN' | 'hi-IN' =
      overrideLang || (/[\u0900-\u097F]/.test(lastUserText) ? 'hi-IN' : voiceLang);
    voiceLangRef.current = autoLang;
    if (overrideLang) setVoiceLang(overrideLang);

    voiceBaseInputRef.current = input.trim();

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const isSafariBrowser = /^((?!chrome|chromium|crios|android|edg).)*safari/i.test(navigator.userAgent);

    // Safari WebSpeech frequently freezes/drops words without error; use direct audio capture + Flash-Lite STT
    if (!SpeechRec || isSafariBrowser) {
      void startRecorderVoiceCapture();
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = autoLang;
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 3;

      let heardAnyWord = false;
      const resetSilenceTimeout = (ms: number) => {
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = setTimeout(() => {
          if (listeningRef.current) stopVoiceInput();
        }, ms);
      };

      rec.onresult = (ev: any) => {
        let sessionFinal = '';
        let sessionInterim = '';
        for (let i = 0; i < ev.results.length; i++) {
          const result = ev.results[i];
          const txt = String(result?.[0]?.transcript || '').trim();
          if (!txt) continue;
          if (result.isFinal) sessionFinal += `${txt} `;
          else sessionInterim += `${txt} `;
        }
        const spoken = `${sessionFinal}${sessionInterim}`.trim();
        if (spoken) {
          heardAnyWord = true;
          const combined = [voiceBaseInputRef.current, spoken].filter(Boolean).join(' ');
          setInput(combined);
          resizeComposer();
          resetSilenceTimeout(4500);
        }
      };

      rec.onerror = (ev: any) => {
        const code = String(ev?.error || '');
        if (code === 'aborted' && manualStopRef.current) return;
        recognitionRef.current = null;
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        if (code === 'not-allowed' || code === 'audio-capture') {
          listeningRef.current = false;
          setListening(false);
          setErrorMsg('Microphone permission blocked — allow mic access in your browser and try again.');
          return;
        }
        if (code === 'network' || code === 'service-not-allowed' || code === 'language-not-supported') {
          void startRecorderVoiceCapture();
          return;
        }
        listeningRef.current = false;
        setListening(false);
        if (code === 'no-speech' && !heardAnyWord) {
          setErrorMsg('No speech detected — tap the glowing mic and speak clearly.');
        }
      };

      rec.onend = () => {
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        recognitionRef.current = null;
        listeningRef.current = false;
        setListening(false);
        inputRef.current?.focus();
      };

      recognitionRef.current = rec;
      listeningRef.current = true;
      manualStopRef.current = false;
      setListening(true);
      resetSilenceTimeout(10000);
      rec.start();
    } catch {
      void startRecorderVoiceCapture();
    }
  };

  const compressImageToDataUrl = (file: File): Promise<{ dataUrl: string; mimeType: string }> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve({ dataUrl: '', mimeType: file.type || 'image/jpeg' });
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        if (!file.type.startsWith('image/') || typeof document === 'undefined') {
          return resolve({ dataUrl: rawUrl, mimeType: file.type || 'application/octet-stream' });
        }
        const img = new window.Image();
        img.onerror = () => resolve({ dataUrl: rawUrl, mimeType: file.type || 'image/jpeg' });
        img.onload = () => {
          const maxDim = 1024;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || 1) * scale));
          const h = Math.max(1, Math.round((img.height || 1) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return resolve({ dataUrl: rawUrl, mimeType: file.type || 'image/jpeg' });
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          resolve({
            dataUrl: compressed.length < rawUrl.length ? compressed : rawUrl,
            mimeType: compressed.length < rawUrl.length ? 'image/jpeg' : file.type || 'image/jpeg',
          });
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });

  const processFiles = async (files: File[]) => {
    if (!files.length) return;
    setErrorMsg('');
    const maxPick =
      activePlan === 'pro' || activePlan === 'shop_pro_pass'
        ? 3
        : activePlan === 'go' || activePlan === 'shop_pass'
          ? 2
          : 1;
    const picked: EverydayAttachment[] = [];
    for (const f of files.slice(0, maxPick)) {
      if (f.size > 8 * 1024 * 1024) {
        setErrorMsg(`"${f.name}" is over 8MB.`);
        continue;
      }
      const isImg = (f.type || '').startsWith('image/');
      const { dataUrl, mimeType } = isImg
        ? await compressImageToDataUrl(f)
        : await new Promise<{ dataUrl: string; mimeType: string }>((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve({ dataUrl: String(reader.result || ''), mimeType: f.type || 'application/octet-stream' });
            reader.readAsDataURL(f);
          });
      const idx = dataUrl.indexOf(',');
      const base64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
      picked.push({
        name: f.name,
        mimeType,
        base64,
        previewUrl: isImg ? dataUrl : undefined,
      });
    }
    if (picked.length > 0) {
      setAttachments((prev) => (maxPick === 1 ? picked.slice(0, 1) : [...prev, ...picked].slice(0, maxPick)));
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await processFiles(Array.from(e.target.files || []));
    if (fileRef.current) fileRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';
  };

  const handleGenerateImage = async (
    promptText: string,
    baseHistory: EverydayThread['messages'],
    displayUserText?: string
  ) => {
    const shownPrompt = displayUserText || promptText;
    const threadId = activeThreadId || `kai-${Date.now()}`;
    if (!activeThreadId) setActiveThreadId(threadId);
    const existingThread = threads.find((t) => t.id === threadId);
    const safeTitleBase = shownPrompt.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
    const threadTitle =
      existingThread?.title || safeTitleBase.slice(0, 42) + (safeTitleBase.length > 42 ? '...' : '');

    const userMsg: EverydayThread['messages'][number] = { role: 'user', content: shownPrompt };
    setMessages([...baseHistory, userMsg, { role: 'assistant', content: '' }]);
    setStreaming(true);

    try {
      const res = await fetch('/api/kai-ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptText }),
      });

      const data = await res.json().catch(() => null);
      if (
        data?.activePlan === 'go' ||
        data?.activePlan === 'pro' ||
        data?.activePlan === 'shop_pass' ||
        data?.activePlan === 'shop_pro_pass' ||
        data?.activePlan === 'free'
      ) {
        setActivePlan(data.activePlan);
      }

      if (!res.ok) {
        if (res.status === 401) {
          setMessages(baseHistory);
          await signOut();
          return;
        }
        if (
          res.status === 429 &&
          (data?.code === 'QUOTA_EXCEEDED' ||
            data?.code === 'IMAGE_TRIAL_USED' ||
            data?.code === 'IMAGE_WARMUP_NEEDED' ||
            data?.code === 'IMAGE_LIMIT' ||
            data?.code === 'GLOBAL_CAP')
        ) {
          const limitMsgs: EverydayThread['messages'] = [
            ...baseHistory,
            userMsg,
            {
              role: 'assistant',
              content:
                data?.error ||
                'AI image creation is included in T1 Go & T1 Pro. Upgrade your plan to generate images.',
              limitNotice: true,
            },
          ];
          setMessages(limitMsgs);
          const nextThread: EverydayThread = {
            id: threadId,
            title: threadTitle || 'Image Request',
            mode: 'ask',
            pinned: existingThread?.pinned,
            messages: limitMsgs,
            updatedAt: new Date().toISOString(),
          };
          saveThreadsLocal([nextThread, ...threads.filter((t) => t.id !== threadId)]);
          setQuotaModalOpen(true);
          return;
        }
        setMessages(baseHistory);
        setErrorMsg(data?.error || 'Could not create that image right now.');
        return;
      }

      const finalMsgs: EverydayThread['messages'] = [
        ...baseHistory,
        userMsg,
        {
          role: 'assistant',
          content: data.caption || 'Here is your generated image:',
          imageDataUrl: data.imageDataUrl,
        },
      ];
      setMessages(finalMsgs);

      const savedThread: EverydayThread = {
        id: threadId,
        title: threadTitle,
        mode: 'ask',
        pinned: existingThread?.pinned,
        messages: finalMsgs,
        updatedAt: new Date().toISOString(),
      };
      saveThreadsLocal([savedThread, ...threads.filter((t) => t.id !== threadId)]);
      syncThreadToCloud(savedThread);
    } catch {
      setErrorMsg('Network error while generating image.');
      setMessages(baseHistory);
    } finally {
      setStreaming(false);
    }
  };

  const sendMessage = async (
    customText?: string,
    overrideMode?: EverydayMode,
    historyOverride?: EverydayThread['messages'],
    includeAttachments = false
  ) => {
    const usedMode = overrideMode || mode;
    if (overrideMode && overrideMode !== mode) setMode(overrideMode);

    const text = (customText ?? input).trim();
    const shouldAttach = !customText || includeAttachments;
    const usedAttachments = shouldAttach ? attachments : [];
    if ((!text && usedAttachments.length === 0) || streaming) return;

    const baseHistory = historyOverride ?? messages;
    const lastAssistantMsg =
      [...baseHistory].reverse().find((m) => m.role === 'assistant' && !m.limitNotice && m.content) || null;
    const lastUserMsg =
      [...baseHistory].reverse().find((m) => m.role === 'user' && m.content) || null;

    const intentDecision = classifyEverydayOutputIntent({
      prompt: text,
      imageMode,
      hasAttachments: usedAttachments.length > 0,
      lastUserMsg: lastUserMsg?.content || '',
      lastAssistantMsg: lastAssistantMsg?.content || '',
    });

    if (shouldAttach) {
      setInput('');
      setAttachments([]);
      setImageMode(false);
    }
    setErrorMsg('');
    setEditingMsgIdx(null);
    stopSpeaking();
    if (listeningRef.current) stopVoiceInput();

    const saveLocalExchange = (
      userText: string,
      assistantMsg: EverydayThread['messages'][number]
    ) => {
      const tid = activeThreadId || `kai-${Date.now()}`;
      if (!activeThreadId) setActiveThreadId(tid);
      const existing = threads.find((t) => t.id === tid);
      const safeBase = userText.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim() || 'Notes';
      const title = existing?.title || safeBase.slice(0, 42) + (safeBase.length > 42 ? '...' : '');
      const uMsg: EverydayThread['messages'][number] = { role: 'user', content: userText };
      const nextMsgs = [...baseHistory, uMsg, assistantMsg];
      setMessages(nextMsgs);
      const nextThread: EverydayThread = {
        id: tid,
        title,
        mode: usedMode,
        pinned: existing?.pinned,
        messages: nextMsgs,
        updatedAt: new Date().toISOString(),
      };
      saveThreadsLocal([nextThread, ...threads.filter((t) => t.id !== tid)]);
    };

    if (intentDecision.kind === 'export_pdf' && lastAssistantMsg) {
      const noteTitle = lastUserMsg?.content?.slice(0, 80) || 'Tellver Study Notes';
      saveLocalExchange(text, {
        role: 'assistant',
        content:
          '**Ready to save or print (₹0 free export)** — use the buttons below to download as a clean **PDF / Study Page** or **PNG Image Card**.',
        choicePayload: {
          title: noteTitle,
          sourceText: lastAssistantMsg.content,
          topicPrompt: '',
        },
      });
      exportAnswerAsPdf({
        title: noteTitle,
        content: lastAssistantMsg.content,
        sources: lastAssistantMsg.sources,
      });
      return;
    }

    if (intentDecision.kind === 'ambiguous_choice' && lastAssistantMsg) {
      const noteTitle = lastUserMsg?.content?.slice(0, 80) || 'Tellver Study Notes';
      saveLocalExchange(text, {
        role: 'assistant',
        content:
          'Would you like a **clean printable PDF / PNG page of this answer (Free · ₹0)** or an **AI illustration / diagram**?',
        choicePayload: {
          title: noteTitle,
          sourceText: lastAssistantMsg.content,
          topicPrompt: intentDecision.topicPrompt,
        },
      });
      return;
    }

    if (intentDecision.kind === 'generate_image') {
      await handleGenerateImage(intentDecision.resolvedPrompt, baseHistory, text);
      return;
    }

    const attachmentImages = (
      await Promise.all(
        usedAttachments
          .filter((att) => Boolean(att.previewUrl))
          .map(async (att) => {
            const thumbUrl = (await createLightThumbnail(att.previewUrl || '')) || att.previewUrl || '';
            return thumbUrl ? { name: att.name, thumbUrl } : null;
          })
      )
    ).filter((x): x is { name: string; thumbUrl: string } => Boolean(x));

    const promptDisplay = text || `Explain uploaded file: ${usedAttachments.map((a) => a.name).join(', ')}`;
    const safeTitleBase =
      promptDisplay.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim() || 'New chat';
    const threadId = activeThreadId || `kai-${Date.now()}`;
    if (!activeThreadId) setActiveThreadId(threadId);
    const existingThread = threads.find((t) => t.id === threadId);
    const threadTitle =
      existingThread?.title || safeTitleBase.slice(0, 42) + (safeTitleBase.length > 42 ? '...' : '');

    const userMsg: EverydayThread['messages'][number] = {
      role: 'user',
      content: promptDisplay,
      ...(usedAttachments.length > 0 ? { attachmentNames: usedAttachments.map((a) => a.name) } : {}),
      ...(attachmentImages.length > 0 ? { attachmentImages } : {}),
    };

    setMessages([...baseHistory, userMsg, { role: 'assistant', content: '' }]);
    setStreaming(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch('/api/kai-ai/chat', {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId,
          mode: usedMode,
          lang: selectedLang,
          userMessage: promptDisplay,
          messages: baseHistory.map(({ role, content }) => ({ role, content })),
          attachments: usedAttachments.map(({ name, mimeType, base64 }) => ({
            name,
            mimeType,
            base64,
          })),
          webSearch: 'auto',
        }),
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => null);
        if (
          err?.activePlan === 'go' ||
          err?.activePlan === 'pro' ||
          err?.activePlan === 'shop_pass' ||
          err?.activePlan === 'shop_pro_pass' ||
          err?.activePlan === 'free'
        ) {
          setActivePlan(err.activePlan);
        }

        if (res.status === 401) {
          setMessages(baseHistory);
          await signOut();
          return;
        }
        if (res.status === 429 && err?.code === 'CHAT_TURN_LIMIT') {
          setMessages(baseHistory);
          if (typeof err.threadTurnsUsed === 'number' && typeof err.threadTurnCap === 'number') {
            setFreeUsageMeta((prev) => ({
              ...prev,
              threadOrder: prev.threadOrder.includes(threadId)
                ? prev.threadOrder
                : [...prev.threadOrder, threadId],
              threadTurns: { ...prev.threadTurns, [threadId]: err.threadTurnsUsed },
              chatsAllowedToday: Number(err.chatsAllowedToday ?? prev.chatsAllowedToday),
            }));
          }
          return;
        }
        if (
          res.status === 429 &&
          (err?.code === 'QUOTA_EXCEEDED' ||
            err?.code === 'GLOBAL_CAP' ||
            err?.code === 'ATTACHMENT_LIMIT')
        ) {
          const limitMsgs: EverydayThread['messages'] = [
            ...baseHistory,
            userMsg,
            {
              role: 'assistant',
              content:
                err?.error ||
                "You've reached today's free limit. Limits reset at midnight IST, or upgrade for expanded access.",
              limitNotice: true,
            },
          ];
          setMessages(limitMsgs);
          const nextThread: EverydayThread = {
            id: threadId,
            title: threadTitle || 'Daily Limit',
            mode: usedMode,
            pinned: existingThread?.pinned,
            messages: limitMsgs,
            updatedAt: new Date().toISOString(),
          };
          saveThreadsLocal([nextThread, ...threads.filter((t) => t.id !== threadId)]);
          return;
        }
        setMessages(baseHistory);
        setErrorMsg(err?.error || 'Tellver could not respond right now.');
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let reply = '';
      let sources: Array<{ title: string; uri: string }> = [];
      let followUps: string[] = [];
      let cached = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const blocks = buf.split('\n\n');
        buf = blocks.pop() || '';

        for (const block of blocks) {
          let evt = 'message';
          let dataStr = '';
          for (const ln of block.split('\n')) {
            if (ln.startsWith('event:')) evt = ln.slice(6).trim();
            if (ln.startsWith('data:')) dataStr += ln.slice(5).trim();
          }
          if (!dataStr) continue;
          try {
            const p = JSON.parse(dataStr);
            if (
              p.activePlan === 'go' ||
              p.activePlan === 'pro' ||
              p.activePlan === 'shop_pass' ||
              p.activePlan === 'shop_pro_pass' ||
              p.activePlan === 'free'
            ) {
              setActivePlan(p.activePlan);
            }
            if (evt === 'meta' && p.cached) cached = true;
            if (evt === 'delta' && p.text) {
              reply += p.text;
              setMessages([
                ...baseHistory,
                userMsg,
                { role: 'assistant', content: reply, sources, cached },
              ]);
            } else if (evt === 'sources' && Array.isArray(p.sources)) {
              sources = p.sources;
            } else if (evt === 'done') {
              if (Array.isArray(p.followUps)) followUps = p.followUps;
              if (typeof p.threadTurnsUsed === 'number') {
                setFreeUsageMeta((prev) => ({
                  ...prev,
                  threadOrder: prev.threadOrder.includes(threadId)
                    ? prev.threadOrder
                    : [...prev.threadOrder, threadId],
                  threadTurns: { ...prev.threadTurns, [threadId]: p.threadTurnsUsed },
                  chatsAllowedToday: Number(p.chatsAllowedToday ?? prev.chatsAllowedToday),
                }));
              }
            }
          } catch {}
        }
      }

      const finalMsgs: EverydayThread['messages'] = [
        ...baseHistory,
        userMsg,
        {
          role: 'assistant',
          content: reply || 'Sorry, I could not generate a clear answer right now.',
          sources,
          followUps,
          cached,
        },
      ];
      setMessages(finalMsgs);

      const savedThread: EverydayThread = {
        id: threadId,
        title: threadTitle,
        mode: usedMode,
        pinned: existingThread?.pinned,
        messages: finalMsgs,
        updatedAt: new Date().toISOString(),
      };
      saveThreadsLocal([savedThread, ...threads.filter((t) => t.id !== threadId)]);
      syncThreadToCloud(savedThread);
      setTimeout(() => {
        fetch('/api/kai-ai/memory')
          .then((r) => (r.ok ? r.json() : null))
          .then((m) => {
            if (Array.isArray(m?.facts)) setMemoryCount(m.facts.length);
          })
          .catch(() => {});
      }, 2200);
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        setErrorMsg('Network issue — please check your internet and try again.');
        setMessages(baseHistory);
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const handleNewChat = () => {
    handleStop();
    stopSpeaking();
    setActiveThreadId(null);
    setMessages([]);
    setInput('');
    setAttachments([]);
    setImageMode(false);
    setEditingMsgIdx(null);
    setReportedIdx({});
    setErrorMsg('');
  };

  const handleReportMessage = async (idx: number, content: string) => {
    setReportedIdx((p) => ({ ...p, [idx]: true }));
    await fetch('/api/kai-ai/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        threadId: activeThreadId,
        messageContent: content,
        reason: 'user_flagged_response',
      }),
    }).catch(() => {});
  };

  const activeLangMeta = LANG_OPTIONS.find((l) => l.id === selectedLang) || LANG_OPTIONS[0];
  const activeModeMeta = MODE_OPTIONS.find((m) => m.id === mode) || MODE_OPTIONS[0];

  const renderComposer = () => (
    <div className="w-full max-w-[680px] mx-auto space-y-2">
      {errorMsg && <p className="text-xs text-rose-500 font-medium text-center">{errorMsg}</p>}
      <div
        style={
          isLight
            ? { backgroundColor: '#FFFFFF', borderColor: '#E4E4E7', color: '#09090B' }
            : { backgroundColor: '#19191C', borderColor: 'rgba(255,255,255,0.09)', color: '#FAFAFA' }
        }
        className={`rounded-[22px] border transition-colors ${
          isLight
            ? 'bg-white border-zinc-200 focus-within:border-zinc-400 shadow-[0_2px_14px_rgba(0,0,0,0.04)]'
            : 'bg-[#19191C] border-white/[0.09] focus-within:border-white/[0.22]'
        }`}
      >
        {(attachments.length > 0 || imageMode) && (
          <div className="flex flex-wrap gap-1.5 px-3.5 pt-2.5 pb-1">
            {imageMode && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                  isLight ? 'bg-zinc-900 border-zinc-900 text-white' : 'bg-white border-white text-zinc-950'
                }`}
              >
                <ImageIcon className="w-3 h-3" />
                <span>Create Image</span>
                <button type="button" onClick={() => setImageMode(false)} className="cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {attachments.map((att, i) => (
              <span
                key={`${att.name}-${i}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border ${
                  isLight ? 'bg-zinc-50 border-zinc-200 text-zinc-800' : 'bg-white/[0.06] border-white/10 text-zinc-100'
                }`}
              >
                <FileText className="w-3 h-3" />
                <span className="max-w-[150px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((p) => p.filter((_, idx) => idx !== i))}
                  className="hover:opacity-75 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {attachments.length > 0 && !imageMode && !streaming && (
          <div className="flex flex-wrap gap-1.5 px-3.5 pb-1.5">
            {[
              { label: 'Solve Question', prompt: 'Solve the question shown in this file/photo cleanly.' },
              { label: 'Explain Bill / Notice', prompt: 'Explain this bill, letter, or notice simply with important dates and amounts first.' },
              { label: 'Translate to Hindi / Hinglish', prompt: 'Translate and explain the main points from this attachment in simple Hinglish.' },
              { label: 'Key Summary', prompt: 'Summarize the key points from this attachment.' },
            ].map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={() => void sendMessage(pill.prompt, 'photo', undefined, true)}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium border transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        )}

        <div className="px-4 pt-3 pb-1">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 136)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={
              transcribing
                ? 'Catching your words...'
                : listening
                  ? 'Listening — speak clearly...'
                  : imageMode
                    ? 'Describe the image to create...'
                    : 'Ask anything...'
            }
            className={`w-full bg-transparent text-[15.5px] focus:outline-none resize-none max-h-36 leading-relaxed ${
              isLight ? 'text-zinc-950 placeholder:text-zinc-400' : 'text-zinc-100 placeholder:text-zinc-500'
            }`}
          />
        </div>

        {/* Quiet Bottom Toolbar Inside Input Box */}
        <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Add photo, PDF, Word, Excel, or CSV"
              aria-label="Add photo or document"
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isLight
                  ? 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                  : 'text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100'
              }`}
            >
              <Plus className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              title="Snap photo"
              aria-label="Snap photo with camera"
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isLight
                  ? 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                  : 'text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100'
              }`}
            >
              <Camera className="w-[17px] h-[17px]" />
            </button>

            {/* Single Clean Lang Dropdown (Replaces Cramped Multi-Pill Bar) */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                aria-label="Select reply language"
                className={`h-7 px-2.5 rounded-full text-[12px] font-medium border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200/80 text-zinc-700'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-zinc-300'
                }`}
              >
                <span className="opacity-65">Lang:</span>
                <span>{activeLangMeta.shortLabel}</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>

              {langMenuOpen && (
                <div
                  className={`absolute left-0 bottom-9 z-30 min-w-[170px] rounded-xl border p-1 shadow-xl ${
                    isLight
                      ? 'bg-white border-zinc-200 text-zinc-900'
                      : 'bg-[#19191C] border-white/10 text-zinc-100'
                  }`}
                >
                  {LANG_OPTIONS.map((opt) => {
                    const active = selectedLang === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedLang(opt.id);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-[12.5px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          active
                            ? isLight
                              ? 'bg-zinc-100 font-medium text-zinc-950'
                              : 'bg-white/[0.09] font-medium text-white'
                            : isLight
                              ? 'hover:bg-zinc-50 text-zinc-700'
                              : 'hover:bg-white/[0.05] text-zinc-300'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-blue-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => toggleVoiceInput()}
              disabled={transcribing}
              title={listening ? 'Listening — tap when done' : 'Speak'}
              aria-label={listening ? 'Listening — tap to finish voice input' : 'Speak'}
              style={
                listening
                  ? {
                      boxShadow: `0 0 ${14 + Math.round(voiceLevel * 18)}px rgba(16, 185, 129, 0.85)`,
                    }
                  : undefined
              }
              className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:opacity-60 ${
                listening
                  ? 'bg-emerald-500 text-white ring-2 ring-emerald-300/80'
                  : transcribing
                    ? isLight
                      ? 'bg-zinc-200 text-zinc-700'
                      : 'bg-white/15 text-emerald-300'
                    : isLight
                      ? 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                      : 'text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100'
              }`}
            >
              {listening && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full bg-emerald-400/50 animate-ping"
                />
              )}
              {transcribing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mic className="relative z-10 w-[17px] h-[17px]" />
              )}
            </button>

            {streaming ? (
              <button
                type="button"
                onClick={handleStop}
                title="Stop"
                aria-label="Stop response"
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  isLight ? 'bg-zinc-900 hover:bg-zinc-800 text-white' : 'bg-white hover:bg-zinc-200 text-zinc-950'
                }`}
              >
                <Square className="w-3 h-3 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={!input.trim() && attachments.length === 0}
                title="Send"
                aria-label="Send message"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-25 ${
                  isLight
                    ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                    : 'bg-white hover:bg-zinc-200 text-zinc-950'
                }`}
              >
                <ArrowUp className="w-4 h-4 stroke-[2.25]" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderQuickChips = () => (
    <div className="w-full max-w-[680px] mx-auto flex flex-wrap items-center justify-center gap-2">
      {QUICK_CHIPS.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              if (item.openPhoto) {
                setImageMode(false);
                setMode('photo');
              } else if (item.openImage) {
                if (activePlan === 'free') {
                  setImageMode(false);
                  setQuotaModalOpen(true);
                  return;
                }
                setImageMode(true);
                inputRef.current?.focus();
              } else {
                sendMessage(item.prompt, item.mode);
              }
            }}
            className={`px-3.5 py-2 rounded-full border text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-zinc-100 border-zinc-200/90 text-zinc-700'
                : 'bg-[#19191C] hover:bg-white/[0.07] border-white/[0.08] text-zinc-300'
            }`}
          >
            <Icon className="w-3.5 h-3.5 opacity-75 shrink-0" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );

  if (!mounted || authLoading) {
    return (
      <div
        data-ka-chat-root="true"
        data-ka-light={isLight ? 'true' : undefined}
        style={
          isLight
            ? { backgroundColor: '#FAFAF9', color: '#09090B' }
            : { backgroundColor: '#111113', color: '#FAFAFA' }
        }
        className="h-[100dvh] w-full flex items-center justify-center font-sans"
      >
        <div className="inline-flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center ${
              isLight ? 'bg-zinc-900' : 'bg-[#19191C] border border-white/10'
            }`}
          >
            <KaiBrandEmblem size="sm" isLight={false} className="w-4 h-4" />
          </div>
          <span className="text-[20px] font-medium tracking-tight">Tellver</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <KaAiAuthGate isLight={isLight} onToggleTheme={toggleTheme} />;
  }

  const userDisplayName =
    profile?.display_name ||
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    undefined;
  const userFirstName = userDisplayName?.trim().split(/\s+/)[0] || undefined;
  const homeGreeting = getPersonalGreeting(mode, userFirstName);

  return (
    <div
      data-ka-chat-root="true"
      data-ka-light={isLight ? 'true' : undefined}
      style={
        isLight
          ? { backgroundColor: '#FAFAF9', color: '#09090B' }
          : { backgroundColor: '#111113', color: '#FAFAFA' }
      }
      className={`h-[100dvh] w-full overflow-hidden flex font-sans ${
        isLight ? 'bg-[#FAFAF9] text-zinc-950' : 'bg-[#111113] text-zinc-100'
      }`}
    >
      {sidebarOpen && (
        <KaAiEverydaySidebar
          threads={threads}
          activeThreadId={activeThreadId}
          activePlan={activePlan}
          isLight={isLight}
          userName={userDisplayName}
          userEmail={user.email}
          onNewChat={handleNewChat}
          onSelectThread={(t) => {
            handleStop();
            stopSpeaking();
            setActiveThreadId(t.id);
            setMode(t.mode);
            setMessages(t.messages);
            setImageMode(false);
            setEditingMsgIdx(null);
            setReportedIdx({});
          }}
          onRenameThread={(id, nextTitle) => {
            const next = threads.map((t) => (t.id === id ? { ...t, title: nextTitle } : t));
            saveThreadsLocal(next);
            void fetch('/api/kai-ai/threads', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id, title: nextTitle }),
            }).catch(() => {});
          }}
          onTogglePinThread={(id) => {
            const target = threads.find((t) => t.id === id);
            const nextPinned = !target?.pinned;
            const next = threads.map((t) => (t.id === id ? { ...t, pinned: nextPinned } : t));
            saveThreadsLocal(next);
            void fetch('/api/kai-ai/threads', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id, pinned: nextPinned }),
            }).catch(() => {});
          }}
          onDeleteThread={(id) => {
            saveThreadsLocal(threads.filter((x) => x.id !== id));
            if (activeThreadId === id) handleNewChat();
            void fetch(`/api/kai-ai/threads?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenUpgrade={() => setQuotaModalOpen(true)}
          onCloseSidebar={() => setSidebarOpen(false)}
          onSignOut={() => {
            handleStop();
            stopSpeaking();
            void signOut();
          }}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Whisper-Quiet Header (Zero Duplicate Mode Bars or Loud Gradients) */}
        <header
          style={
            isLight
              ? { backgroundColor: 'rgba(250,250,249,0.88)', color: '#09090B' }
              : { backgroundColor: 'rgba(17,17,19,0.88)', color: '#FAFAFA' }
          }
          className="backdrop-blur-md shrink-0"
        >
          <div className="relative h-[54px] px-3.5 sm:px-6 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
                className={`${
                  sidebarOpen ? 'md:hidden' : ''
                } w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                  isLight ? 'text-zinc-600 hover:bg-zinc-200/70' : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <PanelLeft className="w-[18px] h-[18px]" />
              </button>

              {/* Desktop Quiet Brand Label (no dropdown clutter on laptop; modes live in top-center dock) */}
              <div
                className={`hidden md:inline-flex h-8 px-2 rounded-lg text-[14px] font-medium items-center gap-2 ${
                  isLight ? 'text-zinc-900' : 'text-zinc-100'
                }`}
              >
                {!sidebarOpen && (
                  <span
                    className={`w-5 h-5 rounded-md inline-flex items-center justify-center ${
                      isLight ? 'bg-zinc-900' : 'bg-[#19191C] border border-white/10'
                    }`}
                  >
                    <KaiBrandEmblem size="sm" isLight={false} className="w-3 h-3" />
                  </span>
                )}
                <span>Tellver T1</span>
              </div>

              {/* Mobile Only Clean Mode Dropdown (`Tellver T1 · Ask ▾`) */}
              <div className="relative md:hidden" ref={modeMenuRef}>
                <button
                  type="button"
                  onClick={() => setModeMenuOpen((v) => !v)}
                  className={`h-8 px-2.5 rounded-lg text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isLight ? 'text-zinc-900 hover:bg-zinc-200/60' : 'text-zinc-100 hover:bg-white/[0.06]'
                  }`}
                >
                  <span>Tellver T1</span>
                  <span className="opacity-35">·</span>
                  <span className={isLight ? 'text-zinc-600' : 'text-zinc-400'}>
                    {activeModeMeta.shortLabel}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-55" />
                </button>

                {modeMenuOpen && (
                  <div
                    className={`absolute left-0 top-10 z-40 w-[264px] rounded-xl border p-1.5 shadow-xl ${
                      isLight
                        ? 'bg-white border-zinc-200 text-zinc-900'
                        : 'bg-[#19191C] border-white/10 text-zinc-100'
                    }`}
                  >
                    <div className={`px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-wider ${isLight ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      Switch Focus
                    </div>
                    {MODE_OPTIONS.map((m) => {
                      const active = mode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setMode(m.id);
                            setImageMode(false);
                            setErrorMsg('');
                            setModeMenuOpen(false);
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg text-left flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                            active
                              ? isLight
                                ? 'bg-zinc-100 text-zinc-950'
                                : 'bg-white/[0.08] text-white'
                              : isLight
                                ? 'hover:bg-zinc-50 text-zinc-700'
                                : 'hover:bg-white/[0.04] text-zinc-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium">{m.label}</div>
                            <div className={`text-[11px] truncate ${isLight ? 'text-zinc-500' : 'text-zinc-500'}`}>
                              {m.desc}
                            </div>
                          </div>
                          {active && <Check className="w-3.5 h-3.5 mt-0.5 text-blue-500 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Laptop / Desktop Only Minimal Precision Top-Center Dock */}
            <nav
              aria-label="Tellver modes dock"
              className={`hidden md:flex md:absolute md:left-1/2 md:-translate-x-1/2 items-center gap-0.5 p-1 rounded-full border backdrop-blur-xl transition-all ${
                isLight
                  ? 'bg-white/95 border-zinc-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]'
                  : 'bg-[#161619]/95 border-white/[0.08] shadow-[0_8px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.06)]'
              }`}
            >
              {MODE_OPTIONS.map((m) => {
                const active = mode === m.id;
                const Icon =
                  m.id === 'study'
                    ? BookOpen
                    : m.id === 'photo'
                      ? Camera
                      : m.id === 'write'
                        ? FileEdit
                        : MessageCircle;
                return (
                  <button
                    key={m.id}
                    type="button"
                    title={m.desc}
                    onClick={() => {
                      setMode(m.id);
                      setImageMode(false);
                      setErrorMsg('');
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap ${
                      active
                        ? isLight
                          ? 'bg-zinc-900 text-white shadow-xs'
                          : 'bg-[#26262B] text-white border border-white/[0.10] shadow-[0_2px_8px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : isLight
                          ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80 border border-transparent'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                        active ? 'opacity-100' : 'opacity-65'
                      }`}
                    />
                    <span>{m.shortLabel}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.9)]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="View or edit what Tellver remembers"
                className={`h-8 px-2.5 rounded-full text-[12px] font-medium border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                    : 'bg-[#19191C] hover:bg-white/[0.07] border-white/[0.08] text-zinc-300'
                }`}
              >
                <Brain className="w-3.5 h-3.5 opacity-75" />
                <span className="hidden sm:inline">Memory</span>
                <span className="opacity-70">· {memoryCount}</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                title={isLight ? 'Switch to Dark mode' : 'Switch to Light mode'}
                aria-label={isLight ? 'Switch to Dark mode' : 'Switch to Light mode'}
                className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                    : 'bg-[#19191C] hover:bg-white/[0.07] border-white/[0.08] text-zinc-300'
                }`}
              >
                {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleNewChat}
                title="New chat"
                aria-label="New chat"
                className={`${
                  sidebarOpen ? 'md:hidden' : ''
                } w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                    : 'bg-[#19191C] hover:bg-white/[0.07] border-white/[0.08] text-zinc-300'
                }`}
              >
                <SquarePen className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <input ref={fileRef} type="file" accept={FILE_ACCEPT} multiple className="hidden" onChange={handleFilePick} />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFilePick}
        />

        {messages.length === 0 ? (
          mode === 'photo' ? (
            <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pb-8 overflow-y-auto">
              <div className="w-full max-w-[640px] space-y-5">
                <div className="text-center space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setMode('ask')}
                    className={`mb-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] border cursor-pointer transition-colors ${
                      isLight
                        ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-600'
                        : 'bg-[#19191C] hover:bg-white/[0.07] border-white/10 text-zinc-400'
                    }`}
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Back to chat</span>
                  </button>
                  <h1 className="text-[26px] sm:text-[32px] font-medium tracking-[-0.025em] leading-tight">
                    {homeGreeting.heading}
                  </h1>
                  <p className={`text-[14px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    {homeGreeting.sub}
                  </p>
                </div>

                <KaAiPhotoDropzone
                  isLight={isLight}
                  attachments={attachments}
                  note={input}
                  errorMsg={errorMsg}
                  onChangeNote={setInput}
                  onRemoveAttachment={(idx) => setAttachments((p) => p.filter((_, i) => i !== idx))}
                  onOpenCamera={() => cameraRef.current?.click()}
                  onOpenFilePicker={() => fileRef.current?.click()}
                  onDropFiles={processFiles}
                  onAnalyze={(prompt) => sendMessage(prompt, 'photo', undefined, true)}
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col px-4 sm:px-6 overflow-y-auto">
              <div className="hidden sm:flex flex-1 flex-col items-center justify-center pb-14">
                <div className="w-full max-w-[680px] space-y-6">
                  <div className="text-center space-y-2">
                    <h1 className="text-[32px] sm:text-[36px] font-medium tracking-[-0.03em] leading-[1.15]">
                      {homeGreeting.heading}
                    </h1>
                    <p className={`text-[14.5px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                      {homeGreeting.sub}
                    </p>
                  </div>

                  {renderComposer()}
                  {renderQuickChips()}
                </div>
              </div>

              <div className="flex sm:hidden flex-1 flex-col justify-between pt-4 pb-[max(14px,env(safe-area-inset-bottom))]">
                <div className="flex-1 flex flex-col items-center justify-center text-center px-3 space-y-1.5">
                  <h1 className="text-[26px] font-medium tracking-[-0.025em] leading-tight">
                    {homeGreeting.heading}
                  </h1>
                  <p className={`text-[13px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    {homeGreeting.sub}
                  </p>
                </div>

                <div className="space-y-3">
                  {renderQuickChips()}
                  {renderComposer()}
                </div>
              </div>
            </div>
          )
        ) : (
          <>
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
              <div className="max-w-[680px] mx-auto space-y-6 pb-8">
                {messages.map((msg, idx) => (
                  <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    {msg.role === 'user' ? (
                      <div className="max-w-[84%] space-y-1 flex flex-col items-end group">
                        {editingMsgIdx === idx ? (
                          <div
                            className={`w-full min-w-[260px] rounded-2xl border p-3 space-y-2 ${
                              isLight ? 'bg-zinc-50 border-zinc-300' : 'bg-[#19191C] border-white/15'
                            }`}
                          >
                            <textarea
                              rows={3}
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              className={`w-full bg-transparent text-[14.5px] focus:outline-none resize-none ${
                                isLight ? 'text-zinc-900' : 'text-white'
                              }`}
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMsgIdx(null)}
                                className="px-3 py-1 rounded-full text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!editDraft.trim()) return;
                                  void sendMessage(editDraft.trim(), mode, messages.slice(0, idx));
                                }}
                                className={`px-3.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                                  isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                                }`}
                              >
                                Save &amp; Send
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {msg.attachmentImages && msg.attachmentImages.length > 0 && (
                              <div className="flex flex-wrap justify-end gap-2 mb-1">
                                {msg.attachmentImages.map((imgAtt, imgIdx) => (
                                  <button
                                    key={`${imgAtt.name}-${imgIdx}`}
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({ src: imgAtt.thumbUrl, name: imgAtt.name })
                                    }
                                    title="Tap to view uploaded image"
                                    className={`group/thumb relative rounded-2xl overflow-hidden border shadow-sm cursor-zoom-in transition-transform hover:scale-[1.02] ${
                                      isLight ? 'border-zinc-200 bg-white' : 'border-white/15 bg-[#19191C]'
                                    }`}
                                  >
                                    <img
                                      src={imgAtt.thumbUrl}
                                      alt={imgAtt.name}
                                      className="w-36 sm:w-44 max-h-44 object-cover block"
                                    />
                                  </button>
                                ))}
                              </div>
                            )}
                            <div
                              className={`rounded-2xl border px-4 py-2.5 text-[15.5px] leading-relaxed space-y-1.5 ${
                                isLight
                                  ? 'bg-[#F1F1EF] border-zinc-200/80 text-zinc-950'
                                  : 'bg-[#222226] border-white/[0.08] text-zinc-100'
                              }`}
                            >
                              {msg.attachmentNames &&
                                msg.attachmentNames.filter(
                                  (n) => !msg.attachmentImages?.some((img) => img.name === n)
                                ).length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {msg.attachmentNames
                                      .filter((n) => !msg.attachmentImages?.some((img) => img.name === n))
                                      .map((n) => (
                                        <span
                                          key={n}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono ${
                                            isLight
                                              ? 'bg-zinc-200/80 text-zinc-700'
                                              : 'bg-black/30 text-zinc-200'
                                          }`}
                                        >
                                          <FileText className="w-3 h-3" />
                                          <span>{n}</span>
                                        </span>
                                      ))}
                                  </div>
                                )}
                              <div className="whitespace-pre-wrap">{msg.content}</div>
                            </div>
                            {!streaming && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMsgIdx(idx);
                                  setEditDraft(msg.content);
                                }}
                                title="Edit message"
                                aria-label="Edit message"
                                className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 text-[11px] text-zinc-400 hover:text-zinc-200 inline-flex items-center gap-1 px-1 transition-opacity cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="w-full flex items-start gap-0 sm:gap-3">
                        <div
                          className={`hidden sm:flex w-7 h-7 rounded-full border items-center justify-center shrink-0 mt-0.5 overflow-hidden px-0.5 ${
                            isLight ? 'bg-zinc-900 border-zinc-900' : 'bg-[#19191C] border-white/10'
                          }`}
                        >
                          <KaiBrandEmblem size="sm" className="w-4 h-4" />
                        </div>

                        <div className="flex-1 min-w-0 space-y-2.5">
                          {msg.imageDataUrl && (
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    src: msg.imageDataUrl!,
                                    name: `tellver-image-${idx}.png`,
                                  })
                                }
                                title="Tap to view full size"
                                className="block cursor-zoom-in rounded-2xl overflow-hidden border border-transparent hover:opacity-95 transition-opacity"
                              >
                                <img
                                  src={msg.imageDataUrl}
                                  alt="Generated by Tellver"
                                  className={`max-w-full sm:max-w-[380px] rounded-2xl border ${
                                    isLight ? 'border-zinc-200' : 'border-white/10'
                                  }`}
                                />
                              </button>
                              <div>
                                <a
                                  href={msg.imageDataUrl}
                                  download={`tellver-image-${idx}.png`}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                                    isLight
                                      ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-800'
                                      : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-200'
                                  }`}
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download Image</span>
                                </a>
                              </div>
                            </div>
                          )}

                          {msg.limitNotice ? (
                            <div
                              className={`rounded-2xl border p-4 space-y-3 ${
                                isLight
                                  ? 'bg-zinc-50 border-zinc-200 text-zinc-800'
                                  : 'bg-white/[0.04] border-white/15 text-zinc-200'
                              }`}
                            >
                              <p className="text-[14.5px] leading-relaxed font-medium">
                                {msg.content}
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setQuotaModalOpen(true)}
                                  className={`px-4 py-2 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-xs ${
                                    isLight
                                      ? 'bg-gradient-to-b from-zinc-800 to-zinc-950 hover:opacity-95 text-white border border-zinc-700/60'
                                      : 'bg-gradient-to-b from-zinc-200 via-zinc-100 to-zinc-300 hover:brightness-95 text-zinc-950 border border-white/50'
                                  }`}
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>Upgrade</span>
                                </button>
                                <a
                                  href={`https://wa.me/?text=${encodeURIComponent('Try Tellver — fast answers in English, Hindi & Hinglish + bill/homework reader: https://www.kollabrix.in/kai-ai')}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`px-3.5 py-2 rounded-full text-[12.5px] font-medium border inline-flex items-center gap-1.5 transition-colors ${
                                    isLight
                                      ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                                      : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-zinc-200'
                                  }`}
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                  <span>Share on WhatsApp</span>
                                </a>
                              </div>
                            </div>
                          ) : msg.content ? (
                            <KaAiEverydayMarkdown content={msg.content} isLight={isLight} />
                          ) : !msg.imageDataUrl ? (
                            <div className="flex items-center gap-2 text-xs text-zinc-400 py-1">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Thinking...</span>
                            </div>
                          ) : null}

                          {msg.choicePayload && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  exportAnswerAsPdf({
                                    title: msg.choicePayload!.title,
                                    content: msg.choicePayload!.sourceText,
                                  })
                                }
                                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  isLight
                                    ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                                    : 'bg-white hover:bg-zinc-200 text-zinc-950'
                                }`}
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>Save Answer as PDF (Free)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  exportAnswerAsPngCard({
                                    title: msg.choicePayload!.title,
                                    content: msg.choicePayload!.sourceText,
                                  })
                                }
                                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  isLight
                                    ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-800'
                                    : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-zinc-200'
                                }`}
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Save PNG Card (Free)</span>
                              </button>
                              {msg.choicePayload.topicPrompt && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleGenerateImage(
                                      msg.choicePayload!.topicPrompt,
                                      messages.slice(0, idx + 1),
                                      'Create an AI diagram / visual of this'
                                    )
                                  }
                                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                    isLight
                                      ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                                      : 'bg-amber-400/15 hover:bg-amber-400/25 border-amber-400/35 text-amber-200'
                                  }`}
                                >
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  <span>Generate AI Visual (1 Image)</span>
                                </button>
                              )}
                            </div>
                          )}

                          {msg.sources && msg.sources.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {msg.sources.map((src, sIdx) => (
                                <a
                                  key={sIdx}
                                  href={src.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`px-2.5 py-1 rounded-full text-[11.5px] border inline-flex items-center gap-1.5 transition-colors ${
                                    isLight
                                      ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                                      : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-zinc-300'
                                  }`}
                                >
                                  <Globe className="w-3 h-3 opacity-70" />
                                  <span className="max-w-[180px] truncate">{src.title}</span>
                                </a>
                              ))}
                            </div>
                          )}

                          {msg.content && !msg.limitNotice && !msg.choicePayload && (
                            <div
                              className={`relative flex items-center gap-3.5 pt-1 text-[12px] ${
                                isLight ? 'text-zinc-500' : 'text-zinc-400'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleSpeakReply(msg.content, idx)}
                                className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  isLight ? 'hover:text-zinc-900' : 'hover:text-zinc-100'
                                }`}
                              >
                                <Volume2
                                  className={`w-3.5 h-3.5 ${
                                    speakingIdx === idx ? 'animate-pulse text-emerald-500' : ''
                                  }`}
                                />
                                <span>{speakingIdx === idx ? 'Stop' : 'Listen'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(msg.content).catch(() => {});
                                  setCopiedIdx(idx);
                                  setTimeout(() => setCopiedIdx(null), 1600);
                                }}
                                className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  isLight ? 'hover:text-zinc-900' : 'hover:text-zinc-100'
                                }`}
                              >
                                {copiedIdx === idx ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedIdx === idx ? 'Copied' : 'Copy'}</span>
                              </button>

                              <a
                                href={`https://wa.me/?text=${encodeURIComponent(`${msg.content}\n\n— Tellver`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 hover:text-emerald-600 transition-colors"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>

                              {idx === messages.length - 1 && idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const prevUser = messages[idx - 1];
                                    if (prevUser?.role === 'user') {
                                      void sendMessage(prevUser.content, mode, messages.slice(0, idx - 1));
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                    isLight ? 'hover:text-zinc-900' : 'hover:text-zinc-100'
                                  }`}
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Retry</span>
                                </button>
                              )}

                              <div className="relative">
                                <button
                                  type="button"
                                  aria-label="More message actions"
                                  onClick={() => setMoreMenuIdx(moreMenuIdx === idx ? null : idx)}
                                  className={`p-1 rounded-md cursor-pointer transition-colors ${
                                    isLight ? 'hover:bg-zinc-100 hover:text-zinc-900' : 'hover:bg-white/10 hover:text-zinc-100'
                                  }`}
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>
                                {moreMenuIdx === idx && (
                                  <div
                                    className={`absolute left-0 bottom-7 z-30 min-w-[140px] rounded-xl border p-1 shadow-lg ${
                                      isLight
                                        ? 'bg-white border-zinc-200 text-zinc-800'
                                        : 'bg-[#171717] border-white/15 text-zinc-200'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setMoreMenuIdx(null);
                                        const prevQ =
                                          idx > 0 && messages[idx - 1]?.role === 'user'
                                            ? messages[idx - 1].content
                                            : 'Tellver Notes';
                                        exportAnswerAsPdf({
                                          title: prevQ.slice(0, 80),
                                          content: msg.content,
                                          sources: msg.sources,
                                        });
                                      }}
                                      className={`w-full px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-xs cursor-pointer ${
                                        isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/10'
                                      }`}
                                    >
                                      <FileText className="w-3.5 h-3.5" />
                                      <span>Save PDF</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setMoreMenuIdx(null);
                                        void handleReportMessage(idx, msg.content);
                                      }}
                                      className={`w-full px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-xs cursor-pointer ${
                                        reportedIdx[idx]
                                          ? 'text-amber-500'
                                          : isLight
                                            ? 'hover:bg-zinc-100'
                                            : 'hover:bg-white/10'
                                      }`}
                                    >
                                      <Flag className="w-3.5 h-3.5" />
                                      <span>{reportedIdx[idx] ? 'Reported' : 'Report'}</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          <KaAiAnswerCards
                            content={msg.content}
                            mode={mode}
                            hasUserAttachment={Boolean(
                              idx > 0 &&
                                messages[idx - 1]?.role === 'user' &&
                                (messages[idx - 1]?.attachmentNames?.length ||
                                  messages[idx - 1]?.attachmentImages?.length)
                            )}
                            isLight={isLight}
                            isLatest={idx === messages.length - 1}
                            streaming={streaming}
                            onSendMessage={(promptText) => void sendMessage(promptText)}
                          />

                          {idx === messages.length - 1 &&
                            msg.followUps &&
                            msg.followUps.length > 0 &&
                            !streaming && (
                              <div className="flex flex-wrap gap-1.5 pt-2">
                                {msg.followUps.map((f) => (
                                  <button
                                    key={f}
                                    type="button"
                                    onClick={() => void sendMessage(f)}
                                    className={`px-3 py-1.5 rounded-full text-[12.5px] border transition-colors cursor-pointer ${
                                      isLight
                                        ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                                        : 'bg-[#19191C] hover:bg-white/[0.07] border-white/[0.08] text-zinc-300'
                                    }`}
                                  >
                                    {f} →
                                  </button>
                                ))}
                              </div>
                            )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div
              style={isLight ? { backgroundColor: '#FAFAF9' } : { backgroundColor: '#111113' }}
              className={`px-3.5 sm:px-6 pb-[max(14px,env(safe-area-inset-bottom))] pt-2 shrink-0 ${
                isLight ? 'bg-[#FAFAF9]' : 'bg-[#111113]'
              }`}
            >
              {(() => {
                if (activePlan !== 'free' || streaming) return renderComposer();
                const ordIdx = activeThreadId ? freeUsageMeta.threadOrder.indexOf(activeThreadId) : -1;
                const activeCap =
                  ordIdx >= 0
                    ? freeUsageMeta.chatTurnCaps[ordIdx] ?? 5
                    : freeUsageMeta.chatTurnCaps[0] ?? 10;
                const serverTurns = activeThreadId ? freeUsageMeta.threadTurns[activeThreadId] ?? 0 : 0;
                const localTurns = messages.filter(
                  (m) => m.role === 'assistant' && !m.limitNotice && m.content
                ).length;
                const turnsReached = Math.max(serverTurns, localTurns) >= activeCap;
                const usedAllChatsToday =
                  freeUsageMeta.threadOrder.length >= freeUsageMeta.chatsAllowedToday;

                if (!turnsReached) return renderComposer();

                return (
                  <div
                    className={`w-full max-w-[680px] mx-auto rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isLight
                        ? 'bg-white border-zinc-200 text-zinc-800'
                        : 'bg-[#19191C] border-white/[0.08] text-zinc-200'
                    }`}
                  >
                    <p className="text-[13.5px] leading-snug">
                      {usedAllChatsToday ? (
                        <>
                          You&apos;ve finished today&apos;s free sessions. Resets at midnight IST, or upgrade to <strong>T1 Go</strong> for uninterrupted chats.
                        </>
                      ) : (
                        <>
                          This chat reached its free reply limit. Start a <strong>New Chat</strong> to keep asking, or upgrade for unlimited conversations.
                        </>
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!usedAllChatsToday && (
                        <button
                          type="button"
                          onClick={handleNewChat}
                          className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                            isLight
                              ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                              : 'bg-white hover:bg-zinc-200 text-zinc-950'
                          }`}
                        >
                          New Chat
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setQuotaModalOpen(true)}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-all ${
                          isLight
                            ? 'bg-gradient-to-b from-zinc-800 to-zinc-950 hover:opacity-95 text-white border border-zinc-700/60'
                            : 'bg-gradient-to-b from-zinc-200 via-zinc-100 to-zinc-300 hover:brightness-95 text-zinc-950 border border-white/50'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Upgrade</span>
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </>
        )}
      </div>

      <KaAiQuotaModal
        open={quotaModalOpen}
        isLight={isLight}
        activePlan={activePlan}
        initialTab={activePlan === 'go' ? 'pro' : 'go'}
        onClose={() => setQuotaModalOpen(false)}
        onPlanActivated={(plan) => setActivePlan(plan)}
      />

      <KaAiSettingsModal
        open={settingsOpen}
        isLight={isLight}
        activePlan={activePlan}
        onClose={() => {
          setSettingsOpen(false);
          fetch('/api/kai-ai/memory')
            .then((r) => (r.ok ? r.json() : null))
            .then((m) => {
              if (Array.isArray(m?.facts)) setMemoryCount(m.facts.length);
            })
            .catch(() => {});
        }}
        onOpenUpgrade={() => setQuotaModalOpen(true)}
        onAccountDeleted={() => {
          setSettingsOpen(false);
          handleNewChat();
          void signOut();
        }}
      />
      <KaAiImageLightboxModal image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  );
}
