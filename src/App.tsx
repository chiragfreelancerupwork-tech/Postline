import { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  PenSquare,
  CalendarDays,
  Clock,
  BarChart3,
  Wand2,
  Image as ImageIcon,
  FileText,
  CheckSquare,
  Share2,
  Settings,
  Plus,
  Menu,
  X,
  Moon,
  Sun,
  LogOut,
  Inbox,
  Users,
  CreditCard,
} from 'lucide-react';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  ensureUserProfile,
  updateUserProfile,
  fetchWorkspaceData,
  createChannel,
  updateChannel,
  deleteChannel,
  savePost,
  updatePostFields,
  deletePost,
  createQueueSlot,
  toggleQueueSlot,
  deleteQueueSlot,
  createMediaAsset,
  deleteMediaAsset,
  createTemplate,
  deleteTemplate,
  createCampaign,
  deleteCampaign,
  addPublishLog,
  createTeamMember,
  updateTeamMember,
  deleteTeamMember,
  createInboxMessage,
  updateInboxMessage,
  deleteInboxMessage,
  seedStarterWorkspace,
} from './services/firestoreService';
import {
  dispatchPublishWebhook,
  publishDirectToPlatforms,
  fetchPlatformStatuses,
  recordSchedulerDispatch,
} from './services/aiService';
import type {
  AppView,
  UserProfile,
  SocialChannel,
  SocialPost,
  QueueSlot,
  MediaAsset,
  PostTemplate,
  Campaign,
  PublishLog,
  TeamMember,
  InboxMessage,
  PlanTier,
  PlatformId,
  PostStatus,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingAuthView } from './components/LandingAuthView';
import { OverviewView } from './components/OverviewView';
import { ComposerView } from './components/ComposerView';
import { CalendarView } from './components/CalendarView';
import { QueueView } from './components/QueueView';
import { AnalyticsView } from './components/AnalyticsView';
import { AiStudioView } from './components/AiStudioView';
import { InboxView } from './components/InboxView';
import { TeamView } from './components/TeamView';
import { BillingView } from './components/BillingView';
import { MediaLibraryView, TemplatesView, ApprovalsView } from './components/MediaTemplatesView';
import { ChannelsView, SettingsView } from './components/ChannelsSettingsView';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'compose', label: 'Compose', icon: PenSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'queue', label: 'Queue', icon: Clock },
  { id: 'ai_studio', label: 'AI Studio', icon: Wand2 },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'approvals', label: 'Approvals', icon: CheckSquare },
  { id: 'media', label: 'Media Library', icon: ImageIcon },
  { id: 'templates', label: 'Templates', icon: FileText },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'channels', label: 'Channels', icon: Share2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const VIEW_TITLES: Record<AppView, string> = {
  overview: 'Overview',
  compose: 'Compose post',
  calendar: 'Content calendar',
  queue: 'Posting queue',
  ai_studio: 'AI Studio',
  analytics: 'Analytics',
  inbox: 'Social inbox',
  approvals: 'Approvals',
  media: 'Media library',
  templates: 'Templates & hashtags',
  team: 'Team & roles',
  billing: 'Plans & usage',
  channels: 'Connected channels',
  settings: 'Settings',
};

function WorkspaceApp() {
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('postline-theme') === 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('postline-theme', dark ? 'dark' : 'light');
  }, [dark]);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [channels, setChannels] = useState<SocialChannel[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [queueSlots, setQueueSlots] = useState<QueueSlot[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [templates, setTemplates] = useState<PostTemplate[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [publishLogs, setPublishLogs] = useState<PublishLog[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [inboxMessages, setInboxMessages] = useState<InboxMessage[]>([]);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [runningQueue, setRunningQueue] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [view, setView] = useState<AppView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Composer handoff state
  const [editingPost, setEditingPost] = useState<SocialPost | null>(null);
  const [composerDate, setComposerDate] = useState<string | null>(null);
  const [composerDraftText, setComposerDraftText] = useState<string | null>(null);
  const [composerMediaUrl, setComposerMediaUrl] = useState<string | null>(null);

  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null);

  const notify = useCallback((msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ msg, tone });
    setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 3500);
  }, []);

  const loadAll = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoadingData(true);
    try {
      const [prof, data] = await Promise.all([ensureUserProfile(), fetchWorkspaceData()]);
      setProfile(prof);
      setChannels(data.channels);
      setPosts(data.posts);
      setQueueSlots(data.queueSlots);
      setMediaAssets(data.mediaAssets);
      setTemplates(data.templates);
      setCampaigns(data.campaigns);
      setPublishLogs(data.publishLogs);
      setTeamMembers(data.teamMembers);
      setInboxMessages(data.inboxMessages);
      fetchPlatformStatuses()
        .then((res) => setStripeConfigured(res.stripeConfigured))
        .catch(() => {});
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load workspace data.', 'err');
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (authReady && user) {
      loadAll();
    } else if (authReady && !user) {
      setProfile(null);
      setChannels([]);
      setPosts([]);
      setQueueSlots([]);
      setMediaAssets([]);
      setTemplates([]);
      setCampaigns([]);
      setPublishLogs([]);
      setTeamMembers([]);
      setInboxMessages([]);
    }
  }, [authReady, user, loadAll]);

  const handleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSeedWorkspace = async () => {
    setSeeding(true);
    try {
      await seedStarterWorkspace();
      await loadAll();
      notify('Sample workspace loaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load sample workspace.', 'err');
    } finally {
      setSeeding(false);
    }
  };

  const dispatchPostLiveOrWebhook = useCallback(
    async (post: SocialPost) => {
      // 1. Try direct server platform API adapters first (uses server env tokens only)
      try {
        const results = await publishDirectToPlatforms({
          content: post.content,
          platformOverrides: post.platformOverrides,
          platforms: post.platforms,
          mediaUrls: post.mediaUrls,
          linkUrl: post.linkUrl,
        });
        for (const r of results) {
          const outcome = r.status === 'published' ? 'success' : r.status === 'error' ? 'error' : 'simulated';
          const log = await addPublishLog({
            postId: post.id,
            platform: (r.platform as PlatformId) || post.platforms[0] || 'instagram',
            channelHandle: channels.find((c) => c.platform === r.platform)?.handle || 'direct-api',
            action: 'publish',
            outcome,
            message: r.message,
          });
          setPublishLogs((prev) => [log, ...prev]);
        }
      } catch {
        // continue to webhook check
      }

      // 2. Also fire outbound HTTPS webhook if configured in Settings
      const url = profile?.webhookUrl?.trim();
      if (url) {
        try {
          const res = await dispatchPublishWebhook({
            webhookUrl: url,
            payload: {
              event: 'postline.publish',
              postId: post.id,
              title: post.title,
              content: post.content,
              platforms: post.platforms,
              mediaUrls: post.mediaUrls,
              scheduledAt: post.scheduledAt,
            },
          });
          const log = await addPublishLog({
            postId: post.id,
            platform: post.platforms[0] || 'instagram',
            channelHandle: 'webhook',
            action: 'webhook',
            outcome: res.ok ? 'success' : 'error',
            message: res.ok ? `Webhook delivered (${res.status}).` : `Webhook returned HTTP ${res.status}.`,
          });
          setPublishLogs((prev) => [log, ...prev]);
        } catch (err) {
          const log = await addPublishLog({
            postId: post.id,
            platform: post.platforms[0] || 'instagram',
            channelHandle: 'webhook',
            action: 'webhook',
            outcome: 'error',
            message: err instanceof Error ? err.message : 'Webhook delivery failed.',
          });
          setPublishLogs((prev) => [log, ...prev]);
        }
      }
    },
    [channels, profile?.webhookUrl],
  );

  const dueScheduledPosts = posts.filter((p) => {
    if (p.status !== 'scheduled' || !p.scheduledAt) return false;
    const t = new Date(p.scheduledAt).getTime();
    return !Number.isNaN(t) && t <= Date.now();
  });

  const handleRunDuePosts = useCallback(async () => {
    if (dueScheduledPosts.length === 0 || runningQueue) return;
    setRunningQueue(true);
    try {
      let count = 0;
      for (const p of dueScheduledPosts) {
        const nowIso = new Date().toISOString();
        await updatePostFields(p.id, { status: 'published', publishedAt: nowIso });
        const updated = { ...p, status: 'published' as PostStatus, publishedAt: nowIso };
        setPosts((prev) => prev.map((x) => (x.id === p.id ? updated : x)));
        await dispatchPostLiveOrWebhook(updated);

        // Recycle evergreen post forward if enabled
        if (p.evergreen && p.recycleDays > 0) {
          const nextDate = new Date();
          nextDate.setDate(nextDate.getDate() + p.recycleDays);
          const recycled = await savePost({
            title: `${p.title} (Recycled)`,
            content: p.content,
            platformOverrides: p.platformOverrides,
            platforms: p.platforms,
            channelIds: p.channelIds,
            mediaUrls: p.mediaUrls,
            threadSlides: p.threadSlides,
            firstComment: p.firstComment,
            linkUrl: p.linkUrl,
            campaign: p.campaign,
            postType: p.postType,
            status: 'scheduled',
            scheduledAt: nextDate.toISOString(),
            publishedAt: '',
            evergreen: true,
            recycleDays: p.recycleDays,
            impressions: 0,
            likes: 0,
            comments: 0,
            shares: 0,
            clicks: 0,
            notes: p.notes,
            aiGenerated: p.aiGenerated,
          });
          setPosts((prev) => [recycled, ...prev]);
        }
        count += 1;
      }
      await recordSchedulerDispatch(count).catch(() => {});
      notify(`Dispatched ${count} scheduled post${count === 1 ? '' : 's'}.`);
    } finally {
      setRunningQueue(false);
    }
  }, [dueScheduledPosts, runningQueue, dispatchPostLiveOrWebhook, notify]);

  // Automatic 60-second client-assisted queue runner when enabled
  useEffect(() => {
    if (!profile?.autoDispatchEnabled || profile?.queuePaused) return;
    const timer = setInterval(() => {
      if (dueScheduledPosts.length > 0 && !runningQueue) {
        handleRunDuePosts();
      }
    }, 60_000);
    return () => clearInterval(timer);
  }, [profile?.autoDispatchEnabled, profile?.queuePaused, dueScheduledPosts.length, runningQueue, handleRunDuePosts]);

  const dispatchIfWebhook = dispatchPostLiveOrWebhook;

  const handleSavePost = async (
    data: Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    options?: { publishNow?: boolean },
  ) => {
    const saved = await savePost(data, existingId);
    setPosts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
    });
    if (options?.publishNow) {
      await dispatchIfWebhook(saved);
    }
    setEditingPost(null);
    setComposerDate(null);
    setComposerDraftText(null);
    setComposerMediaUrl(null);
    notify(options?.publishNow ? 'Post published and logged.' : data.status === 'scheduled' ? 'Post scheduled.' : 'Post saved.');
  };

  const handlePublishNow = async (post: SocialPost) => {
    const nowIso = new Date().toISOString();
    await updatePostFields(post.id, { status: 'published', publishedAt: nowIso });
    const updated = { ...post, status: 'published' as PostStatus, publishedAt: nowIso };
    setPosts((prev) => prev.map((p) => (p.id === post.id ? updated : p)));
    await dispatchIfWebhook(updated);
    notify('Post published and recorded.');
  };

  const handleDuplicatePost = async (post: SocialPost) => {
    const copy = await savePost({
      title: `${post.title} (Copy)`,
      content: post.content,
      platformOverrides: post.platformOverrides,
      platforms: post.platforms,
      channelIds: post.channelIds,
      mediaUrls: post.mediaUrls,
      threadSlides: post.threadSlides,
      firstComment: post.firstComment,
      linkUrl: post.linkUrl,
      campaign: post.campaign,
      postType: post.postType,
      status: 'draft',
      scheduledAt: '',
      publishedAt: '',
      evergreen: post.evergreen,
      recycleDays: post.recycleDays,
      impressions: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      clicks: 0,
      notes: post.notes,
      aiGenerated: post.aiGenerated,
    });
    setPosts((prev) => [copy, ...prev]);
    notify('Post duplicated as draft.');
  };

  const handleDeletePost = async (id: string) => {
    await deletePost(id);
    setPosts((prev) => prev.filter((p) => p.id !== id));
    notify('Post deleted.');
  };

  const openBlankComposer = (opts?: { date?: string; text?: string; media?: string }) => {
    setEditingPost(null);
    setComposerDate(opts?.date || null);
    setComposerDraftText(opts?.text || null);
    setComposerMediaUrl(opts?.media || null);
    setView('compose');
    setMobileMenuOpen(false);
  };

  const openEditComposer = (post: SocialPost) => {
    setEditingPost(post);
    setComposerDate(null);
    setComposerDraftText(null);
    setComposerMediaUrl(null);
    setView('compose');
    setMobileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Loading Postline...
      </div>
    );
  }

  if (!user) {
    return <LandingAuthView onSignIn={handleSignIn} signingIn={signingIn} authError={authError} />;
  }

  const reviewBadgeCount = posts.filter((p) => p.status === 'in_review').length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setView('overview')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
          >
            Postline
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'compose') {
                    openBlankComposer();
                  } else {
                    setView(item.id);
                  }
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'approvals' && reviewBadgeCount > 0 && (
                  <span className="font-mono tabular-nums text-xs text-amber-700 dark:text-amber-400">
                    {reviewBadgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
              {profile?.displayName || user.displayName || 'Account'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{profile?.workspaceName || 'Studio'}</div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <span className="font-display text-lg font-bold text-slate-900 dark:text-white">Postline</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'compose') {
                        openBlankComposer();
                      } else {
                        setView(item.id);
                        setMobileMenuOpen(false);
                      }
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="flex-1 bg-slate-950/40" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-white truncate">
              {VIEW_TITLES[view]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900"
              title="Toggle light/dark theme"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => openBlankComposer()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              New post
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {loadingData ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {view === 'overview' && (
                <OverviewView
                  channels={channels}
                  posts={posts}
                  queueSlots={queueSlots}
                  publishLogs={publishLogs}
                  seeding={seeding}
                  onSeedWorkspace={handleSeedWorkspace}
                  onNavigate={setView}
                  onEditPost={openEditComposer}
                  onPublishNow={handlePublishNow}
                  onDuplicatePost={handleDuplicatePost}
                  onDeletePost={handleDeletePost}
                />
              )}

              {view === 'compose' && (
                <ComposerView
                  key={editingPost?.id || `${composerDate || ''}_${composerDraftText?.slice(0, 12) || ''}_${composerMediaUrl || ''}`}
                  initialPost={editingPost}
                  initialDate={composerDate}
                  initialDraftText={composerDraftText}
                  initialMediaUrl={composerMediaUrl}
                  channels={channels}
                  mediaAssets={mediaAssets}
                  templates={templates}
                  campaigns={campaigns}
                  queueSlots={queueSlots}
                  onSavePost={handleSavePost}
                  onCancelEdit={() => openBlankComposer()}
                />
              )}

              {view === 'calendar' && (
                <CalendarView
                  posts={posts}
                  onCreateOnDate={(dateStr) => openBlankComposer({ date: dateStr })}
                  onEditPost={openEditComposer}
                  onPublishNow={handlePublishNow}
                  onDuplicatePost={handleDuplicatePost}
                  onDeletePost={handleDeletePost}
                  onReschedulePost={async (id, newIso) => {
                    await updatePostFields(id, { scheduledAt: newIso, status: 'scheduled' });
                    setPosts((prev) =>
                      prev.map((p) => (p.id === id ? { ...p, scheduledAt: newIso, status: 'scheduled' } : p)),
                    );
                    notify('Post rescheduled.');
                  }}
                  onImportCsvPosts={async (rows) => {
                    const created: SocialPost[] = [];
                    for (const r of rows) {
                      const saved = await savePost({
                        title: r.title,
                        content: r.content,
                        platformOverrides: {},
                        platforms: r.platforms,
                        channelIds: channels.filter((c) => r.platforms.includes(c.platform)).map((c) => c.id),
                        mediaUrls: [],
                        threadSlides: [],
                        firstComment: '',
                        linkUrl: '',
                        campaign: '',
                        postType: 'post',
                        status: r.status,
                        scheduledAt: r.scheduledAt,
                        publishedAt: '',
                        evergreen: false,
                        recycleDays: 0,
                        impressions: 0,
                        likes: 0,
                        comments: 0,
                        shares: 0,
                        clicks: 0,
                        notes: '',
                        aiGenerated: false,
                      });
                      created.push(saved);
                    }
                    setPosts((prev) => [...created, ...prev]);
                  }}
                />
              )}

              {view === 'queue' && (
                <QueueView
                  queueSlots={queueSlots}
                  queuePaused={Boolean(profile?.queuePaused)}
                  autoDispatchEnabled={Boolean(profile?.autoDispatchEnabled)}
                  duePostsCount={dueScheduledPosts.length}
                  runningQueue={runningQueue}
                  onTogglePause={async () => {
                    const next = !profile?.queuePaused;
                    await updateUserProfile({ queuePaused: next });
                    setProfile((prev) => (prev ? { ...prev, queuePaused: next } : prev));
                    notify(next ? 'Posting queue paused.' : 'Posting queue resumed.');
                  }}
                  onToggleAutoDispatch={async () => {
                    const next = !profile?.autoDispatchEnabled;
                    await updateUserProfile({ autoDispatchEnabled: next });
                    setProfile((prev) => (prev ? { ...prev, autoDispatchEnabled: next } : prev));
                    notify(next ? 'Auto-dispatch enabled.' : 'Auto-dispatch disabled.');
                  }}
                  onRunDuePosts={handleRunDuePosts}
                  onCreateSlot={async (slot) => {
                    const created = await createQueueSlot(slot);
                    setQueueSlots((prev) => [...prev, created]);
                    notify('Queue slot added.');
                  }}
                  onToggleSlot={async (id, enabled) => {
                    await toggleQueueSlot(id, enabled);
                    setQueueSlots((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
                  }}
                  onDeleteSlot={async (id) => {
                    await deleteQueueSlot(id);
                    setQueueSlots((prev) => prev.filter((s) => s.id !== id));
                    notify('Queue slot removed.');
                  }}
                />
              )}

              {view === 'inbox' && (
                <InboxView
                  messages={inboxMessages}
                  onCreateMessage={async (msg) => {
                    const created = await createInboxMessage(msg);
                    setInboxMessages((prev) => [created, ...prev]);
                    notify('Message added to inbox.');
                  }}
                  onReplyMessage={async (id, replyText, status) => {
                    await updateInboxMessage(id, { replyText, status });
                    setInboxMessages((prev) =>
                      prev.map((m) => (m.id === id ? { ...m, replyText, status } : m)),
                    );
                    notify(status === 'archived' ? 'Message archived.' : 'Reply saved.');
                  }}
                  onDeleteMessage={async (id) => {
                    await deleteInboxMessage(id);
                    setInboxMessages((prev) => prev.filter((m) => m.id !== id));
                    notify('Message deleted.');
                  }}
                />
              )}

              {view === 'team' && profile && (
                <TeamView
                  profile={profile}
                  members={teamMembers}
                  onInviteMember={async (m) => {
                    const created = await createTeamMember(m);
                    setTeamMembers((prev) => [...prev, created]);
                    notify('Team member added.');
                  }}
                  onUpdateMember={async (id, patch) => {
                    await updateTeamMember(id, patch);
                    setTeamMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
                    notify('Member updated.');
                  }}
                  onDeleteMember={async (id) => {
                    await deleteTeamMember(id);
                    setTeamMembers((prev) => prev.filter((m) => m.id !== id));
                    notify('Member removed.');
                  }}
                />
              )}

              {view === 'billing' && (
                <BillingView
                  currentPlan={(profile?.planTier as PlanTier) || 'free'}
                  usage={{
                    channels: channels.length,
                    posts: posts.length,
                    seats: teamMembers.length + 1,
                    media: mediaAssets.length,
                  }}
                  stripeConfigured={stripeConfigured}
                  onSelectPlan={async (tier) => {
                    await updateUserProfile({ planTier: tier });
                    setProfile((prev) => (prev ? { ...prev, planTier: tier } : prev));
                    notify(`Switched workspace plan to ${tier}.`);
                  }}
                />
              )}

              {view === 'ai_studio' && (
                <AiStudioView
                  onSendToComposer={(text) => openBlankComposer({ text })}
                  onSaveTemplate={async (name, category, content, platforms) => {
                    const created = await createTemplate({ name, category, content, platforms });
                    setTemplates((prev) => [created, ...prev]);
                    notify('Saved to Templates.');
                  }}
                />
              )}

              {view === 'analytics' && (
                <AnalyticsView
                  posts={posts}
                  onUpdateMetrics={async (id, metrics) => {
                    await updatePostFields(id, metrics);
                    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, ...metrics } : p)));
                    notify('Post metrics updated.');
                  }}
                />
              )}

              {view === 'approvals' && (
                <ApprovalsView
                  posts={posts}
                  onApprove={async (post) => {
                    const nextStatus: PostStatus = post.scheduledAt ? 'scheduled' : 'approved';
                    await updatePostFields(post.id, { status: nextStatus });
                    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, status: nextStatus } : p)));
                    notify(nextStatus === 'scheduled' ? 'Approved and scheduled.' : 'Approved.');
                  }}
                  onRequestChanges={async (post, note) => {
                    await updatePostFields(post.id, { status: 'draft', notes: note });
                    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, status: 'draft', notes: note } : p)));
                    notify('Returned to draft with notes.');
                  }}
                  onEditPost={openEditComposer}
                />
              )}

              {view === 'media' && (
                <MediaLibraryView
                  assets={mediaAssets}
                  onAddAsset={async (asset) => {
                    const created = await createMediaAsset(asset);
                    setMediaAssets((prev) => [created, ...prev]);
                    notify('Media asset saved.');
                  }}
                  onDeleteAsset={async (id) => {
                    await deleteMediaAsset(id);
                    setMediaAssets((prev) => prev.filter((a) => a.id !== id));
                    notify('Media asset deleted.');
                  }}
                  onUseInComposer={(url) => openBlankComposer({ media: url })}
                />
              )}

              {view === 'templates' && (
                <TemplatesView
                  templates={templates}
                  onCreateTemplate={async (tpl) => {
                    const created = await createTemplate(tpl);
                    setTemplates((prev) => [created, ...prev]);
                    notify('Template saved.');
                  }}
                  onDeleteTemplate={async (id) => {
                    await deleteTemplate(id);
                    setTemplates((prev) => prev.filter((t) => t.id !== id));
                    notify('Template deleted.');
                  }}
                  onUseTemplate={(text) => openBlankComposer({ text })}
                />
              )}

              {view === 'channels' && (
                <ChannelsView
                  channels={channels}
                  campaigns={campaigns}
                  onAddChannel={async (ch) => {
                    const created = await createChannel(ch);
                    setChannels((prev) => [...prev, created]);
                    notify('Channel added.');
                  }}
                  onToggleChannel={async (id, isActive) => {
                    await updateChannel(id, { isActive });
                    setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, isActive } : c)));
                  }}
                  onDeleteChannel={async (id) => {
                    await deleteChannel(id);
                    setChannels((prev) => prev.filter((c) => c.id !== id));
                    notify('Channel removed.');
                  }}
                  onAddCampaign={async (c) => {
                    const created = await createCampaign(c);
                    setCampaigns((prev) => [...prev, created]);
                    notify('Campaign created.');
                  }}
                  onDeleteCampaign={async (id) => {
                    await deleteCampaign(id);
                    setCampaigns((prev) => prev.filter((c) => c.id !== id));
                    notify('Campaign deleted.');
                  }}
                />
              )}

              {view === 'settings' && profile && (
                <SettingsView
                  profile={profile}
                  onSaveProfile={async (patch) => {
                    await updateUserProfile(patch);
                    setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
                    notify('Settings saved.');
                  }}
                  onImportMcpDraft={async (draft) => {
                    const saved = await savePost({
                      title: draft.title,
                      content: draft.content,
                      platformOverrides: {},
                      platforms: draft.platforms,
                      channelIds: channels.filter((c) => draft.platforms.includes(c.platform)).map((c) => c.id),
                      mediaUrls: [],
                      threadSlides: [],
                      firstComment: '',
                      linkUrl: '',
                      campaign: '',
                      postType: 'post',
                      status: draft.scheduledAt ? draft.status : 'draft',
                      scheduledAt: draft.scheduledAt,
                      publishedAt: '',
                      evergreen: false,
                      recycleDays: 0,
                      impressions: 0,
                      likes: 0,
                      comments: 0,
                      shares: 0,
                      clicks: 0,
                      notes: 'Imported via Claude / MCP',
                      aiGenerated: true,
                    });
                    setPosts((prev) => [saved, ...prev]);
                    notify('Draft from Claude imported to Calendar.');
                  }}
                  onSignOut={handleSignOut}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg border text-xs font-medium shadow-md ${
            toast.tone === 'err'
              ? 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
              : 'bg-slate-900 dark:bg-white border-slate-800 dark:border-slate-200 text-white dark:text-slate-900'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
