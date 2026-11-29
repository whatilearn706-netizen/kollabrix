'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, RotateCcw, Search, Target } from 'lucide-react';
import type { ArenaBountyDef } from '@/lib/arena/bountyCatalog';

interface ScheduleDay {
  date: string;
  isOverridden: boolean;
  bounties: ArenaBountyDef[];
}

export function AdminArenaBountyTab() {
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [scheduleDays, setScheduleDays] = useState<ScheduleDay[]>([]);
  const [catalog, setCatalog] = useState<ArenaBountyDef[]>([]);
  const [dayBounties, setDayBounties] = useState<ArenaBountyDef[]>([]);
  const [isOverridden, setIsOverridden] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const loadSchedule = useCallback(async (date: string) => {
    try {
      const res = await fetch(
        `/api/arena/bounties?date=${encodeURIComponent(date)}&schedule=1&_t=${Date.now()}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (data?.success) {
        setDayBounties(data.bounties || []);
        setIsOverridden(Boolean(data.isOverridden));
        setSelectedIds((data.bounties || []).map((b: ArenaBountyDef) => b.id));
        if (Array.isArray(data.scheduleDays)) setScheduleDays(data.scheduleDays);
        if (Array.isArray(data.catalog)) setCatalog(data.catalog);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadSchedule(selectedDate);
  }, [selectedDate, loadSchedule]);

  const togglePick = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  };

  const handleSaveOverride = async () => {
    if (selectedIds.length === 0) return;
    setSaving(true);
    setNotice('');
    try {
      const res = await fetch('/api/arena/bounties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_date_schedule',
          date: selectedDate,
          bountyIds: selectedIds.slice(0, 5),
        }),
      });
      if (res.ok) {
        setNotice(`Saved ${selectedIds.length} bounties for ${selectedDate} (live for all users).`);
        await loadSchedule(selectedDate);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetDate = async () => {
    setSaving(true);
    setNotice('');
    try {
      const res = await fetch('/api/arena/bounties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_date_schedule', date: selectedDate }),
      });
      if (res.ok) {
        setNotice(`Reverted ${selectedDate} to automatic 100-bounty daily rotation.`);
        await loadSchedule(selectedDate);
      }
    } finally {
      setSaving(false);
    }
  };

  const filteredCatalog = catalog.filter((b) => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return true;
    return (
      b.id.toLowerCase().includes(q) ||
      b.title.toLowerCase().includes(q) ||
      b.metric.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-charcoal-900 border border-charcoal-750 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-cyan-400" />
              Arena Bounty Schedule (100-Bounty Pool · Max 5/Day)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Every user receives the exact same 1–5 daily bounties for each calendar date. Click any date to inspect or override.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-cyan-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-charcoal-950 border border-charcoal-700 text-xs font-mono text-white"
            />
          </div>
        </div>

        {notice && (
          <div className="px-3.5 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono text-emerald-200">
            {notice}
          </div>
        )}

        {/* Selected Date Active Bounties */}
        <div className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-white">
                Active Bounties on {selectedDate} ({dayBounties.length}/5)
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                  isOverridden
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                }`}
              >
                {isOverridden ? 'ADMIN OVERRIDE' : 'AUTO ROTATION'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {isOverridden && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleResetDate}
                  className="px-3 py-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-xs font-mono text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Auto
                </button>
              )}
              <button
                type="button"
                disabled={saving || selectedIds.length === 0}
                onClick={handleSaveOverride}
                className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-black cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : `Save Picked (${selectedIds.length}/5)`}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {dayBounties.map((b) => (
              <div
                key={b.id}
                className="p-3 rounded-lg bg-charcoal-900 border border-charcoal-750 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{b.title}</p>
                  <p className="text-[10px] font-mono text-slate-400">
                    {b.id} · Target: {b.target}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px] font-bold shrink-0">
                  {b.reward}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 14-Day Schedule Matrix */}
      <div className="p-5 rounded-2xl bg-charcoal-900 border border-charcoal-750 space-y-3">
        <h3 className="text-sm font-black text-white uppercase tracking-wider font-mono">
          14-Day Date Schedule (What Every User Sees)
        </h3>
        <div className="divide-y divide-charcoal-800 max-h-[380px] overflow-y-auto">
          {scheduleDays.map((day) => (
            <button
              key={day.date}
              type="button"
              onClick={() => setSelectedDate(day.date)}
              className={`w-full py-2.5 px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                day.date === selectedDate ? 'bg-cyan-500/10' : 'hover:bg-charcoal-800/50'
              }`}
            >
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-xs font-black text-white">{day.date}</span>
                <span className="px-1.5 py-0.5 rounded bg-charcoal-800 text-[10px] font-mono text-cyan-300">
                  {day.bounties.length} bounties
                </span>
                {day.isOverridden && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[9px] font-mono text-amber-300">
                    CUSTOM
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {day.bounties.map((b) => (
                  <span
                    key={b.id}
                    className="px-2 py-0.5 rounded bg-charcoal-950 border border-charcoal-750 text-[10px] font-mono text-slate-300"
                  >
                    {b.title} ({b.reward})
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Full 100-Bounty Pool Picker */}
      <div className="p-5 rounded-2xl bg-charcoal-900 border border-charcoal-750 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-black text-white uppercase tracking-wider font-mono">
            All {catalog.length} Arena Bounties (Click up to 5 for {selectedDate})
          </h3>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Filter 100 bounties..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-charcoal-950 border border-charcoal-700 text-xs font-mono text-white"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[360px] overflow-y-auto pr-1">
          {filteredCatalog.map((b) => {
            const picked = selectedIds.includes(b.id);
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => togglePick(b.id)}
                className={`p-2.5 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  picked
                    ? 'bg-cyan-500/15 border-cyan-400/60 text-white'
                    : 'bg-charcoal-950 border-charcoal-800 hover:border-charcoal-600 text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold truncate">{b.title}</p>
                  <p className="text-[9.5px] font-mono text-slate-400">
                    {b.id} · {b.reward}
                  </p>
                </div>
                {picked && <Check className="w-4 h-4 text-cyan-300 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
