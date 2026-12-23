import { useState, useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Download, Edit3, Check, X, RefreshCw } from 'lucide-react';
import type { PlatformId, SocialPost } from '../types';
import { PLATFORM_LIST, PLATFORMS, formatCompactNumber, getEngagementRate } from '../lib/platforms';
import { syncAnalyticsStatus } from '../services/aiService';
import { PlatformMark } from './PlatformIcon';

interface AnalyticsViewProps {
  posts: SocialPost[];
  onUpdateMetrics: (
    id: string,
    metrics: { impressions: number; likes: number; comments: number; shares: number; clicks: number },
  ) => Promise<void>;
}

export function AnalyticsView({ posts, onUpdateMetrics }: AnalyticsViewProps) {
  const [platformFilter, setPlatformFilter] = useState<'all' | PlatformId>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [draftMetrics, setDraftMetrics] = useState({
    impressions: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    clicks: 0,
  });

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage('');
    try {
      const res = await syncAnalyticsStatus();
      setSyncMessage(res.message);
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Sync check failed.');
    } finally {
      setSyncing(false);
    }
  };

  const publishedPosts = useMemo(
    () =>
      posts
        .filter((p) => p.status === 'published')
        .filter((p) => platformFilter === 'all' || p.platforms.includes(platformFilter))
        .sort((a, b) => (a.publishedAt || a.scheduledAt).localeCompare(b.publishedAt || b.scheduledAt)),
    [posts, platformFilter],
  );

  const totals = useMemo(() => {
    const impressions = publishedPosts.reduce((s, p) => s + (p.impressions || 0), 0);
    const likes = publishedPosts.reduce((s, p) => s + (p.likes || 0), 0);
    const comments = publishedPosts.reduce((s, p) => s + (p.comments || 0), 0);
    const shares = publishedPosts.reduce((s, p) => s + (p.shares || 0), 0);
    const clicks = publishedPosts.reduce((s, p) => s + (p.clicks || 0), 0);
    const engTotal = likes + comments + shares + clicks;
    const rate = impressions > 0 ? (engTotal / impressions) * 100 : 0;
    return { impressions, likes, comments, shares, clicks, engTotal, rate };
  }, [publishedPosts]);

  const timelineData = useMemo(
    () =>
      publishedPosts.map((p) => {
        let label = p.title.slice(0, 12);
        try {
          if (p.publishedAt || p.scheduledAt) {
            label = format(parseISO(p.publishedAt || p.scheduledAt), 'MMM d');
          }
        } catch {
          // keep fallback
        }
        return {
          name: label,
          title: p.title,
          impressions: p.impressions || 0,
          engagements: (p.likes || 0) + (p.comments || 0) + (p.shares || 0) + (p.clicks || 0),
        };
      }),
    [publishedPosts],
  );

  const platformBreakdown = useMemo(() => {
    const map = new Map<PlatformId, { platform: string; impressions: number; engagements: number; posts: number }>();
    for (const p of publishedPosts) {
      const share = Math.max(1, p.platforms.length);
      for (const pl of p.platforms) {
        const cur = map.get(pl) || { platform: PLATFORMS[pl].shortName, impressions: 0, engagements: 0, posts: 0 };
        cur.impressions += Math.round((p.impressions || 0) / share);
        cur.engagements += Math.round(((p.likes || 0) + (p.comments || 0) + (p.shares || 0) + (p.clicks || 0)) / share);
        cur.posts += 1;
        map.set(pl, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.impressions - a.impressions);
  }, [publishedPosts]);

  const exportAnalyticsCsv = () => {
    const headers = ['Title', 'PublishedAt', 'Platforms', 'Impressions', 'Likes', 'Comments', 'Shares', 'Clicks', 'EngagementRate%'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = publishedPosts.map((p) =>
      [
        p.title,
        p.publishedAt || p.scheduledAt,
        p.platforms.join('|'),
        p.impressions,
        p.likes,
        p.comments,
        p.shares,
        p.clicks,
        getEngagementRate(p).toFixed(2),
      ]
        .map(esc)
        .join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `postline-analytics-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Performance analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Aggregates metrics recorded across your published posts. Update values inline or sync via platform APIs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | PlatformId)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">All platforms</option>
            {PLATFORM_LIST.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Checking...' : 'Sync APIs'}
          </button>
          <button
            type="button"
            onClick={exportAnalyticsCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {syncMessage && (
        <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
          {syncMessage}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Impressions', value: formatCompactNumber(totals.impressions) },
          { label: 'Engagements', value: formatCompactNumber(totals.engTotal) },
          { label: 'Engagement Rate', value: `${totals.rate.toFixed(1)}%` },
          { label: 'Total Shares', value: formatCompactNumber(totals.shares) },
          { label: 'Link Clicks', value: formatCompactNumber(totals.clicks) },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Impressions over published posts
          </h3>
          {timelineData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500">
              Publish posts and record impressions to visualize trends.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timelineData}>
                  <defs>
                    <linearGradient id="impFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} opacity={0.4} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Area type="monotone" dataKey="impressions" stroke="#2563EB" strokeWidth={2} fillOpacity={1} fill="url(#impFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Impressions by channel
          </h3>
          {platformBreakdown.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500">
              No channel breakdown available yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={platformBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} opacity={0.4} />
                  <XAxis dataKey="platform" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: 'none',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="impressions" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top Posts Table with Inline Metric Editor */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Published post metrics
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click edit to update numbers manually
          </span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Post</th>
              <th className="px-4 py-3 font-medium">Channels</th>
              <th className="px-4 py-3 font-medium text-right">Impressions</th>
              <th className="px-4 py-3 font-medium text-right">Likes</th>
              <th className="px-4 py-3 font-medium text-right">Comments</th>
              <th className="px-4 py-3 font-medium text-right">Shares</th>
              <th className="px-4 py-3 font-medium text-right">Clicks</th>
              <th className="px-4 py-3 font-medium text-right">Eng. Rate</th>
              <th className="px-4 py-3 font-medium text-right">Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {publishedPosts.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                  No published posts recorded yet.
                </td>
              </tr>
            ) : (
              publishedPosts.map((p) => {
                const isEditing = editingId === p.id;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white max-w-[200px] truncate">
                      {p.title}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {p.platforms.map((pl) => (
                          <PlatformMark key={pl} platform={pl} size="sm" />
                        ))}
                      </div>
                    </td>
                    {isEditing ? (
                      <>
                        {(['impressions', 'likes', 'comments', 'shares', 'clicks'] as const).map((field) => (
                          <td key={field} className="px-2 py-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={draftMetrics[field]}
                              onChange={(e) =>
                                setDraftMetrics((prev) => ({
                                  ...prev,
                                  [field]: Math.max(0, parseInt(e.target.value, 10) || 0),
                                }))
                              }
                              className="w-16 px-1.5 py-1 text-right font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                            />
                          </td>
                        ))}
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">—</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateMetrics(p.id, draftMetrics);
                              setEditingId(null);
                            }}
                            className="p-1 text-emerald-600 hover:bg-emerald-50 rounded mr-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{p.impressions.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{p.likes.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{p.comments.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{p.shares.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{p.clicks.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-blue-700 dark:text-blue-400">
                          {getEngagementRate(p).toFixed(1)}%
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(p.id);
                              setDraftMetrics({
                                impressions: p.impressions,
                                likes: p.likes,
                                comments: p.comments,
                                shares: p.shares,
                                clicks: p.clicks,
                              });
                            }}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                            title="Update metrics"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
