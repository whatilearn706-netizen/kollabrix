'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Heart,
  LogOut,
  PanelLeftClose,
  Pencil,
  Pin,
  PinOff,
  Search,
  Settings,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { KaiBrandEmblem } from '@/components/ka-ai/KaiBrandLogo';
import type { EverydayLang, EverydayMode } from '@/app/api/kai-ai/chat/route';
import type { KaiPlanId } from '@/lib/kai-ai/supabaseAdmin';

export interface EverydayThread {
  id: string;
  title: string;
  mode: EverydayMode;
  lang?: EverydayLang;
  pinned?: boolean;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachmentNames?: string[];
    attachmentImages?: Array<{ name: string; thumbUrl: string }>;
    imageDataUrl?: string;
    sources?: Array<{ title: string; uri: string }>;
    followUps?: string[];
    cached?: boolean;
    limitNotice?: boolean;
    choicePayload?: { title: string; sourceText: string; topicPrompt: string };
  }>;
  updatedAt: string;
}

interface KaAiEverydaySidebarProps {
  threads: EverydayThread[];
  activeThreadId: string | null;
  activePlan?: KaiPlanId;
  isLight: boolean;
  userName?: string;
  userEmail?: string;
  onNewChat: () => void;
  onOpenDost?: () => void;
  onSelectThread: (t: EverydayThread) => void;
  onRenameThread: (id: string, title: string) => void;
  onTogglePinThread: (id: string) => void;
  onDeleteThread: (id: string) => void;
  onOpenSettings: () => void;
  onOpenUpgrade?: () => void;
  onCloseSidebar: () => void;
  onSignOut?: () => void;
}

/**
 * Clean, distraction-free Matte Obsidian / Warm Off-White sidebar:
 * strictly New Chat (flat row), Search, Cloud History, subtle Upgrade link, and Profile.
 */
export function KaAiEverydaySidebar({
  threads,
  activeThreadId,
  activePlan = 'free',
  isLight,
  userName,
  userEmail,
  onNewChat,
  onOpenDost,
  onSelectThread,
  onRenameThread,
  onTogglePinThread,
  onDeleteThread,
  onOpenSettings,
  onOpenUpgrade,
  onCloseSidebar,
  onSignOut,
}: KaAiEverydaySidebarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const displayLabel = userName || userEmail?.split('@')[0] || 'Tellver User';
  const initials =
    displayLabel
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'T';

  const sorted = [...threads].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  const filtered = query.trim()
    ? sorted.filter((t) => t.title.toLowerCase().includes(query.toLowerCase()))
    : sorted;
  const dostThreads = filtered.filter((t) => t.mode === 'dost');
  const normalThreads = filtered.filter((t) => t.mode !== 'dost');

  const closeOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onCloseSidebar();
    }
  };

  const commitRename = (id: string) => {
    const clean = draftTitle.trim();
    if (clean) onRenameThread(id, clean);
    setEditingId(null);
  };

  const planLabel =
    activePlan === 'pro' || activePlan === 'shop_pro_pass'
      ? 'T1 Pro plan'
      : activePlan === 'go' || activePlan === 'shop_pass'
        ? 'T1 Go plan'
        : 'Free plan';

  return (
    <>
      <div
        onClick={onCloseSidebar}
        aria-hidden="true"
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] md:hidden"
      />

      <aside
        style={
          isLight
            ? { backgroundColor: '#F4F4F2', color: '#09090B', borderColor: '#E4E4E7' }
            : { backgroundColor: '#0D0D0F', color: '#F4F4F5', borderColor: 'rgba(255,255,255,0.07)' }
        }
        className={`fixed inset-y-0 left-0 z-50 w-[82vw] max-w-[290px] md:static md:w-[256px] h-full shrink-0 border-r flex flex-col justify-between select-none transition-transform ${
          isLight ? 'bg-[#F4F4F2] border-zinc-200 text-zinc-950' : 'bg-[#0D0D0F] border-white/[0.07] text-zinc-100'
        }`}
      >
        <div className="p-3 space-y-2.5">
          {/* Brand + Utility Row */}
          <div className="flex items-center justify-between px-1 py-0.5">
            <Link href="/ka-ai" className="inline-flex items-center gap-2" title="Tellver Home">
              <span
                className={`inline-flex items-center justify-center rounded-lg p-1.5 ${
                  isLight ? 'bg-zinc-900' : 'bg-[#19191C] border border-white/10'
                }`}
              >
                <KaiBrandEmblem size="sm" isLight={false} className="w-3.5 h-3.5" />
              </span>
              <span className="text-[15px] font-semibold tracking-tight">Tellver</span>
            </Link>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((v) => !v);
                  setQuery('');
                }}
                aria-label="Search chats"
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  isLight ? 'text-zinc-600 hover:bg-zinc-200/70' : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onCloseSidebar}
                aria-label="Close sidebar"
                className={`hidden md:flex w-8 h-8 rounded-lg items-center justify-center transition-colors cursor-pointer ${
                  isLight ? 'text-zinc-600 hover:bg-zinc-200/70' : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Flat, Quiet New Chat Row (zero neon glow) */}
          <button
            type="button"
            onClick={() => {
              onNewChat();
              closeOnMobile();
            }}
            className={`w-full px-3 py-2 rounded-xl border text-[13.5px] font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-zinc-100 border-zinc-200/90 text-zinc-900 shadow-2xs'
                : 'bg-[#19191C] hover:bg-white/[0.08] border-white/[0.08] text-zinc-100'
            }`}
          >
            <SquarePen className="w-4 h-4 opacity-80 shrink-0" />
            <span>New chat</span>
          </button>

          {onOpenDost && (
            <button
              type="button"
              onClick={() => {
                onOpenDost();
                closeOnMobile();
              }}
              className={`w-full px-3 py-2 rounded-xl border text-[13.5px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                isLight
                  ? 'bg-rose-50/80 hover:bg-rose-100/80 border-rose-200/80 text-rose-950 shadow-2xs'
                  : 'bg-rose-500/[0.08] hover:bg-rose-500/[0.14] border-rose-500/20 text-rose-100'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Heart className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Your Dost</span>
              </span>
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${isLight ? 'bg-rose-200/70 text-rose-800' : 'bg-rose-500/20 text-rose-300'}`}>
                Deep Memory
              </span>
            </button>
          )}

          {searchOpen && (
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats..."
              autoFocus
              className={`w-full px-3 py-1.5 rounded-lg border text-[13px] outline-none ${
                isLight
                  ? 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400'
                  : 'bg-[#19191C] border-white/10 text-white placeholder:text-zinc-500 focus:border-white/25'
              }`}
            />
          )}
        </div>

        {/* Cloud-Synced Chat History (Separated Dost & Normal Recents) */}
        <div className="flex-1 overflow-y-auto px-3 py-1 space-y-0.5">
          {dostThreads.length > 0 && (
            <div className="pb-2">
              <div
                className={`px-2 pt-1 pb-1.5 text-[11px] font-medium uppercase tracking-wider flex items-center gap-1.5 ${
                  isLight ? 'text-rose-500' : 'text-rose-400/90'
                }`}
              >
                <Heart className="w-3 h-3" />
                <span>Dost Chats</span>
              </div>
              {dostThreads.map((t) => {
                const isActive = activeThreadId === t.id;
                const isEditing = editingId === t.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      if (isEditing) return;
                      onSelectThread(t);
                      closeOnMobile();
                    }}
                    className={`group px-2.5 py-2 rounded-lg text-[13px] flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                      isActive
                        ? isLight
                          ? 'bg-rose-100/80 text-rose-950 font-medium'
                          : 'bg-rose-500/15 text-white font-medium'
                        : isLight
                          ? 'text-zinc-700 hover:bg-zinc-200/50'
                          : 'text-zinc-300 hover:bg-white/[0.05] hover:text-zinc-100'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 truncate flex-1 min-w-0">
                      <Heart className="w-3 h-3 shrink-0 text-rose-400/80" />
                      <span className="truncate">{t.title}</span>
                    </span>
                    <button
                      type="button"
                      aria-label="Delete dost chat"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteThread(t.id);
                      }}
                      className="p-1 text-zinc-400 hover:text-rose-500 opacity-80 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {normalThreads.length > 0 && (
            <div
              className={`px-2 pt-1 pb-1.5 text-[11px] font-medium uppercase tracking-wider ${
                isLight ? 'text-zinc-400' : 'text-zinc-500'
              }`}
            >
              Recents
            </div>
          )}

          {filtered.length === 0 ? (
            <p className="px-2 py-2 text-xs text-zinc-500">No recent chats yet.</p>
          ) : normalThreads.length === 0 ? (
            <p className="px-2 py-1 text-[11px] text-zinc-500">No normal chats yet.</p>
          ) : (
            normalThreads.map((t) => {
              const isActive = activeThreadId === t.id;
              const isEditing = editingId === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => {
                    if (isEditing) return;
                    onSelectThread(t);
                    closeOnMobile();
                  }}
                  className={`group px-2.5 py-2 rounded-lg text-[13px] flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                    isActive
                      ? isLight
                        ? 'bg-zinc-200/80 text-zinc-950 font-medium'
                        : 'bg-white/[0.09] text-white font-medium'
                      : isLight
                        ? 'text-zinc-700 hover:bg-zinc-200/50'
                        : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1 flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="text"
                        value={draftTitle}
                        autoFocus
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(t.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className={`flex-1 min-w-0 px-2 py-0.5 rounded text-xs border outline-none ${
                          isLight ? 'bg-white border-zinc-300 text-zinc-900' : 'bg-black/40 border-white/20 text-white'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => commitRename(t.id)}
                        className="p-1 text-emerald-500 cursor-pointer"
                        aria-label="Save title"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5 truncate flex-1 min-w-0">
                        {t.pinned && <Pin className="w-3 h-3 shrink-0 opacity-65" />}
                        <span className="truncate">{t.title}</span>
                      </span>
                      <div className="flex items-center gap-0.5 opacity-80 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          aria-label={t.pinned ? 'Unpin chat' : 'Pin chat'}
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePinThread(t.id);
                          }}
                          className="p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                        >
                          {t.pinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          aria-label="Rename chat"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(t.id);
                            setDraftTitle(t.title);
                          }}
                          className="p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete chat"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteThread(t.id);
                          }}
                          className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Quiet Bottom Footer: Subtle Upgrade Text Link + Profile */}
        <div className={`p-3 border-t space-y-2.5 ${isLight ? 'border-zinc-200/80' : 'border-white/[0.07]'}`}>
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={() => {
                onOpenUpgrade();
                closeOnMobile();
              }}
              className={`w-full px-2.5 py-1.5 rounded-lg text-left text-[12.5px] flex items-center justify-between transition-colors cursor-pointer ${
                isLight
                  ? 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950'
                  : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
              }`}
            >
              <span>
                {planLabel}
                {activePlan === 'free' ? (
                  <>
                    {' '}
                    · <span className={isLight ? 'text-zinc-900 font-medium' : 'text-zinc-100 font-medium'}>Upgrade</span>
                  </>
                ) : null}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
            </button>
          )}

          <div className="flex items-center justify-between gap-1.5 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-7 h-7 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${
                  isLight ? 'bg-zinc-900 text-white' : 'bg-zinc-800 text-zinc-100 border border-white/10'
                }`}
              >
                {initials}
              </div>
              <span className={`text-[12.5px] font-medium truncate ${isLight ? 'text-zinc-800' : 'text-zinc-200'}`}>
                {displayLabel}
              </span>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onOpenSettings();
                  closeOnMobile();
                }}
                title="Settings & Memory"
                aria-label="Settings & Memory"
                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                  isLight ? 'text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900' : 'text-zinc-400 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
              </button>

              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  title="Log out"
                  aria-label="Log out"
                  className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                    isLight ? 'text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900' : 'text-zinc-400 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between px-1 text-[11px]">
            <Link
              href="/ka-ai"
              className={`inline-flex items-center gap-1 transition-colors ${
                isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Overview</span>
            </Link>
            <span className="text-zinc-500">Tellver T1</span>
          </div>
        </div>
      </aside>
    </>
  );
}
