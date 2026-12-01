'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  Camera,
  Check,
  Copy,
  Download,
  FileEdit,
  FileText,
  Flag,
  Globe,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Moon,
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
import type { EverydayMode } from '@/app/api/kai-ai/chat/route';
import type { KaiPlanId } from '@/lib/kai-ai/supabaseAdmin';
import { KaAiEverydayMarkdown } from '@/components/ka-ai/KaAiEverydayMarkdown';
import { KaAiEverydaySidebar, type EverydayThread } from '@/components/ka-ai/KaAiEverydaySidebar';
import { KaAiPhotoDropzone, type EverydayAttachment } from '@/components/ka-ai/KaAiPhotoDropzone';
import { KaAiAuthGate } from '@/components/ka-ai/KaAiAuthGate';
import { KaAiQuotaModal } from '@/components/ka-ai/KaAiQuotaModal';
import { KaAiSettingsModal } from '@/components/ka-ai/KaAiSettingsModal';

const THREADS_KEY = 'kai_ai_everyday_threads_v1';
const THEME_KEY = 'kai_ai_everyday_theme_v1';
const FILE_ACCEPT = 'image/*,.pdf,.docx,.csv,.xlsx,.xls,.txt';

const MODE_HEADINGS: Record<EverydayMode, string> = {
  ask: 'What can I help with?',
  study: 'Ask any school or exam doubt',
  photo: 'Upload any photo or file',
  write: 'Write a clean letter or message',
};

const QUICK_ROWS: Array<{
  id: string;
  label: string;
  mode: EverydayMode;
  openPhoto?: boolean;
  openImage?: boolean;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'image',
    label: 'Create an image or sticker',
    mode: 'ask',
    openImage: true,
    prompt: '',
    icon: ImageIcon,
  },
  {
    id: 'photo',
    label: 'Explain a photo, PDF, Word or Excel file',
    mode: 'photo',
    openPhoto: true,
    prompt: '',
    icon: Camera,
  },
  {
    id: 'write',
    label: 'Write a letter, KYC or message',
    mode: 'write',
    prompt: 'Write a short, polite application to the Bank Manager for KYC update.',
    icon: FileEdit,
  },
  {
    id: 'study',
    label: 'Ask in English, Hindi or Hinglish',
    mode: 'study',
    prompt: 'Class 10 Science ka Photosynthesis topic ekdam easy example ke saath samjhao.',
    icon: Lightbulb,
  },
];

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

  const [threads, setThreads] = useState<EverydayThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<EverydayThread['messages']>([]);

  const [input, setInput] = useState('');
  const [imageMode, setImageMode] = useState(false);
  const [attachments, setAttachments] = useState<EverydayAttachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [reportedIdx, setReportedIdx] = useState<Record<number, boolean>>({});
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

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);

  const threadsStorageKey = user?.id ? `${THREADS_KEY}_${user.id}` : THREADS_KEY;

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      setSidebarOpen(true);
    }
    try {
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

    fetch('/api/kai-ai/threads')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.usage?.activePlan === 'go' || data.usage?.activePlan === 'pro' || data.usage?.activePlan === 'free') {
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
    } catch {}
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

  const toggleVoiceInput = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Voice mic works best in Chrome / Android Edge browsers.');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setErrorMsg('');
    const rec = new SpeechRec();
    const lastUserText = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    rec.lang = /[\u0900-\u097F]/.test(lastUserText) ? 'hi-IN' : 'en-IN';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (ev: any) => {
      let transcript = '';
      for (let i = 0; i < ev.results.length; i++) {
        transcript += ev.results[i][0]?.transcript || '';
      }
      if (transcript.trim()) setInput(transcript.trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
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
    const maxPick = activePlan === 'pro' ? 3 : activePlan === 'go' ? 2 : 1;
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

  const handleGenerateImage = async (promptText: string, baseHistory: EverydayThread['messages']) => {
    const threadId = activeThreadId || `kai-${Date.now()}`;
    if (!activeThreadId) setActiveThreadId(threadId);
    const existingThread = threads.find((t) => t.id === threadId);
    const safeTitleBase = promptText.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
    const threadTitle =
      existingThread?.title || safeTitleBase.slice(0, 42) + (safeTitleBase.length > 42 ? '...' : '');

    const userMsg: EverydayThread['messages'][number] = { role: 'user', content: promptText };
    setMessages([...baseHistory, userMsg, { role: 'assistant', content: '' }]);
    setStreaming(true);

    try {
      const res = await fetch('/api/kai-ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptText }),
      });

      const data = await res.json().catch(() => null);
      if (data?.activePlan === 'go' || data?.activePlan === 'pro' || data?.activePlan === 'free') {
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
                'AI image creation is included in KΛI Go & Pro. Upgrade your plan to generate images.',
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
    const wantsImage = imageMode && usedAttachments.length === 0;

    if (shouldAttach) {
      setInput('');
      setAttachments([]);
      setImageMode(false);
    }
    setErrorMsg('');
    setEditingMsgIdx(null);
    stopSpeaking();

    if (wantsImage) {
      await handleGenerateImage(text, baseHistory);
      return;
    }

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
          lang: 'auto',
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
        if (err?.activePlan === 'go' || err?.activePlan === 'pro' || err?.activePlan === 'free') {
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
        setErrorMsg(err?.error || 'KΛI AI could not respond right now.');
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
            if (p.activePlan === 'go' || p.activePlan === 'pro' || p.activePlan === 'free') {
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

  const renderComposer = () => (
    <div className="w-full max-w-[700px] mx-auto space-y-2">
      {errorMsg && <p className="text-xs text-rose-500 font-medium text-center">{errorMsg}</p>}
      <div
        style={
          isLight
            ? { backgroundColor: '#F4F4F5', borderColor: '#E4E4E7', color: '#111827' }
            : { backgroundColor: '#1E1E22', borderColor: 'rgba(255,255,255,0.10)', color: '#F4F4F5' }
        }
        className={`rounded-[28px] border px-2.5 py-1.5 transition-all ${
          isLight
            ? 'bg-[#F4F4F5] border-zinc-200 focus-within:border-zinc-400 focus-within:bg-white shadow-xs'
            : 'bg-[#1E1E22] border-white/[0.1] focus-within:border-white/25'
        }`}
      >
        {(attachments.length > 0 || imageMode) && (
          <div className="flex flex-wrap gap-1.5 px-2.5 pt-1.5 pb-1">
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
                  isLight ? 'bg-white border-zinc-200 text-zinc-800' : 'bg-white/[0.08] border-white/15 text-zinc-100'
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
          <div className="flex flex-wrap gap-1.5 px-2.5 pb-1.5">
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
                    ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                    : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-zinc-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-end gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Add photo, PDF, Word, Excel, or CSV"
            aria-label="Add photo or document"
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isLight
                ? 'text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-950'
                : 'text-zinc-300 hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <Plus className="w-5 h-5" />
          </button>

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
            placeholder={imageMode ? 'Describe the image to create...' : 'Ask KΛI'}
            className={`flex-1 bg-transparent py-2 text-[15.5px] focus:outline-none resize-none max-h-36 leading-relaxed ${
              isLight ? 'text-zinc-900 placeholder:text-zinc-500' : 'text-zinc-100 placeholder:text-zinc-400'
            }`}
          />

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={listening ? 'Stop voice input' : 'Speak'}
              aria-label={listening ? 'Stop voice input' : 'Speak'}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                listening
                  ? 'bg-rose-500 text-white animate-pulse'
                  : isLight
                    ? 'text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-950'
                    : 'text-zinc-300 hover:bg-white/[0.1] hover:text-white'
              }`}
            >
              {listening ? <MicOff className="w-[18px] h-[18px]" /> : <Mic className="w-[18px] h-[18px]" />}
            </button>

            {streaming ? (
              <button
                type="button"
                onClick={handleStop}
                title="Stop"
                aria-label="Stop response"
                className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  isLight ? 'bg-zinc-900 hover:bg-zinc-800 text-white' : 'bg-white hover:bg-zinc-200 text-zinc-950'
                }`}
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={!input.trim() && attachments.length === 0}
                title="Send"
                aria-label="Send message"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:opacity-25 ${
                  isLight ? 'bg-zinc-900 hover:bg-zinc-800 text-white' : 'bg-white hover:bg-zinc-200 text-zinc-950'
                }`}
              >
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderQuickRows = () => (
    <div className="w-full max-w-[700px] mx-auto space-y-0.5">
      {QUICK_ROWS.map((item) => {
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
            className={`w-full px-2 py-2.5 rounded-xl flex items-center gap-3 text-left text-[15px] transition-colors cursor-pointer ${
              isLight ? 'text-zinc-700 hover:bg-zinc-100' : 'text-zinc-200 hover:bg-white/[0.06]'
            }`}
          >
            <Icon className={`w-[18px] h-[18px] shrink-0 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`} />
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
        className={`h-[100dvh] w-full flex items-center justify-center font-sans ${
          isLight ? 'bg-white text-zinc-900' : 'bg-black text-white'
        }`}
      >
        <div className="inline-flex items-center gap-2.5">
          <span className="text-[28px] font-semibold tracking-tight">KΛI</span>
          <span
            aria-hidden="true"
            className={`inline-block w-5 h-5 rounded-full animate-pulse ${
              isLight ? 'bg-zinc-950' : 'bg-white'
            }`}
          />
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

  return (
    <div
      data-ka-chat-root="true"
      data-ka-light={isLight ? 'true' : undefined}
      style={
        isLight
          ? { backgroundColor: '#FFFFFF', color: '#111827' }
          : { backgroundColor: '#000000', color: '#F4F4F5' }
      }
      className={`h-[100dvh] w-full overflow-hidden flex font-sans ${
        isLight ? 'bg-white text-zinc-900' : 'bg-black text-zinc-100'
      }`}
    >
      {sidebarOpen && (
        <KaAiEverydaySidebar
          threads={threads}
          activeThreadId={activeThreadId}
          activeMode={mode}
          isLight={isLight}
          userName={userDisplayName}
          userEmail={user.email}
          onNewChat={handleNewChat}
          onSelectMode={(m) => {
            setActiveThreadId(null);
            setMessages([]);
            setImageMode(false);
            setMode(m);
            setErrorMsg('');
          }}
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
          onCloseSidebar={() => setSidebarOpen(false)}
          onSignOut={() => {
            handleStop();
            stopSpeaking();
            void signOut();
          }}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full">
        <header
          style={
            isLight
              ? { backgroundColor: '#FFFFFF', color: '#111827' }
              : { backgroundColor: '#000000', color: '#F4F4F5' }
          }
          className={`h-[56px] px-3.5 sm:px-6 flex items-center justify-between gap-2 shrink-0 ${
            isLight ? 'bg-white' : 'bg-black'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className={`${
                sidebarOpen ? 'md:hidden' : ''
              } w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                isLight
                  ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800'
                  : 'bg-white/[0.09] hover:bg-white/[0.15] text-zinc-100'
              }`}
            >
              <span className="flex flex-col gap-1 w-4" aria-hidden="true">
                <span className="h-[1.8px] w-4 rounded-full bg-current" />
                <span className="h-[1.8px] w-2.5 rounded-full bg-current" />
              </span>
            </button>

            <Link
              href="/ka-ai"
              className={`${sidebarOpen ? 'md:hidden' : ''} inline-flex items-center gap-2 px-1`}
            >
              <span className={`inline-flex items-center justify-center rounded-xl px-1.5 py-1 ${isLight ? 'bg-zinc-900' : 'bg-white/[0.06] border border-white/10'}`}>
                <KaiBrandEmblem size="sm" />
              </span>
              <span className="font-semibold text-[15px] tracking-tight">KΛI</span>
            </Link>

            {activePlan === 'free' ? (
              <button
                type="button"
                onClick={() => setQuotaModalOpen(true)}
                className={`px-3 py-1 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-all ${
                  isLight
                    ? 'bg-gradient-to-b from-zinc-800 to-zinc-950 hover:opacity-95 text-white border border-zinc-700/60 shadow-xs'
                    : 'bg-gradient-to-b from-zinc-200 via-zinc-100 to-zinc-300 hover:brightness-95 text-zinc-950 border border-white/50 shadow-xs'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Upgrade</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setQuotaModalOpen(true)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide cursor-pointer border ${
                  isLight
                    ? 'bg-zinc-100 text-zinc-900 border-zinc-300'
                    : 'bg-white/[0.08] text-zinc-100 border-white/20'
                }`}
              >
                {activePlan}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              title={isLight ? 'Switch to Dark mode' : 'Switch to Light mode'}
              aria-label={isLight ? 'Switch to Dark mode' : 'Switch to Light mode'}
              className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                isLight
                  ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                  : 'bg-white/[0.09] hover:bg-white/[0.15] text-zinc-200'
              }`}
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              title="New Chat"
              aria-label="New Chat"
              className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                isLight
                  ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                  : 'bg-white/[0.09] hover:bg-white/[0.15] text-zinc-200'
              }`}
            >
              <SquarePen className="w-4 h-4" />
            </button>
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
              <div className="w-full max-w-[680px] space-y-5">
                <div className="text-center space-y-1.5">
                  <h1 className="text-[24px] sm:text-[30px] font-semibold tracking-tight leading-snug">
                    {MODE_HEADINGS.photo}
                  </h1>
                  <p className={`text-[13.5px] sm:text-[14px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    Ask in English, Hindi, or Hinglish — answers match your language automatically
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
              <div className="hidden sm:flex flex-1 flex-col items-center justify-center pb-12">
                <div className="w-full max-w-[700px] space-y-5">
                  <div className="text-center space-y-1.5">
                    <h1 className="text-[30px] font-semibold tracking-tight leading-snug">
                      {MODE_HEADINGS[mode]}
                    </h1>
                    <p className={`text-[14px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                      Type, speak, paste a link, or upload a file in English, Hindi, or Hinglish
                    </p>
                  </div>

                  {renderComposer()}
                  {renderQuickRows()}
                </div>
              </div>

              <div className="flex sm:hidden flex-1 flex-col justify-between pt-4 pb-[max(14px,env(safe-area-inset-bottom))]">
                <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
                  <h1 className="text-[24px] font-semibold tracking-tight leading-snug">
                    {MODE_HEADINGS[mode]}
                  </h1>
                </div>

                <div className="space-y-3">
                  {renderQuickRows()}
                  {renderComposer()}
                </div>
              </div>
            </div>
          )
        ) : (
          <>
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
              <div className="max-w-[700px] mx-auto space-y-6 pb-8">
                {messages.map((msg, idx) => (
                  <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    {msg.role === 'user' ? (
                      <div className="max-w-[84%] space-y-1 flex flex-col items-end group">
                        {editingMsgIdx === idx ? (
                          <div
                            className={`w-full min-w-[260px] rounded-2xl border p-3 space-y-2 ${
                              isLight ? 'bg-zinc-50 border-zinc-300' : 'bg-zinc-900 border-white/15'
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
                            <div
                              className={`rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed space-y-1.5 ${
                                isLight ? 'bg-zinc-100 text-zinc-900' : 'bg-[#27272A] text-zinc-100'
                              }`}
                            >
                              {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {msg.attachmentNames.map((n) => (
                                    <span
                                      key={n}
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono ${
                                        isLight ? 'bg-zinc-200/80 text-zinc-700' : 'bg-black/30 text-zinc-200'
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
                      <div className="w-full flex items-start gap-3">
                        <div
                          className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 mt-0.5 overflow-hidden px-0.5 ${
                            isLight ? 'bg-zinc-900 border-zinc-900' : 'bg-zinc-900 border-white/15'
                          }`}
                        >
                          <KaiBrandEmblem size="sm" className="w-6 h-3.5" />
                        </div>

                        <div className="flex-1 min-w-0 space-y-2.5">
                          {msg.imageDataUrl && (
                            <div className="space-y-2">
                              <img
                                src={msg.imageDataUrl}
                                alt="Generated by KΛI"
                                className={`max-w-full sm:max-w-[380px] rounded-2xl border ${
                                  isLight ? 'border-zinc-200' : 'border-white/10'
                                }`}
                              />
                              <div>
                                <a
                                  href={msg.imageDataUrl}
                                  download={`kai-ai-image-${idx}.png`}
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
                                  href={`https://wa.me/?text=${encodeURIComponent('Try KΛI — fast answers in English, Hindi & Hinglish + bill/homework reader: https://www.kollabrix.in/kai-ai')}`}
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

                          {msg.content && !msg.limitNotice && (
                            <div
                              className={`flex flex-wrap items-center gap-3.5 pt-1 text-[12px] ${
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
                                href={`https://wa.me/?text=${encodeURIComponent(`${msg.content}\n\n— KAI AI`)}`}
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

                              <button
                                type="button"
                                onClick={() => void handleReportMessage(idx, msg.content)}
                                className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  reportedIdx[idx]
                                    ? 'text-amber-500'
                                    : isLight
                                      ? 'hover:text-zinc-900'
                                      : 'hover:text-zinc-100'
                                }`}
                              >
                                <Flag className="w-3 h-3" />
                                <span>{reportedIdx[idx] ? 'Reported' : 'Report'}</span>
                              </button>
                            </div>
                          )}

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
                                        : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-zinc-300'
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
              style={isLight ? { backgroundColor: '#FFFFFF' } : { backgroundColor: '#000000' }}
              className={`px-3.5 sm:px-6 pb-[max(14px,env(safe-area-inset-bottom))] pt-2 shrink-0 ${
                isLight ? 'bg-white' : 'bg-black'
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
                    className={`w-full max-w-[700px] mx-auto rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isLight
                        ? 'bg-zinc-50 border-zinc-200 text-zinc-800'
                        : 'bg-white/[0.04] border-white/10 text-zinc-200'
                    }`}
                  >
                    <p className="text-[13.5px] leading-snug">
                      {usedAllChatsToday ? (
                        <>
                          You&apos;ve finished today&apos;s free sessions. Resets at midnight IST, or upgrade to <strong>KΛI Go</strong> for uninterrupted chats.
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
        onClose={() => setSettingsOpen(false)}
        onOpenUpgrade={() => setQuotaModalOpen(true)}
        onAccountDeleted={() => {
          setSettingsOpen(false);
          handleNewChat();
          void signOut();
        }}
      />
    </div>
  );
}
