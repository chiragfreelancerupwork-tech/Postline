import { format, parseISO, isFuture } from 'date-fns';
import { Plus, Send, Copy, Trash2, CalendarDays, Layers, ArrowRight } from 'lucide-react';
import type { SocialChannel, SocialPost, QueueSlot, AppView, PublishLog } from '../types';
import { PLATFORMS, formatCompactNumber, getEngagementRate } from '../lib/platforms';
import { PlatformMark, StatusText } from './PlatformIcon';

interface OverviewViewProps {
  channels: SocialChannel[];
  posts: SocialPost[];
  queueSlots: QueueSlot[];
  publishLogs: PublishLog[];
  seeding: boolean;
  onSeedWorkspace: () => void;
  onNavigate: (view: AppView) => void;
  onEditPost: (post: SocialPost) => void;
  onPublishNow: (post: SocialPost) => void;
  onDuplicatePost: (post: SocialPost) => void;
  onDeletePost: (id: string) => void;
}

export function OverviewView({
  channels,
  posts,
  queueSlots,
  publishLogs,
  seeding,
  onSeedWorkspace,
  onNavigate,
  onEditPost,
  onPublishNow,
  onDuplicatePost,
  onDeletePost,
}: OverviewViewProps) {
  const scheduledPosts = posts
    .filter((p) => p.status === 'scheduled' && p.scheduledAt)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  const draftPosts = posts.filter((p) => p.status === 'draft' || p.status === 'in_review');
  const publishedPosts = posts.filter((p) => p.status === 'published');
  const reviewCount = posts.filter((p) => p.status === 'in_review').length;

  const totalImpressions = publishedPosts.reduce((sum, p) => sum + (p.impressions || 0), 0);
  const avgEngagement =
    publishedPosts.length > 0
      ? publishedPosts.reduce((sum, p) => sum + getEngagementRate(p), 0) / publishedPosts.length
      : 0;

  const upcomingCount = scheduledPosts.filter((p) => {
    try {
      return isFuture(parseISO(p.scheduledAt));
    } catch {
      return false;
    }
  }).length;

  if (channels.length === 0 && posts.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center">
        <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-5">
          <CalendarDays className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-2">
          Your scheduling workspace is ready
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto mb-8 leading-relaxed">
          Connect your first social channels and schedule a post, or load a starter workspace with sample channels, media, templates, and calendar posts to explore every feature immediately.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onSeedWorkspace}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            <Layers className="w-4 h-4" />
            {seeding ? 'Loading sample workspace...' : 'Load sample workspace'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('channels')}
            className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900 transition-colors"
          >
            Add channels manually
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Scheduled Posts</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {scheduledPosts.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {upcomingCount} upcoming · {queueSlots.filter((s) => s.enabled).length} queue slots
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Drafts & Review</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {draftPosts.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {reviewCount} awaiting approval
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Connected Channels</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {channels.filter((c) => c.isActive).length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatCompactNumber(channels.reduce((s, c) => s + (c.followersCount || 0), 0))} combined reach
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Recorded Impressions</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {formatCompactNumber(totalImpressions)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {avgEngagement.toFixed(1)}% avg engagement
          </div>
        </div>
      </div>

      {/* Main Split: Upcoming Queue + Channels/Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Upcoming schedule
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Open calendar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {scheduledPosts.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                  No posts are currently scheduled. Draft a new post or assign a queue slot.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('compose')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create post
                </button>
              </div>
            ) : (
              scheduledPosts.slice(0, 6).map((post) => {
                let dateLabel = 'Unscheduled';
                try {
                  dateLabel = format(parseISO(post.scheduledAt), 'MMM d · HH:mm');
                } catch {
                  // fallback
                }
                return (
                  <div
                    key={post.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {dateLabel}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <StatusText status={post.status} />
                        {post.campaign && (
                          <>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">{post.campaign}</span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditPost(post)}
                        className="text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate block w-full"
                      >
                        {post.title}
                      </button>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {post.content}
                      </p>
                      <div className="flex items-center gap-1.5 mt-2">
                        {post.platforms.map((p) => (
                          <PlatformMark key={p} platform={p} size="sm" />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPublishNow(post)}
                        title="Publish now"
                        className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicatePost(post)}
                        title="Duplicate post"
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePost(post.id)}
                        title="Delete post"
                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Drafts needing attention */}
          {draftPosts.length > 0 && (
            <div className="pt-2 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Drafts & pending review
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('approvals')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  Open approvals
                </button>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {draftPosts.slice(0, 4).map((post) => (
                  <div key={post.id} className="p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <StatusText status={post.status} />
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">{post.postType}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditPost(post)}
                        className="text-sm font-medium text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 truncate block text-left"
                      >
                        {post.title}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditPost(post)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right column: Active Channels + Recent Publish Activity */}
        <div className="lg:col-span-4 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Channels
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('channels')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Manage
              </button>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
              {channels.slice(0, 6).map((ch) => (
                <div key={ch.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlatformMark platform={ch.platform} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {ch.handle}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {PLATFORMS[ch.platform].name} · {ch.connectionMode === 'webhook' ? 'Webhook' : 'Sandbox'}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 shrink-0">
                    {formatCompactNumber(ch.followersCount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Recent activity
            </h2>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
              {publishLogs.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                  Publishing and webhook dispatches will appear here.
                </div>
              ) : (
                publishLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="px-4 py-3 text-xs">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-0.5">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {PLATFORMS[log.platform]?.name || log.platform} · {log.action}
                      </span>
                      <span
                        className={
                          log.outcome === 'error'
                            ? 'text-red-600 dark:text-red-400'
                            : log.outcome === 'success'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-blue-600 dark:text-blue-400'
                        }
                      >
                        {log.outcome}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 line-clamp-2">{log.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
