'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  FileEdit,
  LogOut,
  MessageCircle,
  PanelLeftClose,
  Search,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { KaBrandEmblem } from '@/components/brands/KaBrandSuite';
import type { EverydayLang, EverydayMode } from '@/app/api/kai-ai/chat/route';

export interface EverydayThread {
  id: string;
  title: string;
  mode: EverydayMode;
  lang?: EverydayLang;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachmentNames?: string[];
    sources?: Array<{ title: string; uri: string }>;
    followUps?: string[];
    cached?: boolean;
  }>;
  updatedAt: string;
}

interface KaAiEverydaySidebarProps {
  threads: EverydayThread[];
  activeThreadId: string | null;
  activeMode: EverydayMode;
  isLight: boolean;
  userName?: string;
  userEmail?: string;
  onNewChat: () => void;
  onSelectMode: (m: EverydayMode) => void;
  onSelectThread: (t: EverydayThread) => void;
  onDeleteThread: (id: string) => void;
  onCloseSidebar: () => void;
  onSignOut?: () => void;
}

const EVERYDAY_MODES: Array<{
  id: EverydayMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'ask', label: 'Ask Anything', icon: MessageCircle },
  { id: 'study', label: 'Study & Exams', icon: BookOpen },
  { id: 'photo', label: 'Photo & Papers', icon: Camera },
  { id: 'write', label: 'Write & Translate', icon: FileEdit },
];

/**
 * Mobile-first ChatGPT-style slide-over drawer (on phone) and slim docked sidebar (on desktop).
 */
export function KaAiEverydaySidebar({
  threads,
  activeThreadId,
  activeMode,
  isLight,
  userName,
  userEmail,
  onNewChat,
  onSelectMode,
  onSelectThread,
  onDeleteThread,
  onCloseSidebar,
  onSignOut,
}: KaAiEverydaySidebarProps) {
  const displayLabel = userName || userEmail?.split('@')[0] || 'KΛ User';
  const initials = displayLabel
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'K';
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = query.trim()
    ? threads.filter((t) => t.title.toLowerCase().includes(query.toLowerCase()))
    : threads;

  const closeOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onCloseSidebar();
    }
  };

  return (
    <>
      {/* Mobile dim backdrop */}
      <div
        onClick={onCloseSidebar}
        aria-hidden="true"
        className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[1px] md:hidden"
      />

      <aside
        style={
          isLight
            ? { backgroundColor: '#F9FAFB', color: '#111827', borderColor: '#E4E4E7' }
            : { backgroundColor: '#09090B', color: '#F4F4F5', borderColor: 'rgba(255,255,255,0.08)' }
        }
        className={`fixed inset-y-0 left-0 z-50 w-[82vw] max-w-[300px] md:static md:w-[260px] h-full shrink-0 border-r flex flex-col justify-between select-none transition-transform ${
          isLight
            ? 'bg-[#F9FAFB] border-zinc-200 text-zinc-900'
            : 'bg-[#09090B] border-white/[0.08] text-zinc-100'
        }`}
      >
        <div className="p-3.5 space-y-3">
          {/* Top Drawer Row: KΛ ΛI + Circular Search (like ChatGPT Mobile) */}
          <div className="flex items-center justify-between px-1">
            <Link href="/ka-ai" className="inline-flex items-center gap-2" title="KΛ ΛI Home">
              <span
                className={`inline-flex items-center justify-center rounded-lg px-1.5 py-1 ${
                  isLight ? 'bg-zinc-900' : ''
                }`}
              >
                <KaBrandEmblem size="sm" />
              </span>
              <span className="text-[16px] font-semibold tracking-tight">KAI AI</span>
            </Link>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((v) => !v);
                  setQuery('');
                }}
                aria-label="Search chats"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-zinc-200/70 text-zinc-700 hover:bg-zinc-200'
                    : 'bg-white/[0.08] text-zinc-200 hover:bg-white/[0.14]'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onCloseSidebar}
                aria-label="Close sidebar"
                className={`hidden md:flex w-9 h-9 rounded-full items-center justify-center transition-colors cursor-pointer ${
                  isLight
                    ? 'text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900'
                    : 'text-zinc-400 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          </div>

          {searchOpen && (
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats..."
              autoFocus
              className={`w-full px-3 py-2 rounded-xl border text-[13.5px] outline-none ${
                isLight
                  ? 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400'
                  : 'bg-white/[0.06] border-white/12 text-white placeholder:text-zinc-500 focus:border-white/30'
              }`}
            />
          )}

          {/* Clean Borderless Mode Links */}
          <nav className="space-y-0.5 text-[14.5px]">
            {EVERYDAY_MODES.map((m) => {
              const Icon = m.icon;
              const active = activeMode === m.id && !activeThreadId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSelectMode(m.id);
                    closeOnMobile();
                  }}
                  className={`w-full px-2.5 py-2.5 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${
                    active
                      ? isLight
                        ? 'bg-zinc-200/80 text-zinc-950 font-medium'
                        : 'bg-white/[0.09] text-white font-medium'
                      : isLight
                        ? 'text-zinc-700 hover:bg-zinc-200/50 hover:text-zinc-950'
                        : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] opacity-85 shrink-0" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Clean Divider + Chat History */}
        <div
          className={`flex-1 overflow-y-auto px-3.5 py-3 border-t space-y-0.5 ${
            isLight ? 'border-zinc-200/80' : 'border-white/[0.08]'
          }`}
        >
          {filtered.length === 0 ? (
            <p className="px-2 py-2 text-xs text-zinc-500">No recent chats yet.</p>
          ) : (
            filtered.map((t) => {
              const isActive = activeThreadId === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => {
                    onSelectThread(t);
                    closeOnMobile();
                  }}
                  className={`group px-2.5 py-2.5 rounded-xl text-[14px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    isActive
                      ? isLight
                        ? 'bg-zinc-200 text-zinc-950 font-medium'
                        : 'bg-white/[0.1] text-white font-medium'
                      : isLight
                        ? 'text-zinc-700 hover:bg-zinc-200/50'
                        : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span className="truncate flex-1">{t.title}</span>
                  <button
                    type="button"
                    aria-label="Delete chat"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteThread(t.id);
                    }}
                    className="opacity-70 md:opacity-0 md:group-hover:opacity-100 text-zinc-400 hover:text-rose-500 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Drawer Pinned Actions (like ChatGPT bottom Chat pill) */}
        <div
          className={`p-3.5 border-t space-y-2.5 ${
            isLight ? 'border-zinc-200/80' : 'border-white/[0.08]'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onNewChat();
              closeOnMobile();
            }}
            className={`w-full px-4 py-2.5 rounded-full text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              isLight
                ? 'bg-zinc-900 hover:bg-zinc-800 text-white'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            <SquarePen className="w-4 h-4" />
            <span>New Chat</span>
          </button>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-7 h-7 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${
                  isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950'
                }`}
              >
                {initials}
              </div>
              <span
                className={`text-[12.5px] font-medium truncate ${
                  isLight ? 'text-zinc-800' : 'text-zinc-200'
                }`}
              >
                {displayLabel}
              </span>
            </div>

            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                title="Log out"
                aria-label="Log out"
                className={`px-2 py-1 rounded-lg text-[11.5px] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                  isLight
                    ? 'text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900'
                    : 'text-zinc-400 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log out</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between px-1 text-[11.5px]">
            <Link
              href="/ka-ai"
              className={`inline-flex items-center gap-1 transition-colors ${
                isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Back to Overview</span>
            </Link>
            <span className={`text-[11px] ${isLight ? 'text-zinc-400' : 'text-zinc-500'}`}>
              KAI AI
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
