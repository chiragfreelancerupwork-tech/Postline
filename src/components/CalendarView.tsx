import { useState, useMemo, useRef } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay,
  parseISO,
} from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Download,
  Upload,
  Send,
  Copy,
  Trash2,
  X,
} from 'lucide-react';
import type { PlatformId, PostStatus, SocialPost } from '../types';
import { PLATFORM_LIST, PLATFORMS, STATUS_META } from '../lib/platforms';
import { escapeCsvCell, parseCsvPosts } from '../lib/csv';
import { PlatformMark, StatusText } from './PlatformIcon';

interface CalendarViewProps {
  posts: SocialPost[];
  onCreateOnDate: (dateStr: string) => void;
  onEditPost: (post: SocialPost) => void;
  onPublishNow: (post: SocialPost) => void;
  onDuplicatePost: (post: SocialPost) => void;
  onDeletePost: (id: string) => void;
  onReschedulePost: (id: string, newIso: string) => Promise<void>;
  onImportCsvPosts: (rows: Array<{ title: string; content: string; platforms: PlatformId[]; scheduledAt: string; status: PostStatus }>) => Promise<void>;
}

export function CalendarView({
  posts,
  onCreateOnDate,
  onEditPost,
  onPublishNow,
  onDuplicatePost,
  onDeletePost,
  onReschedulePost,
  onImportCsvPosts,
}: CalendarViewProps) {
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'list'>('month');
  const [cursorDate, setCursorDate] = useState(new Date());
  const [platformFilter, setPlatformFilter] = useState<'all' | PlatformId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PostStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPost, setSelectedPost] = useState<SocialPost | null>(null);
  const [rescheduleValue, setRescheduleValue] = useState('');
  const [csvFeedback, setCsvFeedback] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (platformFilter !== 'all' && !p.platforms.includes(platformFilter)) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.content.toLowerCase().includes(q) && !p.campaign.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [posts, platformFilter, statusFilter, searchQuery]);

  const calendarDays = useMemo(() => {
    if (viewMode === 'week') {
      const start = startOfWeek(cursorDate);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const start = startOfWeek(startOfMonth(cursorDate));
    const end = endOfWeek(endOfMonth(cursorDate));
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursorDate, viewMode]);

  const getPostsForDay = (day: Date) =>
    filteredPosts
      .filter((p) => {
        const dt = p.scheduledAt || p.publishedAt;
        if (!dt) return false;
        try {
          return isSameDay(parseISO(dt), day);
        } catch {
          return false;
        }
      })
      .sort((a, b) => (a.scheduledAt || a.publishedAt).localeCompare(b.scheduledAt || b.publishedAt));

  const exportCsv = () => {
    const headers = ['Title', 'Content', 'Platforms', 'Status', 'ScheduledAt', 'Campaign', 'Impressions', 'Likes', 'Comments', 'Shares'];
    const rows = filteredPosts.map((p) =>
      [
        p.title,
        p.content,
        p.platforms.join('|'),
        p.status,
        p.scheduledAt || p.publishedAt || '',
        p.campaign,
        p.impressions,
        p.likes,
        p.comments,
        p.shares,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `postline-calendar-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setCsvFeedback(`Exported ${filteredPosts.length} posts to CSV.`);
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { rows: parsed, error } = parseCsvPosts(text, 20);
      if (error || parsed.length === 0) {
        setCsvFeedback(error || 'No valid post rows found in CSV.');
        return;
      }
      await onImportCsvPosts(parsed);
      setCsvFeedback(`Imported ${parsed.length} posts into your workspace.`);
    } catch (err) {
      setCsvFeedback(err instanceof Error ? err.message : 'Failed to parse CSV.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented View Toggle */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['month', 'week', 'list'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  viewMode === m
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {viewMode !== 'list' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCursorDate((d) => (viewMode === 'week' ? addDays(d, -7) : subMonths(d, 1)))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-display text-sm font-semibold min-w-[130px] text-center text-slate-900 dark:text-white">
                {viewMode === 'week'
                  ? `Week of ${format(startOfWeek(cursorDate), 'MMM d')}`
                  : format(cursorDate, 'MMMM yyyy')}
              </span>
              <button
                type="button"
                onClick={() => setCursorDate((d) => (viewMode === 'week' ? addDays(d, 7) : addMonths(d, 1)))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(new Date())}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Today
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search posts..."
              className="pl-8 pr-3 py-1.5 w-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | PlatformId)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">All platforms</option>
            {PLATFORM_LIST.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PostStatus)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">All statuses</option>
            {(Object.keys(STATUS_META) as PostStatus[]).map((st) => (
              <option key={st} value={st}>{STATUS_META[st].label}</option>
            ))}
          </select>

          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleCsvFile} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {csvFeedback && (
        <p className="text-xs font-medium text-blue-700 dark:text-blue-400">{csvFeedback}</p>
      )}

      {/* Calendar Views */}
      {viewMode !== 'list' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 text-center">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {calendarDays.map((day) => {
              const dayPosts = getPostsForDay(day);
              const isToday = isSameDay(day, new Date());
              const inMonth = viewMode === 'week' || isSameMonth(day, cursorDate);
              const dateStr = format(day, 'yyyy-MM-dd');
              return (
                <div
                  key={dateStr}
                  className={`${
                    viewMode === 'week' ? 'min-h-[260px]' : 'min-h-[120px]'
                  } p-2 border-r border-b border-slate-100 dark:border-slate-800/80 last:border-r-0 flex flex-col gap-1.5 ${
                    inMonth ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/60 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono tabular-nums text-xs w-6 h-6 inline-flex items-center justify-center rounded-md ${
                        isToday
                          ? 'bg-blue-600 text-white font-semibold'
                          : inMonth
                            ? 'text-slate-700 dark:text-slate-300'
                            : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCreateOnDate(dateStr)}
                      title={`Create post for ${dateStr}`}
                      className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1 overflow-y-auto">
                    {dayPosts.map((p) => {
                      const timeText = (() => {
                        try {
                          return format(parseISO(p.scheduledAt || p.publishedAt), 'HH:mm');
                        } catch {
                          return '';
                        }
                      })();
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPost(p);
                            setRescheduleValue(
                              p.scheduledAt ? format(parseISO(p.scheduledAt), "yyyy-MM-dd'T'HH:mm") : `${dateStr}T10:00`,
                            );
                          }}
                          className={`w-full text-left p-1.5 rounded-md border text-[11px] leading-snug transition-colors hover:border-blue-400 ${
                            p.status === 'published'
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900'
                              : p.status === 'in_review'
                                ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900'
                                : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                              {timeText}
                            </span>
                            <div className="flex items-center gap-0.5">
                              {p.platforms.slice(0, 3).map((pl) => (
                                <span
                                  key={pl}
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: PLATFORMS[pl].accent }}
                                  title={PLATFORMS[pl].name}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {p.title}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* High-Density List View */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Post</th>
                <th className="px-4 py-3 font-medium">Channels</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Schedule</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPosts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No posts match your current filters.
                  </td>
                </tr>
              ) : (
                filteredPosts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 max-w-xs">
                      <button
                        type="button"
                        onClick={() => onEditPost(p)}
                        className="font-medium text-slate-900 dark:text-white hover:text-blue-600 truncate block text-left"
                      >
                        {p.title}
                      </button>
                      <div className="text-slate-500 truncate mt-0.5">{p.content}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {p.platforms.map((pl) => (
                          <PlatformMark key={pl} platform={pl} size="sm" />
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusText status={p.status} />
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {p.scheduledAt || p.publishedAt
                        ? format(parseISO(p.scheduledAt || p.publishedAt), 'MMM d, yyyy HH:mm')
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onPublishNow(p)}
                        className="p-1.5 text-slate-500 hover:text-emerald-600"
                        title="Publish now"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicatePost(p)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        title="Duplicate"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePost(p.id)}
                        className="p-1.5 text-slate-500 hover:text-red-600"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Inspector Modal for Clicked Calendar Post */}
      {selectedPost && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-1"><StatusText status={selectedPost.status} /></div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {selectedPost.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {selectedPost.platforms.map((pl) => (
                <PlatformMark key={pl} platform={pl} size="sm" />
              ))}
              {selectedPost.campaign && (
                <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                  · {selectedPost.campaign}
                </span>
              )}
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto bg-slate-50 dark:bg-slate-950 rounded-lg p-3 border border-slate-200 dark:border-slate-800">
              {selectedPost.content}
            </p>

            {/* Quick reschedule */}
            <div className="flex items-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Reschedule date & time
                </label>
                <input
                  type="datetime-local"
                  value={rescheduleValue}
                  onChange={(e) => setRescheduleValue(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!rescheduleValue) return;
                  await onReschedulePost(selectedPost.id, new Date(rescheduleValue).toISOString());
                  setSelectedPost(null);
                }}
                className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
              >
                Move post
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onEditPost(selectedPost);
                    setSelectedPost(null);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Open in Composer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPublishNow(selectedPost);
                    setSelectedPost(null);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium hover:bg-slate-800"
                >
                  Publish now
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onDeletePost(selectedPost.id);
                  setSelectedPost(null);
                }}
                className="px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
