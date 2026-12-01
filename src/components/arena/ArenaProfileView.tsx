'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Code2,
  Edit3,
  Flame,
  Loader2,
  Pencil,
  RotateCcw,
  Swords,
  Trophy,
  UserPlus,
  XCircle,
  Zap,
} from 'lucide-react';
import { KA_SIGNATURE_AVATAR, sanitizeCallsign } from './arenaTypes';
import { compressAvatarFile } from './ArenaIdentitySetupModal';
import type { ArenaMatchHistoryEntry } from './useArenaEngine';

interface ArenaProfileViewProps {
  playerName: string;
  binaryUid?: string;
  userId?: string;
  selectedAvatarId: string;
  customAvatarUrl?: string;
  elo: number;
  tier: string;
  wins: number;
  losses: number;
  winStreak: number;
  matchHistory: ArenaMatchHistoryEntry[];
  onSaveIdentity: (
    callsign: string,
    avatarId: string,
    customUrl?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onPlayDuel: () => void;
  onOpenInvite: () => void;
  onBackToHome: () => void;
}

function formatModeShort(arena?: string): string {
  if (arena === 'bug_hunt') return 'Bug Hunt';
  if (arena === 'web_dev' || arena === 'web_clash') return 'Web Clash';
  return '1v1 Duel';
}

/**
 * Chess.com-inspired Full Arena Member Profile View in Kollabrix's dark coding theme:
 * - Signature KΛ ARENA avatar by default, with custom photo upload inside Edit Profile
 * - Overview / Games / Stats sub-tabs
 * - Live Duels banner + Game History table on left; Streak + League + Challenge Friend on right
 */
export function ArenaProfileView({
  playerName,
  binaryUid,
  userId,
  selectedAvatarId,
  customAvatarUrl,
  elo,
  tier,
  wins,
  losses,
  winStreak,
  matchHistory,
  onSaveIdentity,
  onPlayDuel,
  onOpenInvite,
  onBackToHome,
}: ArenaProfileViewProps) {
  const statusStorageKey = `kollabrix_arena_status_${userId || 'guest'}`;
  const [activeTab, setActiveTab] = useState<'overview' | 'games' | 'stats'>('overview');
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(playerName);
  const [draftCustomAvatar, setDraftCustomAvatar] = useState(customAvatarUrl || '');
  const [statusText, setStatusText] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [editingStatusInline, setEditingStatusInline] = useState(false);
  const [availability, setAvailability] = useState<'idle' | 'checking' | 'available' | 'taken'>(
    'available'
  );
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftName(playerName);
  }, [playerName]);

  useEffect(() => {
    setDraftCustomAvatar(customAvatarUrl || '');
  }, [customAvatarUrl]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(statusStorageKey) || '';
      setStatusText(saved);
      setDraftStatus(saved);
    } catch {}
  }, [statusStorageKey]);

  // Live username availability check while editing
  useEffect(() => {
    if (!isEditing) return;
    const trimmed = draftName.trim();
    if (trimmed.length < 3) {
      setAvailability('idle');
      return;
    }
    const clean = sanitizeCallsign(trimmed);
    if (clean.toLowerCase() === playerName.toLowerCase()) {
      setAvailability('available');
      setSaveError('');
      return;
    }
    if (!userId) {
      setAvailability('available');
      return;
    }

    setAvailability('checking');
    const timer = setTimeout(() => {
      fetch(
        `/api/arena/identity?callsign=${encodeURIComponent(clean)}&userId=${encodeURIComponent(userId)}`,
        { cache: 'no-store' }
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.available === false) {
            setAvailability('taken');
            setSaveError('That username is already taken');
          } else {
            setAvailability('available');
            setSaveError('');
          }
        })
        .catch(() => setAvailability('available'));
    }, 280);

    return () => clearTimeout(timer);
  }, [draftName, isEditing, playerName, userId]);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setDraftCustomAvatar(dataUrl);
      if (!isEditing) {
        await onSaveIdentity(playerName, selectedAvatarId || 'walker', dataUrl);
      }
    } catch {
      setSaveError('Could not process that image file');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (trimmed.length < 3) {
      setSaveError('Username must be at least 3 characters');
      return;
    }
    if (availability === 'taken') {
      setSaveError('Please pick an available username');
      return;
    }
    setSaving(true);
    setSaveError('');
    const res = await onSaveIdentity(
      sanitizeCallsign(trimmed),
      selectedAvatarId || 'walker',
      draftCustomAvatar
    );
    setSaving(false);
    if (!res.ok) {
      setSaveError(res.error || 'Failed to save profile');
      return;
    }
    try {
      window.localStorage.setItem(statusStorageKey, draftStatus.trim());
    } catch {}
    setStatusText(draftStatus.trim());
    setIsEditing(false);
  };

  const saveInlineStatus = () => {
    const clean = draftStatus.trim();
    setStatusText(clean);
    try {
      window.localStorage.setItem(statusStorageKey, clean);
    } catch {}
    setEditingStatusInline(false);
  };

  const displayAvatar = (isEditing ? draftCustomAvatar : customAvatarUrl) || KA_SIGNATURE_AVATAR;
  const totalDuels = Math.max(wins + losses, matchHistory.length);
  const winRate = totalDuels > 0 ? Math.round((wins / totalDuels) * 100) : 0;

  return (
    <div className="flex-1 px-4 sm:px-7 py-5 space-y-4 max-w-[1240px] w-full mx-auto">
      {/* Hidden Custom Avatar File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFilePicked}
        className="hidden"
      />

      {/* Back to Arena Home Breadcrumb */}
      <div>
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span>Back to Arena Lobby</span>
        </button>
      </div>

      {/* TOP PROFILE HEADER CARD (Matches Chess.com Member Header) */}
      <section className="rounded-2xl bg-[#0A0F1C] border border-white/10 overflow-hidden shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start gap-5 min-w-0 flex-1">
            {/* Large Square Avatar (KΛ Signature Avatar or User Custom Upload) */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Click to change profile avatar"
              className="group relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border border-white/15 bg-[#111B2E] shrink-0 cursor-pointer shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
            >
              <img
                src={displayAvatar}
                alt={playerName}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white">
                <Camera className="w-5 h-5 text-[#38BDF8]" />
                <span className="text-[10px] font-bold">Change Photo</span>
              </div>
            </button>

            {/* Member Name, Bio/Status, and Metadata Row */}
            <div className="space-y-2 min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1
                  className="text-2xl sm:text-[28px] font-black text-white tracking-tight truncate"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  {playerName}
                </h1>
                {binaryUid && (
                  <span className="px-2.5 py-0.5 rounded-md bg-[#141D2F] border border-white/12 text-[11px] font-bold text-slate-300">
                    ID: {binaryUid}
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-md bg-blue-500/15 border border-blue-400/35 text-[11px] font-bold text-[#38BDF8]">
                  {tier}
                </span>
              </div>

              <p className="text-sm font-medium text-slate-300">Kollabrix Arena Contender</p>

              {/* Editable Status Line */}
              {editingStatusInline ? (
                <div className="flex items-center gap-2 max-w-md">
                  <input
                    type="text"
                    autoFocus
                    maxLength={70}
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveInlineStatus();
                      if (e.key === 'Escape') setEditingStatusInline(false);
                    }}
                    placeholder="Enter a coding status..."
                    className="flex-1 px-3 py-1 rounded-lg bg-[#0D1424] border border-[#38BDF8]/60 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={saveInlineStatus}
                    className="px-2.5 py-1 rounded-lg bg-[#3B82F6] text-xs font-bold text-white cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDraftStatus(statusText);
                    setEditingStatusInline(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <span>{statusText || 'Enter a status here'}</span>
                  <Pencil className="w-3 h-3 opacity-75" />
                </button>
              )}

              {/* Metadata Strip */}
              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span>
                  <strong className="text-slate-200 font-semibold">2026</strong> Joined
                </span>
                <span>
                  <strong className="text-slate-200 font-semibold">{totalDuels}</strong> Duels
                </span>
                <span>
                  <strong className="text-slate-200 font-semibold">{elo}</strong> ELO
                </span>
                <span className="inline-flex items-center gap-1.5 text-white font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  Online now
                </span>
              </div>
            </div>
          </div>

          {/* Top-Right Edit Profile Button */}
          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className="px-4 py-2 rounded-xl bg-[#141D2F] hover:bg-[#1C2840] border border-white/15 text-xs font-bold text-slate-200 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{isEditing ? 'Close Editor' : 'Edit Profile'}</span>
          </button>
        </div>

        {/* INLINE EDIT PROFILE PANEL (No Preset Avatars — Custom Upload or Default KΛ Avatar Only) */}
        {isEditing && (
          <form
            onSubmit={handleSaveProfile}
            className="mx-5 sm:mx-6 mb-5 p-4 sm:p-5 rounded-2xl bg-[#0D1424] border border-blue-400/30 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Username Field */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Arena Username
                </label>
                <div className="relative">
                  <input
                    type="text"
                    maxLength={25}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-[#070B14] border border-white/15 focus:border-[#38BDF8] focus:outline-none text-sm font-semibold text-white"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {availability === 'checking' && (
                      <Loader2 className="w-4 h-4 text-[#38BDF8] animate-spin" />
                    )}
                    {availability === 'available' && draftName.trim().length >= 3 && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    )}
                    {availability === 'taken' && <XCircle className="w-4 h-4 text-rose-400" />}
                  </div>
                </div>
              </div>

              {/* Status Field */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Profile Status
                </label>
                <input
                  type="text"
                  maxLength={70}
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                  placeholder="e.g. Grinding 1v1 Code Duels in Python"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070B14] border border-white/15 focus:border-[#38BDF8] focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            {/* Avatar Controls: Upload Custom Photo or Reset to Signature KΛ Avatar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-[#162138] hover:bg-[#1E2C4A] border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Upload Custom Avatar</span>
                </button>

                {draftCustomAvatar && (
                  <button
                    type="button"
                    onClick={() => setDraftCustomAvatar('')}
                    className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Use Default KΛ Avatar</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {saveError && <span className="text-xs text-rose-400 mr-2">{saveError}</span>}
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || availability === 'taken'}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] disabled:opacity-50 text-xs font-extrabold text-white cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Profile Sub-Tabs (Overview | Games | Stats) */}
        <div className="px-5 sm:px-6 border-t border-white/[0.07] flex items-center gap-6">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'games', label: `Games (${matchHistory.length})` },
              { id: 'stats', label: 'Stats' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#38BDF8] text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2-COLUMN PROFILE BODY (Matches Chess.com Member Layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT 8 COLS */}
        <div className="lg:col-span-8 space-y-4">
          {activeTab === 'overview' && (
            <div className="rounded-2xl bg-[#0A0F1C] border border-white/10 p-5 flex items-center justify-between gap-4">
              <div>
                <h2
                  className="text-sm font-extrabold text-white"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  Live Coding Duels
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Jump into a ranked 1v1 coding battle to climb the KΛ ARENA ladder.
                </p>
              </div>
              <button
                type="button"
                onClick={onPlayDuel}
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] hover:from-[#60A5FA] hover:to-[#3B82F6] text-xs font-extrabold text-white shrink-0 shadow-[0_0_20px_rgba(59,130,246,0.4)] cursor-pointer"
              >
                Play
              </button>
            </div>
          )}

          {activeTab === 'stats' ? (
            <div className="rounded-2xl bg-[#0A0F1C] border border-white/10 p-5 space-y-4">
              <h2
                className="text-sm font-extrabold text-white"
                style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
              >
                Arena Rating &amp; Combat Stats
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Current ELO', value: `${elo}`, color: 'text-[#38BDF8]' },
                  { label: 'Wins', value: `${wins}`, color: 'text-emerald-400' },
                  { label: 'Losses', value: `${losses}`, color: 'text-rose-400' },
                  { label: 'Win Rate', value: `${winRate}%`, color: 'text-amber-300' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-4 rounded-xl bg-[#0E1526] border border-white/[0.08]"
                  >
                    <div className="text-[11px] font-semibold text-slate-400">{stat.label}</div>
                    <div className={`text-2xl font-black font-mono mt-1 ${stat.color}`}>
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Game History Table Card (Shown on Overview & Games Tabs) */
            <div className="rounded-2xl bg-[#0A0F1C] border border-white/10 overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
                <h2
                  className="text-sm font-extrabold text-white"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  Game History ({matchHistory.length})
                </h2>
              </div>

              {matchHistory.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <Swords className="w-7 h-7 text-slate-500 mx-auto" />
                  <p className="text-xs font-bold text-slate-300">No Coding Duels Recorded Yet</p>
                  <p className="text-[11px] text-slate-500">
                    Every duel you play or leave will appear in your match log here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  <div className="grid grid-cols-12 px-5 py-2.5 bg-[#0D1322] text-[11px] font-semibold text-slate-400">
                    <div className="col-span-2">Mode</div>
                    <div className="col-span-5">Players</div>
                    <div className="col-span-2 text-center">Result</div>
                    <div className="col-span-3 text-right">Date</div>
                  </div>

                  {(activeTab === 'games' ? matchHistory : matchHistory.slice(0, 6)).map((m) => {
                    const isWin = m.outcome === 'win';
                    const isLeft = m.outcome === 'left';
                    const isDraw = m.outcome === 'draw';
                    return (
                      <div
                        key={m.id}
                        className="grid grid-cols-12 items-center px-5 py-3 hover:bg-white/[0.02] transition-colors text-xs"
                      >
                        <div className="col-span-2 flex items-center gap-1.5 text-slate-300 font-semibold">
                          <Zap className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                          <span className="truncate">{formatModeShort(m.arena)}</span>
                        </div>

                        <div className="col-span-5 space-y-1 min-w-0 pr-2">
                          <div className="flex items-center gap-2 truncate">
                            <img
                              src={displayAvatar}
                              alt={playerName}
                              className="w-4 h-4 rounded object-cover shrink-0"
                            />
                            <span className="font-bold text-white truncate">{playerName}</span>
                            <span className="text-[11px] text-slate-400">({m.newElo || elo})</span>
                          </div>
                          <div className="flex items-center gap-2 truncate">
                            <img
                              src={KA_SIGNATURE_AVATAR}
                              alt={m.opponent}
                              className="w-4 h-4 rounded object-cover opacity-80 shrink-0"
                            />
                            <span className="text-slate-300 truncate">{m.opponent}</span>
                          </div>
                        </div>

                        <div className="col-span-2 flex flex-col items-center justify-center">
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] font-extrabold uppercase ${
                              isWin
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                : isLeft
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                                  : isDraw
                                    ? 'bg-slate-500/20 text-slate-300'
                                    : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                            }`}
                          >
                            {isWin ? 'WON' : isLeft ? 'LEFT' : isDraw ? 'DRAW' : 'LOST'}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold mt-0.5 ${
                              m.delta > 0
                                ? 'text-emerald-400'
                                : m.delta < 0
                                  ? 'text-rose-400'
                                  : 'text-slate-500'
                            }`}
                          >
                            {m.delta > 0 ? `+${m.delta}` : m.delta} ELO
                          </span>
                        </div>

                        <div className="col-span-3 text-right text-[11px] text-slate-400">
                          {new Date(m.date).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT 4 COLS (Streak, League, Loadout Theme, Challenge Friend) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Streak & League Card */}
          <div className="rounded-2xl bg-[#0A0F1C] border border-white/10 p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5 text-amber-400 fill-amber-400" />
              </div>
              <div>
                <div
                  className="text-sm font-extrabold text-white"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  {winStreak || 0} Day Streak
                </div>
                <div className="text-[11px] text-slate-400">Active Arena Streak</div>
              </div>
            </div>

            <div className="h-px bg-white/[0.07]" />

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-[#38BDF8]" />
              </div>
              <div>
                <div
                  className="text-sm font-extrabold text-white"
                  style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
                >
                  {tier} League
                </div>
                <div className="text-[11px] text-slate-400">{elo} ELO · Ranked Ladder</div>
              </div>
            </div>
          </div>

          {/* Arena Theme Banner (Coding Equivalent of "Your theme") */}
          <div className="rounded-2xl bg-gradient-to-r from-[#0D1A30] via-[#102342] to-[#0B172B] border border-blue-400/25 px-5 py-3.5 flex items-center justify-between">
            <span className="text-xs font-extrabold text-white">Arena Identity</span>
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 rounded-md bg-[#070B14]/80 border border-cyan-400/30 font-mono text-[10px] font-bold text-[#38BDF8] inline-flex items-center gap-1">
                <Code2 className="w-3 h-3" /> KΛ SENTINEL
              </span>
            </div>
          </div>

          {/* Friends / Challenge Card */}
          <div className="rounded-2xl bg-[#0A0F1C] border border-white/10 p-5 space-y-3.5">
            <h3
              className="text-sm font-extrabold text-white"
              style={{ fontFamily: 'var(--font-arena-display), sans-serif' }}
            >
              Friends
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Challenge friends by username or share a private 1v1 coding duel link.
            </p>
            <button
              type="button"
              onClick={onOpenInvite}
              className="w-full py-2.5 rounded-xl bg-[#141D2F] hover:bg-[#1C2840] border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Challenge Friends</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
