'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Plus,
  ArrowUp,
  ArrowLeft,
  Square,
  SquarePen,
  Code2,
  Brain,
  Trophy,
  PanelLeftOpen,
  Copy,
  Check,
  Share2,
  ArrowRight,
  Loader2,
  Swords,
  Terminal,
  Users,
  Rocket,
  X,
  FileText,
  ChevronDown,
  Zap,
  Image as ImageIcon,
  BookOpen,
  Download,
  PanelsTopLeft,
  Globe,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { SparkBlueprintStudio } from '@/components/spark/SparkBlueprintStudio';
import { SparkChatMessage } from '@/components/spark/SparkSuperpowersPanel';
import { SparkMarkdown } from '@/components/spark/SparkMarkdown';
import { SparkSidebar, SparkMode, StoredSparkThread } from '@/components/spark/SparkSidebar';
import { KaPricingModal } from '@/components/spark/KaPricingModal';
import { KaBuilderMemoryModal } from '@/components/spark/KaBuilderMemoryModal';
import { KaCanvasEditor } from '@/components/spark/KaCanvasEditor';
import { KaBrandEmblem } from '@/components/brands/KaBrandSuite';
import { getKaAiHomePath } from '@/lib/kaBrandDomains';
import type { KaEntitlementSummary } from '@/lib/spark/plans';

type ModelTier = 'fast' | 'deep';

interface PendingAttachment {
  name: string;
  mimeType: string;
  base64: string;
}

const THREADS_STORAGE_KEY = 'kollabrix_spark_threads_v2';
const ACTIVE_THREAD_KEY = 'kollabrix_spark_active_v2';

const WELCOME_HEADINGS: Record<SparkMode, string> = {
  general: 'What can I help with?',
  code: 'What are we building or debugging?',
  dsa: "Let's crack your next coding round.",
  hackathon: 'Hackathon & Squad Studio',
};

const QUICK_SUGGESTIONS: Array<{
  label: string;
  subtitle: string;
  mode: SparkMode;
  prompt?: string;
  pickFile?: boolean;
  icon: React.ComponentType<any>;
}> = [
  {
    label: 'Run Python quick-sort in Sandbox',
    subtitle: 'Auto-opens live Canvas & executes test cases',
    mode: 'code',
    prompt: 'Write a clean Python quick-sort script with test output so I can run it in Sandbox',
    icon: Code2,
  },
  {
    label: 'Sliding Window vs Two Pointers',
    subtitle: 'Visual breakdown + runnable C++ template',
    mode: 'dsa',
    prompt: 'Explain Sliding Window vs Two Pointers with runnable C++ template code',
    icon: Brain,
  },
  {
    label: 'Launch Hackathon MVP & Squad',
    subtitle: 'Full architecture, DB schema & 24h sprint plan',
    mode: 'hackathon',
    icon: Trophy,
  },
  {
    label: 'Sketch / UI → Working App + SQL',
    subtitle: 'Upload wireframe or PDF to generate full stack',
    mode: 'general',
    pickFile: true,
    prompt: 'Convert this uploaded sketch/UI/PDF into: 1) Mermaid Architecture Diagram, 2) SQL Database Schema, and 3) Working React + API Code.',
    icon: ImageIcon,
  },
];

function readStoredThreads(): StoredSparkThread[] {
  try {
    const raw = localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredThreads(threads: StoredSparkThread[], activeId: string | null) {
  try {
    localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(threads.slice(0, 30)));
    if (activeId) {
      localStorage.setItem(ACTIVE_THREAD_KEY, activeId);
    } else {
      localStorage.removeItem(ACTIVE_THREAD_KEY);
    }
  } catch {}
}

export default function SparkUniversalWorkspacePage() {
  const { user, profile } = useAuth();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const streamAbortRef = useRef<AbortController | null>(null);

  const [mode, setMode] = useState<SparkMode>('general');
  const [tier, setTier] = useState<ModelTier>('fast');
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
useEffect(() => {
  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
    setSidebarOpen(true);
  }
}, []);

  const [threads, setThreads] = useState<StoredSparkThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [remoteSessionId, setRemoteSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SparkChatMessage[]>([]);
  const [blueprint, setBlueprint] = useState<any>(null);

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [quotaNote, setQuotaNote] = useState('');
  const [deepRemaining, setDeepRemaining] = useState<number>(0);
  const [fastRemaining, setFastRemaining] = useState<number>(1);
  const [energyRemaining, setEnergyRemaining] = useState<number>(100);
  const [entitlements, setEntitlements] = useState<KaEntitlementSummary | null>(null);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [pricingTab, setPricingTab] = useState<'plans' | 'refills'>('plans');
  const [pricingReason, setPricingReason] = useState<string | undefined>(undefined);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [canvasCode, setCanvasCode] = useState('print("Hello from Kollabrix Canvas!")');
  const [canvasLang, setCanvasLang] = useState('python');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    const handleOpenCanvas = (e: any) => {
      if (e?.detail?.code) {
        setCanvasCode(e.detail.code);
        setCanvasLang(e.detail.lang || 'python');
        setCanvasOpen(true);
      }
    };
    window.addEventListener('ka:open-canvas', handleOpenCanvas);
    return () => window.removeEventListener('ka:open-canvas', handleOpenCanvas);
  }, []);

  const exportMessageToPdf = (text: string, dateStr?: string) => {
    if (typeof window === 'undefined') return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const dateFormatted = dateStr ? new Date(dateStr).toLocaleDateString() : new Date().toLocaleDateString();
    const cleanText = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    const html = `<!DOCTYPE html>
<html>
<head>
  <title>Kollabrix KΛ AI Study Notes - ${dateFormatted}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #111; line-height: 1.6; max-width: 800px; margin: 0 auto; }
    .header { border-bottom: 2px solid #06b6d4; padding-bottom: 12px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
    .logo { font-size: 20px; font-weight: 900; letter-spacing: -0.5px; }
    .logo span { color: #0891b2; }
    .date { color: #666; font-size: 12px; font-family: monospace; }
    pre { background: #f8fafc; padding: 14px; border-radius: 8px; overflow-x: auto; font-size: 13px; border: 1px solid #e2e8f0; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .footer { margin-top: 40px; padding-top: 15px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">KOLLABRIX <span>KΛ AI 2.0</span></div>
    <div class="date">Exported on ${dateFormatted}</div>
  </div>
  <div style="white-space: pre-wrap; font-size: 14px;">${cleanText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
  <div class="footer">Generated by Kollabrix KΛ AI (KΛ-Pro Deep Reasoning Core) · https://www.kollabrix.in</div>
</body>
</html>`;
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  // Fetch active KΛ plan & daily remaining quota
  useEffect(() => {
    fetch('/api/spark/plan')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.entitlements) {
          setEntitlements(d.entitlements);
          setFastRemaining(d.entitlements.fastRemaining);
          setDeepRemaining(d.entitlements.deepRemaining);
          if (typeof d.entitlements.energyRemaining === 'number') {
            setEnergyRemaining(d.entitlements.energyRemaining);
          }
        }
      })
      .catch(() => {});
  }, [user?.id]);

  // Seed browser history on fresh /spark tab so tapping browser Back opens KΛ ΛI homepage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const kaHome = getKaAiHomePath();
    const currentUrl = window.location.pathname + window.location.search + window.location.hash;
    const cameFromKaAi =
      document.referrer.includes('/ka-ai') ||
      (kaHome === '/' && document.referrer.includes('ai.kollabrix.in'));
    if (!cameFromKaAi && !window.history.state?.kaBackSeeded && window.history.length <= 2) {
      window.history.replaceState({ ...(window.history.state || {}), kaBackRoot: kaHome }, '', kaHome);
      window.history.pushState({ kaBackSeeded: true }, '', currentUrl);
    }
    const onPopState = (e: PopStateEvent) => {
      if (window.location.pathname === kaHome || (e.state && e.state.kaBackRoot === kaHome)) {
        window.location.assign(kaHome);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Hydrate threads from localStorage & URL query params (?mode=, ?prompt=) immediately on mount
  useEffect(() => {
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const sharedId = params?.get('session');
    const qMode = params?.get('mode') as SparkMode | null;
    const qPrompt = params?.get('prompt');

    if (qMode && ['general', 'code', 'dsa', 'hackathon'].includes(qMode)) {
      setMode(qMode);
    }
    if (qPrompt && qPrompt.trim()) {
      setActiveThreadId(null);
      setMessages([]);
      setInput(qPrompt.trim());
    }

    if (sharedId) {
      fetch(`/api/spark/sessions?id=${encodeURIComponent(sharedId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.success && d?.session) {
            const loaded: StoredSparkThread = {
              id: d.session.id,
              remoteId: d.session.id,
              title: d.session.title || 'Shared Chat',
              mode: d.session.blueprint?.summary ? 'hackathon' : (d.session.track as SparkMode) || 'general',
              messages: Array.isArray(d.session.messages) ? d.session.messages : [],
              blueprint: d.session.blueprint?.summary ? d.session.blueprint : null,
              updatedAt: d.session.updated_at || new Date().toISOString(),
            };
            setThreads((prev) => [loaded, ...prev.filter((t) => t.id !== loaded.id)]);
            setActiveThreadId(loaded.id);
            setRemoteSessionId(loaded.remoteId || null);
            setMessages(loaded.messages);
            setBlueprint(loaded.blueprint || null);
            setMode(loaded.mode);
          }
        })
        .catch(() => {});
      return;
    }

    const localThreads = readStoredThreads();
    if (localThreads.length > 0) {
      setThreads(localThreads);
      if (!qMode && !qPrompt) {
        try {
          const lastActiveId = localStorage.getItem(ACTIVE_THREAD_KEY);
          const found = localThreads.find((t) => t.id === lastActiveId);
          if (found) {
            setActiveThreadId(found.id);
            setRemoteSessionId(found.remoteId || null);
            setMessages(found.messages || []);
            setBlueprint(found.blueprint || null);
            setMode(found.mode || 'general');
          }
        } catch {}
      }
    }
  }, []);

  // Merge remote Supabase sessions when signed in
  useEffect(() => {
    if (!user?.id) return;
    fetch('/api/spark/sessions', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.success || !Array.isArray(d.sessions)) return;
        const remoteThreads: StoredSparkThread[] = d.sessions.map((s: any) => ({
          id: s.id,
          remoteId: s.id,
          title: s.title || 'Spark Chat',
          mode: s.blueprint?.summary ? 'hackathon' : (s.track as SparkMode) || 'general',
          messages: Array.isArray(s.messages) ? s.messages : [],
          blueprint: s.blueprint?.summary ? s.blueprint : null,
          updatedAt: s.updated_at || new Date().toISOString(),
        }));

        setThreads((prev) => {
          const map = new Map<string, StoredSparkThread>();
          for (const rt of remoteThreads) map.set(rt.id, rt);
          for (const lt of prev) {
            if (!lt.remoteId && !map.has(lt.id)) map.set(lt.id, lt);
          }
          const merged = Array.from(map.values()).sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
          writeStoredThreads(merged, activeThreadId);
          return merged;
        });
      })
      .catch(() => {});
  }, [user?.id]);

  // Smoothly scroll ONLY the inner message container
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, messages[messages.length - 1]?.content]);

  const upsertLocalThread = (
    threadId: string,
    title: string,
    threadMode: SparkMode,
    nextMsgs: SparkChatMessage[],
    bp: any,
    rId?: string | null
  ) => {
    setThreads((prev) => {
      const entry: StoredSparkThread = {
        id: threadId,
        remoteId: rId || prev.find((t) => t.id === threadId)?.remoteId,
        title,
        mode: threadMode,
        messages: nextMsgs,
        blueprint: bp,
        updatedAt: new Date().toISOString(),
      };
      const updated = [entry, ...prev.filter((t) => t.id !== threadId)];
      writeStoredThreads(updated, threadId);
      return updated;
    });
  };

  const handleStopStream = () => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    setStreaming(false);
  };

  const handleNewChat = () => {
    handleStopStream();
    setActiveThreadId(null);
    setRemoteSessionId(null);
    setMessages([]);
    setBlueprint(null);
    setInput('');
    setAttachments([]);
    setErrorMsg('');
    setQuotaNote('');
    setModelMenuOpen(false);
    setMode('general');
    try {
      localStorage.removeItem(ACTIVE_THREAD_KEY);
    } catch {}
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleSelectMode = (nextMode: SparkMode) => {
    handleStopStream();
    setMode(nextMode);
    if (nextMode !== 'hackathon') {
      // Starting/switching chat modes keeps composer crisp
      setErrorMsg('');
    }
  };

  const handleSelectThread = (t: StoredSparkThread) => {
    handleStopStream();
    setActiveThreadId(t.id);
    setRemoteSessionId(t.remoteId || null);
    setMessages(t.messages || []);
    setBlueprint(t.blueprint || null);
    setMode(t.mode || 'general');
    setErrorMsg('');
    try {
      localStorage.setItem(ACTIVE_THREAD_KEY, t.id);
    } catch {}
  };

  const handleDeleteThread = (id: string, rId?: string) => {
    if (rId) {
      fetch(`/api/spark/sessions?id=${rId}`, { method: 'DELETE' }).catch(() => {});
    }
    setThreads((prev) => {
      const next = prev.filter((item) => item.id !== id);
      writeStoredThreads(next, activeThreadId === id ? null : activeThreadId);
      return next;
    });
    if (activeThreadId === id) handleNewChat();
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const next: PendingAttachment[] = [];
    for (const f of files.slice(0, 3)) {
      if (f.size > 4 * 1024 * 1024) {
        setErrorMsg(`"${f.name}" is larger than 4MB.`);
        continue;
      }
      const base64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.readAsDataURL(f);
      });
      next.push({ name: f.name, mimeType: f.type || 'application/octet-stream', base64 });
    }
    setAttachments((prev) => [...prev, ...next].slice(0, 3));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSendMessage = async (customText?: string, overrideMode?: SparkMode) => {
    const effectiveMode = overrideMode || mode;
    if (overrideMode && overrideMode !== mode) setMode(overrideMode);

    const text = (customText ?? input).trim();
    if ((!text && attachments.length === 0) || streaming) return;

    const currentAttachments = customText ? [] : attachments;
    if (!customText) {
      setInput('');
      setAttachments([]);
    }

    setErrorMsg('');
    setQuotaNote('');
    const promptDisplay = text || `Analyze attached: ${currentAttachments.map((a) => a.name).join(', ')}`;
    const prevMessages = messages;
    const threadId = activeThreadId || `local-${Date.now()}`;
    if (!activeThreadId) setActiveThreadId(threadId);

    const threadTitle =
      threads.find((t) => t.id === threadId)?.title ||
      promptDisplay.replace(/\s+/g, ' ').slice(0, 44) + (promptDisplay.length > 44 ? '...' : '');

    const optimisticUser: SparkChatMessage = {
      role: 'user',
      content: promptDisplay,
      ...(currentAttachments.length > 0 ? { attachmentNames: currentAttachments.map((a) => a.name) } : {}),
    };
    const optimisticAssistant: SparkChatMessage = {
      role: 'assistant',
      content: '',
      engine: tier === 'deep' ? 'KΛ-Pro' : 'KΛ-1',
    };

    const initialMsgs = [...prevMessages, optimisticUser, optimisticAssistant];
    setMessages(initialMsgs);
    setStreaming(true);

    const abortCtrl = new AbortController();
    streamAbortRef.current = abortCtrl;

    try {
      const res = await fetch('/api/spark/chat', {
        method: 'POST',
        signal: abortCtrl.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: remoteSessionId,
          mode: effectiveMode,
          tier,
          userMessage: promptDisplay,
          messages: prevMessages,
          attachments: currentAttachments,
          blueprint,
          stream: true,
        }),
      });

      if (!res.ok || !res.body) {
        const errJson = await res.json().catch(() => null);
        if (errJson?.entitlements) {
          setEntitlements(errJson.entitlements);
          setFastRemaining(errJson.entitlements.fastRemaining);
          setDeepRemaining(errJson.entitlements.deepRemaining);
          if (typeof errJson.entitlements.energyRemaining === 'number') {
            setEnergyRemaining(errJson.entitlements.energyRemaining);
          }
        }
        if (errJson?.upgradeRequired || errJson?.requireAuth) {
          setPricingReason(errJson?.error);
          setPricingOpen(true);
        }
        setErrorMsg(errJson?.error || 'KΛ ΛI could not respond right now.');
        setMessages(prevMessages);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamedText = '';
      let streamEngine = optimisticAssistant.engine;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() || '';

        for (const block of blocks) {
          const lines = block.split('\n');
          let evt = 'message';
          let dataLine = '';
          for (const ln of lines) {
            if (ln.startsWith('event:')) evt = ln.slice(6).trim();
            if (ln.startsWith('data:')) dataLine += ln.slice(5).trim();
          }
          if (!dataLine) continue;

          try {
            const payload = JSON.parse(dataLine);
            if (evt === 'meta') {
              if (payload.engine) streamEngine = payload.engine;
              if (typeof payload.deepRemaining === 'number') setDeepRemaining(payload.deepRemaining);
              if (typeof payload.fastRemaining === 'number') setFastRemaining(payload.fastRemaining);
              if (typeof payload.energyRemaining === 'number') setEnergyRemaining(payload.energyRemaining);
              if (payload.entitlements) {
                setEntitlements(payload.entitlements);
                if (typeof payload.entitlements.energyRemaining === 'number') {
                  setEnergyRemaining(payload.entitlements.energyRemaining);
                }
              }
              if (payload.quotaNote) setQuotaNote(payload.quotaNote);
            } else if (evt === 'delta' && payload.text) {
              streamedText += payload.text;
              setMessages([
                ...prevMessages,
                optimisticUser,
                { role: 'assistant', content: streamedText, engine: streamEngine },
              ]);
            } else if (evt === 'done') {
              const finalMsgs = Array.isArray(payload.messages)
                ? payload.messages
                : [
                    ...prevMessages,
                    optimisticUser,
                    { role: 'assistant', content: streamedText, engine: streamEngine, actions: payload.actions },
                  ];
              setMessages(finalMsgs);
              const nextRemoteId = payload.sessionId || remoteSessionId;
              if (nextRemoteId) setRemoteSessionId(nextRemoteId);
              upsertLocalThread(threadId, threadTitle, effectiveMode, finalMsgs, blueprint, nextRemoteId);

              // Auto-open split-screen Canvas when KΛ AI returns runnable code (>= 3 lines)
              const lastReply = finalMsgs[finalMsgs.length - 1];
              if (lastReply?.role === 'assistant' && typeof lastReply.content === 'string') {
                const codeMatch = lastReply.content.match(
                  /```(python|py|python3|cpp|c\+\+|c|java|javascript|js|html|tsx|jsx)\s*\n([\s\S]*?)```/i
                );
                if (codeMatch?.[2] && codeMatch[2].split('\n').length >= 3) {
                  const rawLang = codeMatch[1].toLowerCase();
                  const normLang =
                    rawLang === 'py' || rawLang === 'python3'
                      ? 'python'
                      : rawLang === 'c++'
                        ? 'cpp'
                        : rawLang === 'js'
                          ? 'javascript'
                          : rawLang;
                  setCanvasCode(codeMatch[2].trim());
                  setCanvasLang(normLang);
                  setCanvasOpen(true);
                }
              }
            }
          } catch {}
        }
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setErrorMsg('Network error. Please try again.');
        setMessages(prevMessages);
      }
    } finally {
      streamAbortRef.current = null;
      setStreaming(false);
    }
  };

  // Sleek Rounded Pill Composer
  const renderComposer = () => (
    <div className="w-full max-w-[760px] mx-auto space-y-2">
      {quotaNote && <p className="text-[11px] text-amber-300 font-mono text-center">{quotaNote}</p>}
      {errorMsg && <p className="text-xs text-rose-400 font-semibold text-center">{errorMsg}</p>}

      <div className="rounded-[22px] bg-[#0E121B] border border-white/[0.12] hover:border-white/[0.18] focus-within:border-[#38BDF8]/45 px-3.5 pt-2.5 pb-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.65)] transition-all">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pb-2">
            {attachments.map((att, i) => (
              <div
                key={`${att.name}-${i}`}
                className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs text-cyan-200 flex items-center gap-1.5"
              >
                <FileText className="w-3 h-3" />
                <span className="max-w-[160px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf"
          multiple
          className="hidden"
          onChange={handleFilePick}
        />

        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSendMessage();
            }
          }}
          placeholder={
            mode === 'code'
              ? 'Paste code or ask KΛ to build & run in Sandbox...'
              : mode === 'dsa'
                ? 'Ask a DSA question or start a mock OA...'
                : 'Ask KΛ anything...'
          }
          className="w-full bg-transparent px-1 py-1.5 text-[14.5px] text-white placeholder:text-zinc-500 focus:outline-none resize-none max-h-40 leading-relaxed"
        />

        {/* Visible Model Tier (KΛ-1 Fast / KΛ-Pro Deep) + Mode Switcher + Send */}
        <div className="mt-2 pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach screenshot or PDF"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>

            {/* Model Tier Switcher */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#070A10] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setTier('fast')}
                className={`px-2 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                  tier === 'fast'
                    ? 'bg-[#172136] text-[#38BDF8] border border-[#38BDF8]/30'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>KΛ-1</span>
              </button>
              <button
                type="button"
                onClick={() => setTier('deep')}
                className={`px-2 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                  tier === 'deep'
                    ? 'bg-[#172136] text-[#38BDF8] border border-[#38BDF8]/30'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>KΛ-Pro</span>
              </button>
            </div>

            {/* Inline Mode Switcher */}
            <div className="hidden sm:inline-flex items-center gap-1 pl-1">
              {(
                [
                  { id: 'general', label: 'General' },
                  { id: 'code', label: 'Code' },
                  { id: 'dsa', label: 'DSA' },
                  { id: 'hackathon', label: 'Studio' },
                ] as Array<{ id: SparkMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMode(m.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    mode === m.id
                      ? 'bg-white/[0.1] text-white'
                      : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {streaming ? (
            <button
              type="button"
              onClick={handleStopStream}
              title="Stop generating"
              className="w-8 h-8 rounded-full bg-white text-zinc-950 flex items-center justify-center transition-all cursor-pointer shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSendMessage()}
              disabled={!input.trim() && attachments.length === 0}
              className="w-8 h-8 rounded-full bg-[#2563EB] hover:bg-[#3B82F6] text-white flex items-center justify-center transition-all cursor-pointer disabled:opacity-25 disabled:bg-white/20 shrink-0"
            >
              <ArrowUp className="w-4 h-4 stroke-[2.5]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const isNewChatState = !activeThreadId && messages.length === 0 && mode === 'general';

  return (
    <div className="h-screen w-full overflow-hidden bg-[#050609] text-zinc-100 flex">
      {sidebarOpen && (
        <SparkSidebar
          threads={threads}
          activeThreadId={activeThreadId}
          activeMode={mode}
          isNewChatState={isNewChatState}
          user={user}
          profile={profile}
          deepRemaining={deepRemaining}
          fastRemaining={fastRemaining}
          energyRemaining={energyRemaining}
          generalFastRemaining={entitlements?.generalFastRemaining}
          nextResetAt={entitlements?.nextResetAt}
          planName={entitlements?.planName || (user ? 'Free Builder' : 'Guest Preview')}
          planId={entitlements?.planId || 'free'}
          onOpenPricing={() => {
            setPricingReason(undefined);
            setPricingOpen(true);
          }}
          onNewChat={handleNewChat}
          onSelectMode={handleSelectMode}
          onSelectThread={handleSelectThread}
          onDeleteThread={handleDeleteThread}
          onCloseSidebar={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Chat Viewport with subtle Obsidian ambient sheen */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.03),transparent_55%)]">
        {/* Minimal ChatGPT-style Top Header */}
        <header className="h-14 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 relative z-20">
          <div className="flex items-center gap-1.5">
            {!sidebarOpen && (
              <>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="p-2 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                  title="Open sidebar"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="p-2 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                  title="New chat"
                >
                  <SquarePen className="w-4 h-4" />
                </button>
              </>
            )}

            <Link
              href={getKaAiHomePath()}
              title="Back to KΛ ΛI Homepage"
              className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-b from-[#171C28] via-[#0E121B] to-[#080A10] border border-white/15 hover:border-sky-300/45 shadow-[0_0_18px_rgba(148,163,184,0.14)] transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-zinc-300 group-hover:-translate-x-0.5 transition-transform" />
              <KaBrandEmblem className="w-4 h-3" />
              <span className="text-[11px] font-semibold tracking-tight text-white">KΛ ΛI</span>
            </Link>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[14px] font-semibold text-zinc-100">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>KΛ AI</span>
            </div>

            {mode !== 'general' && (
              <span className="hidden md:inline-flex text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-zinc-300 capitalize">
                {mode}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
           
            <button
              type="button"
              onClick={() => setMemoryOpen(true)}
              title="Configure Personal Builder Memory & synced Arena ELO"
              className="px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Brain className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Memory</span>
            </button>
            <button
              type="button"
              onClick={() => setCanvasOpen(!canvasOpen)}
              title="Toggle Split-Screen Code Canvas & WebAssembly Sandbox"
              className={`px-3 py-1.5 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                canvasOpen
                  ? 'bg-blue-600/30 border-blue-500/50 text-blue-200'
                  : 'bg-white/[0.05] hover:bg-white/10 border-white/10 text-zinc-200'
              }`}
            >
              <PanelsTopLeft className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">Canvas</span>
            </button>
            {(!entitlements || entitlements.planId === 'free' || entitlements.planId === 'hackathon_pass') && (
              <button
                type="button"
                onClick={() => {
                  setPricingTab('plans');
                  setPricingReason(
                    entitlements?.planId === 'hackathon_pass'
                      ? 'Upgrade from 7-Day Sprint to KΛ Pro Builder (₹350/mo) for 40 Pro Audits & sitewide intelligence!'
                      : undefined
                  );
                  setPricingOpen(true);
                }}
                className="px-3 py-1.5 rounded-full bg-white hover:bg-zinc-200 text-xs font-extrabold text-black cursor-pointer transition-all shadow-[0_0_15px_rgba(255,255,255,0.3)]"
              >
                {entitlements?.planId === 'hackathon_pass' ? 'Go Pro' : 'Upgrade'}
              </button>
            )}
            {mode === 'hackathon' && (
              <button
                type="button"
                onClick={handleNewChat}
                className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/12 text-xs font-medium text-white cursor-pointer transition-colors"
              >
                New Chat
              </button>
            )}
            {remoteSessionId && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/spark?session=${remoteSessionId}`);
                  setShareCopied(true);
                  setTimeout(() => setShareCopied(false), 2000);
                }}
                className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/12 text-xs font-medium text-zinc-200 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {shareCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{shareCopied ? 'Copied' : 'Share'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Split-Screen Workspace: Chat + Live Code Canvas */}
        <div className="flex-1 flex overflow-hidden min-h-0 relative">
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
            {/* Scrollable Content Region */}
            {mode === 'hackathon' ? (
          <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
            <SparkBlueprintStudio
              user={user}
              profile={profile}
              blueprint={blueprint}
              setBlueprint={setBlueprint}
              sessionId={remoteSessionId}
              setSessionId={setRemoteSessionId}
              copilotMessages={messages}
              setCopilotMessages={setMessages}
              onRequireUpgrade={(reason) => {
                setPricingReason(reason);
                setPricingOpen(true);
              }}
              onEntitlementsUpdate={(nextEnt) => {
                setEntitlements(nextEnt);
                setFastRemaining(nextEnt.fastRemaining);
                setDeepRemaining(nextEnt.deepRemaining);
              }}
              onSessionCreated={(sess) => {
                const entry: StoredSparkThread = {
                  id: sess.id,
                  remoteId: sess.id,
                  title: sess.title,
                  mode: 'hackathon',
                  messages: [],
                  blueprint: sess.blueprint,
                  updatedAt: sess.updated_at || new Date().toISOString(),
                };
                setThreads((prev) => {
                  const next = [entry, ...prev];
                  writeStoredThreads(next, entry.id);
                  return next;
                });
                setActiveThreadId(entry.id);
              }}
            />
          </div>
        ) : messages.length === 0 ? (
          /* Centered ChatGPT-Style Welcome Screen */
          <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pb-10">
            <div className="w-full max-w-[760px] space-y-6">
              <h1 className="text-2xl sm:text-[30px] font-semibold tracking-tight text-white text-center">
                {WELCOME_HEADINGS[mode]}
              </h1>

              {renderComposer()}

              {/* Clean 2x2 Matte Obsidian Prompt Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {QUICK_SUGGESTIONS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        if (item.pickFile) {
                          if (item.prompt && !input.trim()) setInput(item.prompt);
                          fileInputRef.current?.click();
                        } else if (item.mode === 'hackathon') {
                          setMode('hackathon');
                        } else if (item.prompt) {
                          handleSendMessage(item.prompt, item.mode);
                        }
                      }}
                      className="group p-3.5 rounded-xl bg-[#0B0E16] hover:bg-[#101624] border border-white/[0.08] hover:border-[#38BDF8]/40 text-left flex items-start gap-3 transition-all cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#121928] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4 text-[#38BDF8]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-100 group-hover:text-white truncate">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-zinc-500 group-hover:text-zinc-400 mt-0.5 truncate">
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* Clean Active Chat Stream + Docked Bottom Pill */
          <>
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
              <div className="max-w-[760px] mx-auto space-y-7 pb-6">
                {messages.map((msg, idx) => (
                  <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    {msg.role === 'user' ? (
                      <div className="max-w-[78%] rounded-[20px] px-4 py-2.5 bg-[#1B1F2A] border border-white/[0.08] text-[14.5px] text-zinc-100 leading-relaxed space-y-2">
                        {Array.isArray(msg.attachmentNames) && msg.attachmentNames.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.attachmentNames.map((name) => (
                              <span
                                key={name}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/40 border border-white/15 text-[11px] font-mono text-cyan-200"
                              >
                                <FileText className="w-3 h-3" />
                                <span>{name}</span>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="whitespace-pre-wrap">{msg.content}</div>
                      </div>
                    ) : (
                      <div className="group w-full flex items-start gap-3.5">
                        <div className="w-7 h-7 rounded-full bg-[#131722] border border-white/15 flex items-center justify-center shrink-0 mt-0.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          {(() => {
                            const thinkMatch = msg.content.match(/<think>([\s\S]*?)<\/think>/i);
                            const thoughtText = thinkMatch ? thinkMatch[1].trim() : null;
                            const cleanContent = msg.content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

                            return (
                              <>
                                {thoughtText && (
                                  <details className="mb-3 rounded-2xl bg-cyan-950/20 border border-cyan-500/25 p-3.5 text-xs text-cyan-200/90 group transition-all">
                                    <summary className="cursor-pointer select-none font-semibold text-cyan-300 flex items-center gap-2 hover:text-white transition-colors">
                                      <Brain className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                                      <span>Deep Thinking Process (KΛ-Pro Reasoning Core)</span>
                                    </summary>
                                    <div className="mt-2.5 pt-2 border-t border-cyan-500/15 text-[11px] leading-relaxed text-zinc-300 whitespace-pre-wrap font-mono">
                                      {thoughtText}
                                    </div>
                                  </details>
                                )}
                                {cleanContent ? (
                                  <SparkMarkdown content={cleanContent} />
                                ) : thoughtText ? (
                                  <div className="flex items-center gap-2 text-xs text-cyan-300 py-1.5 font-mono">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                                    <span>Formulating verified code response...</span>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 text-xs text-zinc-400 py-1.5">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                                    <span>Thinking...</span>
                                  </div>
                                )}
                              </>
                            );
                          })()}

                          {/* Bottom Clean Action Row */}
                          {msg.content && (
                            <div className="flex items-center gap-3 pt-1 text-[11px] text-zinc-500">
                              <button
                                type="button"
                                onClick={() => {
                                  const textToCopy = msg.content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim() || msg.content;
                                  navigator.clipboard.writeText(textToCopy);
                                  setCopiedIdx(idx);
                                  setTimeout(() => setCopiedIdx(null), 1800);
                                }}
                                className="hover:text-zinc-200 flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                {copiedIdx === idx ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{copiedIdx === idx ? 'Copied' : 'Copy'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => exportMessageToPdf(msg.content, msg.createdAt)}
                                className="hover:text-cyan-300 flex items-center gap-1 cursor-pointer transition-colors"
                                title="Download as clean styled PDF"
                              >
                                <Download className="w-3 h-3 text-cyan-400" />
                                <span>Export PDF</span>
                              </button>

                              {msg.engine && <span className="font-mono text-zinc-600">{msg.engine}</span>}
                            </div>
                          )}

                          {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                            <div className="pt-1.5 flex flex-wrap gap-2">
                              {msg.actions.map((act) => {
                                const ActIcon =
                                  act.kind === 'arena'
                                    ? Swords
                                    : act.kind === 'icpc'
                                    ? Terminal
                                    : act.kind === 'teammates'
                                    ? Users
                                    : act.kind === 'folio'
                                    ? BookOpen
                                    : act.kind === 'hackathon'
                                    ? Trophy
                                    : Rocket;
                                return (
                                  <Link
                                    key={act.href}
                                    href={act.href}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/12 text-xs font-medium text-zinc-200 transition-all"
                                  >
                                    <ActIcon className="w-3.5 h-3.5 text-amber-400" />
                                    <span>{act.label}</span>
                                    <ArrowRight className="w-3 h-3 text-zinc-500" />
                                  </Link>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="px-4 sm:px-6 pb-4 pt-2 bg-[#050609] shrink-0">
              {renderComposer()}
            </div>
          </>
        )}
          </div>

          {/* Interactive Split-Screen Code Canvas (Python WebAssembly + Multi-language Sandbox) */}
          <KaCanvasEditor
            open={canvasOpen}
            onClose={() => setCanvasOpen(false)}
            initialCode={canvasCode}
            initialLang={canvasLang}
            onSendToChat={(prompt) => {
              setInput(prompt);
              textareaRef.current?.focus();
            }}
          />
        </div>
      </div>

      <KaPricingModal
        open={pricingOpen}
        onClose={() => setPricingOpen(false)}
        entitlements={entitlements}
        reason={pricingReason}
        initialTab={pricingTab}
        onPlanActivated={(nextEnt) => {
          setEntitlements(nextEnt);
          setFastRemaining(nextEnt.fastRemaining);
          setDeepRemaining(nextEnt.deepRemaining);
          setErrorMsg('');
          setQuotaNote('');
        }}
      />

      <KaBuilderMemoryModal
        open={memoryOpen}
        onClose={() => setMemoryOpen(false)}
        user={user}
      />
    </div>
  );
}
