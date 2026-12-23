import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Plus, Trash2, Pause, Play, RefreshCw } from 'lucide-react';
import type { PlatformId, QueueSlot } from '../types';
import { DAYS_FULL, PLATFORM_LIST } from '../lib/platforms';
import { fetchSchedulerStatus } from '../services/aiService';
import { PlatformMark } from './PlatformIcon';

interface QueueViewProps {
  queueSlots: QueueSlot[];
  queuePaused: boolean;
  autoDispatchEnabled: boolean;
  duePostsCount: number;
  runningQueue: boolean;
  onTogglePause: () => Promise<void>;
  onToggleAutoDispatch: () => Promise<void>;
  onRunDuePosts: () => Promise<void>;
  onCreateSlot: (slot: Omit<QueueSlot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleSlot: (id: string, enabled: boolean) => Promise<void>;
  onDeleteSlot: (id: string) => Promise<void>;
}

export function QueueView({
  queueSlots,
  queuePaused,
  autoDispatchEnabled,
  duePostsCount,
  runningQueue,
  onTogglePause,
  onToggleAutoDispatch,
  onRunDuePosts,
  onCreateSlot,
  onToggleSlot,
  onDeleteSlot,
}: QueueViewProps) {
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [time, setTime] = useState('09:30');
  const [label, setLabel] = useState('');
  const [platforms, setPlatforms] = useState<PlatformId[]>(['instagram', 'linkedin']);
  const [schedStatus, setSchedStatus] = useState<{ lastTickAt: string; tickCount: number; dispatchedCount: number } | null>(null);

  useEffect(() => {
    fetchSchedulerStatus()
      .then((res) => setSchedStatus({ lastTickAt: res.lastTickAt, tickCount: res.tickCount, dispatchedCount: res.dispatchedCount }))
      .catch(() => {});
  }, [runningQueue]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateSlot({
      dayOfWeek,
      time,
      label: label.trim() || `${DAYS_FULL[dayOfWeek]} ${time}`,
      platforms,
      enabled: true,
    });
    setLabel('');
  };

  return (
    <div className="space-y-6">
      {/* Auto-Scheduler Runner Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Posting queue & auto-scheduler
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Define recurring weekly slots and let the background runner dispatch due posts automatically when active.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={runningQueue}
              onClick={onRunDuePosts}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${runningQueue ? 'animate-spin' : ''}`} />
              {runningQueue ? 'Running...' : `Dispatch due (${duePostsCount})`}
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                queuePaused
                  ? 'border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30'
                  : 'border-amber-300 text-amber-700 dark:border-amber-800 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/30'
              }`}
            >
              {queuePaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {queuePaused ? 'Resume queue' : 'Pause queue'}
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoDispatchEnabled}
              onChange={onToggleAutoDispatch}
              className="rounded"
            />
            Automatically dispatch due scheduled posts every 60 seconds while workspace is open
          </label>
          <span className="font-mono tabular-nums text-slate-500">
            Last server tick: {schedStatus ? format(new Date(schedStatus.lastTickAt), 'HH:mm:ss') : '—'} · Runs: {schedStatus?.dispatchedCount ?? 0}
          </span>
        </div>
      </div>

      {/* Add slot form */}
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Day</label>
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {DAYS_FULL.map((d, idx) => (
                <option key={d} value={idx}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Time</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Slot name</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Morning Update"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add slot
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500 mr-1">Channels:</span>
          {PLATFORM_LIST.map((p) => {
            const active = platforms.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  setPlatforms((prev) =>
                    prev.includes(p.id) ? (prev.length > 1 ? prev.filter((x) => x !== p.id) : prev) : [...prev, p.id],
                  )
                }
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                {p.shortName}
              </button>
            );
          })}
        </div>
      </form>

      {/* Weekly Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {DAYS_FULL.map((dayName, dow) => {
          const slots = queueSlots
            .filter((s) => s.dayOfWeek === dow)
            .sort((a, b) => a.time.localeCompare(b.time));
          return (
            <div
              key={dayName}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">{dayName}</h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">{slots.length} slots</span>
              </div>
              {slots.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">No recurring slots set.</p>
              ) : (
                <div className="space-y-2">
                  {slots.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 py-2 border-t border-slate-100 dark:border-slate-800 first:border-t-0"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`font-mono tabular-nums text-xs font-semibold ${s.enabled ? 'text-slate-900 dark:text-white' : 'text-slate-400 line-through'}`}>
                            {s.time}
                          </span>
                          <span className="text-xs text-slate-500 truncate">{s.label}</span>
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          {s.platforms.map((pl) => (
                            <PlatformMark key={pl} platform={pl} size="sm" />
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="checkbox"
                          checked={s.enabled}
                          onChange={(e) => onToggleSlot(s.id, e.target.checked)}
                          className="rounded"
                          aria-label={`Enable slot ${s.label}`}
                        />
                        <button
                          type="button"
                          onClick={() => onDeleteSlot(s.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
