'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  Camera,
  Check,
  Copy,
  FileEdit,
  FileText,
  Globe,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Moon,
  Plus,
  RotateCcw,
  Share2,
  Square,
  SquarePen,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { KaBrandEmblem } from '@/components/brands/KaBrandSuite';
import { useAuth } from '@/components/auth/AuthProvider';
import type { EverydayMode } from '@/app/api/kai-ai/chat/route';
import { KaAiEverydayMarkdown } from '@/components/ka-ai/KaAiEverydayMarkdown';
import { KaAiEverydaySidebar, type EverydayThread } from '@/components/ka-ai/KaAiEverydaySidebar';
import { KaAiPhotoDropzone, type EverydayAttachment } from '@/components/ka-ai/KaAiPhotoDropzone';
import { KaAiAuthGate } from '@/components/ka-ai/KaAiAuthGate';

const THREADS_KEY = 'kai_ai_everyday_threads_v1';
const THEME_KEY = 'kai_ai_everyday_theme_v1';

const MODE_HEADINGS: Record<EverydayMode, string> = {
  ask: 'What can I help with?',
  study: 'Ask any school or exam doubt',
  photo: 'Understand any photo or paper',
  write: 'Write a clean letter or message',
};

const QUICK_ROWS: Array<{
  id: string;
  label: string;
  mode: EverydayMode;
  openPhoto?: boolean;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'photo',
    label: 'Explain a photo, bill or paper',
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
  const [attachments, setAttachments] = useState<EverydayAttachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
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

  useEffect(() => {
    if (!user?.id) {
      setThreads([]);
      setActiveThreadId(null);
      setMessages([]);
      return;
    }
    try {
      const raw = localStorage.getItem(threadsStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setThreads(parsed);
      } else {
        setThreads([]);
      }
    } catch {}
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

  const persistThreads = (next: EverydayThread[]) => {
    setThreads(next);
    try {
      localStorage.setItem(threadsStorageKey, JSON.stringify(next.slice(0, 30)));
    } catch {}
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

  const processFiles = async (files: File[]) => {
    if (!files.length) return;
    setErrorMsg('');
    const picked: EverydayAttachment[] = [];
    for (const f of files.slice(0, 3)) {
      if (f.size > 4 * 1024 * 1024) {
        setErrorMsg(`"${f.name}" is over 4MB.`);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(f);
      });
      const idx = dataUrl.indexOf(',');
      const base64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
      const mimeType = f.type || 'image/jpeg';
      picked.push({
        name: f.name,
        mimeType,
        base64,
        previewUrl: mimeType.startsWith('image/') ? dataUrl : undefined,
      });
    }
    if (picked.length > 0) {
      setAttachments((prev) => [...prev, ...picked].slice(0, 3));
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await processFiles(Array.from(e.target.files || []));
    if (fileRef.current) fileRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';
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

    if (shouldAttach) {
      setInput('');
      setAttachments([]);
    }
    setErrorMsg('');
    stopSpeaking();

    const baseHistory = historyOverride ?? messages;
    const promptDisplay = text || `Explain uploaded photo/file: ${usedAttachments.map((a) => a.name).join(', ')}`;
    const safeTitleBase =
      promptDisplay.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim() || 'Photo chat';
    const threadId = activeThreadId || `kai-${Date.now()}`;
    if (!activeThreadId) setActiveThreadId(threadId);
    const threadTitle =
      threads.find((t) => t.id === threadId)?.title ||
      safeTitleBase.slice(0, 42) + (safeTitleBase.length > 42 ? '...' : '');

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
          mode: usedMode,
          lang: 'auto',
          userMessage: promptDisplay,
          messages: baseHistory,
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
        if (res.status === 401) {
          setMessages(baseHistory);
          await signOut();
          return;
        }
        setErrorMsg(err?.error || 'KAI AI could not respond right now.');
        setMessages(baseHistory);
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
            } else if (evt === 'done' && Array.isArray(p.followUps)) {
              followUps = p.followUps;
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
        messages: finalMsgs,
        updatedAt: new Date().toISOString(),
      };
      persistThreads([savedThread, ...threads.filter((t) => t.id !== threadId)]);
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
    setErrorMsg('');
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
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-2.5 pt-1.5 pb-1">
            {attachments.map((att, i) => (
              <span
                key={`${att.name}-${i}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border ${
                  isLight
                    ? 'bg-white border-zinc-200 text-zinc-800'
                    : 'bg-white/[0.08] border-white/15 text-zinc-100'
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

        <div className="flex items-end gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Add photo, paper, or PDF"
            aria-label="Add photo, paper, or PDF"
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isLight
                ? 'text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-950'
                : 'text-zinc-300 hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <Plus className="w-5 h-5" />
          </button>

          <textarea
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
            placeholder="Ask KAI AI"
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
                setMode('photo');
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
          <span className="text-[28px] font-semibold tracking-tight">KAI AI</span>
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
            setMode(m);
            setErrorMsg('');
          }}
          onSelectThread={(t) => {
            handleStop();
            stopSpeaking();
            setActiveThreadId(t.id);
            setMode(t.mode);
            setMessages(t.messages);
          }}
          onDeleteThread={(id) => {
            const next = threads.filter((x) => x.id !== id);
            persistThreads(next);
            if (activeThreadId === id) handleNewChat();
          }}
          onCloseSidebar={() => setSidebarOpen(false)}
          onSignOut={() => {
            handleStop();
            stopSpeaking();
            void signOut();
          }}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Minimal ChatGPT-style Header */}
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

            <Link href="/ka-ai" className="inline-flex items-center gap-2 px-1">
              <span
                className={`inline-flex items-center justify-center rounded-lg px-1.5 py-1 ${
                  isLight ? 'bg-zinc-900' : ''
                }`}
              >
                <KaBrandEmblem size="sm" />
              </span>
              <span className="font-semibold text-[15px] tracking-tight">KAI AI</span>
            </Link>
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

        {/* Shared Hidden File & Camera Inputs */}
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.pdf"
          multiple
          className="hidden"
          onChange={handleFilePick}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFilePick}
        />

        {/* Main Content */}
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
              {/* Desktop */}
              <div className="hidden sm:flex flex-1 flex-col items-center justify-center pb-12">
                <div className="w-full max-w-[700px] space-y-5">
                  <div className="text-center space-y-1.5">
                    <h1 className="text-[30px] font-semibold tracking-tight leading-snug">
                      {MODE_HEADINGS[mode]}
                    </h1>
                    <p className={`text-[14px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                      Type or speak in English, Hindi, or Hinglish
                    </p>
                  </div>

                  {renderComposer()}
                  {renderQuickRows()}
                </div>
              </div>

              {/* Mobile */}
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
                  <div
                    key={idx}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    {msg.role === 'user' ? (
                      <div
                        className={`max-w-[84%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed space-y-1.5 ${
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
                    ) : (
                      <div className="w-full flex items-start gap-3">
                        <div
                          className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                            isLight ? 'bg-zinc-900 border-zinc-900' : 'bg-zinc-900 border-white/10'
                          }`}
                        >
                          <KaBrandEmblem size="sm" />
                        </div>

                        <div className="flex-1 min-w-0 space-y-2.5">
                          {msg.content ? (
                            <KaAiEverydayMarkdown content={msg.content} isLight={isLight} />
                          ) : (
                            <div className="flex items-center gap-2 text-xs text-zinc-400 py-1">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Thinking...</span>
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

                          {msg.content && (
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
                                href={`https://wa.me/?text=${encodeURIComponent(
                                  `${msg.content}\n\n— KAI AI`
                                )}`}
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
                                      sendMessage(prevUser.content, mode, messages.slice(0, idx - 1));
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
                                    onClick={() => sendMessage(f)}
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
              {renderComposer()}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
