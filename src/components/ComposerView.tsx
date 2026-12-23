import { useState, useEffect, useMemo, useRef } from 'react';
import { addDays, setHours, setMinutes, format } from 'date-fns';
import {
  Wand2,
  ImagePlus,
  Trash2,
  Plus,
  Calendar,
  Send,
  Save,
  Clock,
  Eye,
  Hash,
  Repeat,
  X,
  FileText,
  Upload,
} from 'lucide-react';
import type {
  PlatformId,
  PostStatus,
  PostType,
  SocialChannel,
  SocialPost,
  MediaAsset,
  PostTemplate,
  Campaign,
  QueueSlot,
} from '../types';
import { PLATFORMS, PLATFORM_LIST } from '../lib/platforms';
import { PlatformMark, SafeImage } from './PlatformIcon';
import { PostPreviewCard } from './PostPreviewCard';
import { generateCaption, generateHashtags, repurposeContent, uploadMediaFile } from '../services/aiService';

interface ComposerViewProps {
  initialPost?: SocialPost | null;
  initialDate?: string | null;
  initialDraftText?: string | null;
  initialMediaUrl?: string | null;
  channels: SocialChannel[];
  mediaAssets: MediaAsset[];
  templates: PostTemplate[];
  campaigns: Campaign[];
  queueSlots: QueueSlot[];
  onSavePost: (
    data: Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    options?: { publishNow?: boolean },
  ) => Promise<void>;
  onCancelEdit: () => void;
}

const LANGUAGES = ['English', 'Gujarati', 'Hindi', 'Spanish', 'French', 'German', 'Arabic'];
const TONES = ['professional', 'casual', 'bold', 'educational', 'promotional', 'storytelling'] as const;

function toLocalInputValue(iso: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return format(d, "yyyy-MM-dd'T'HH:mm");
  } catch {
    return '';
  }
}

export function ComposerView({
  initialPost,
  initialDate,
  initialDraftText,
  initialMediaUrl,
  channels,
  mediaAssets,
  templates,
  campaigns,
  queueSlots,
  onSavePost,
  onCancelEdit,
}: ComposerViewProps) {
  const defaultSelectedPlatforms: PlatformId[] = useMemo(() => {
    if (initialPost?.platforms?.length) return initialPost.platforms;
    if (channels.length > 0) {
      return Array.from(new Set(channels.filter((c) => c.isActive).map((c) => c.platform))).slice(0, 3);
    }
    return ['instagram', 'x', 'linkedin'];
  }, [initialPost, channels]);

  const [title, setTitle] = useState(initialPost?.title || '');
  const [content, setContent] = useState(initialPost?.content || initialDraftText || '');
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformId[]>(defaultSelectedPlatforms);
  const [platformOverrides, setPlatformOverrides] = useState<Partial<Record<PlatformId, string>>>(
    initialPost?.platformOverrides || {},
  );
  const [activeTab, setActiveTab] = useState<'master' | PlatformId>('master');
  const [mediaUrls, setMediaUrls] = useState<string[]>(
    initialPost?.mediaUrls || (initialMediaUrl ? [initialMediaUrl] : []),
  );
  const [mediaInputUrl, setMediaInputUrl] = useState('');
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [threadSlides, setThreadSlides] = useState<string[]>(initialPost?.threadSlides || []);
  const [firstComment, setFirstComment] = useState(initialPost?.firstComment || '');
  const [linkUrl, setLinkUrl] = useState(initialPost?.linkUrl || '');
  const [campaign, setCampaign] = useState(initialPost?.campaign || '');
  const [postType, setPostType] = useState<PostType>(initialPost?.postType || 'post');
  const [scheduledInput, setScheduledInput] = useState(() => {
    if (initialPost?.scheduledAt) return toLocalInputValue(initialPost.scheduledAt);
    if (initialDate) return `${initialDate}T10:00`;
    return '';
  });
  const [evergreen, setEvergreen] = useState(initialPost?.evergreen || false);
  const [recycleDays, setRecycleDays] = useState(initialPost?.recycleDays || 30);
  const [notes, setNotes] = useState(initialPost?.notes || '');
  const [aiGenerated, setAiGenerated] = useState(initialPost?.aiGenerated || false);

  // AI controls
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiTone, setAiTone] = useState<(typeof TONES)[number]>('professional');
  const [aiLanguage, setAiLanguage] = useState('English');
  const [aiEmojis, setAiEmojis] = useState(true);
  const [aiHashtags, setAiHashtags] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const fileUploadRef = useRef<HTMLInputElement>(null);

  const handleComposerUpload = async (file: File) => {
    if (mediaUrls.length >= 10) {
      setStatusMessage('Maximum 10 media attachments allowed per post.');
      return;
    }
    setUploadingMedia(true);
    try {
      const uploaded = await uploadMediaFile(file);
      setMediaUrls((prev) => [...prev, uploaded.url]);
      setStatusMessage(`Attached ${file.name}.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  useEffect(() => {
    if (initialPost) {
      setTitle(initialPost.title);
      setContent(initialPost.content);
      setSelectedPlatforms(initialPost.platforms);
      setPlatformOverrides(initialPost.platformOverrides || {});
      setMediaUrls(initialPost.mediaUrls || []);
      setThreadSlides(initialPost.threadSlides || []);
      setFirstComment(initialPost.firstComment || '');
      setLinkUrl(initialPost.linkUrl || '');
      setCampaign(initialPost.campaign || '');
      setPostType(initialPost.postType || 'post');
      setScheduledInput(toLocalInputValue(initialPost.scheduledAt));
      setEvergreen(Boolean(initialPost.evergreen));
      setRecycleDays(initialPost.recycleDays || 30);
      setNotes(initialPost.notes || '');
      setAiGenerated(Boolean(initialPost.aiGenerated));
      setActiveTab('master');
    }
  }, [initialPost]);

  const togglePlatform = (p: PlatformId) => {
    setSelectedPlatforms((prev) => {
      if (prev.includes(p)) {
        if (prev.length === 1) return prev;
        if (activeTab === p) setActiveTab('master');
        return prev.filter((x) => x !== p);
      }
      return [...prev, p];
    });
  };

  const activeText = activeTab === 'master' ? content : (platformOverrides[activeTab] ?? content);
  const setActiveText = (val: string) => {
    if (activeTab === 'master') {
      setContent(val);
    } else {
      setPlatformOverrides((prev) => ({ ...prev, [activeTab]: val }));
    }
  };

  const findNextQueueSlot = (): string => {
    const enabled = queueSlots.filter((s) => s.enabled);
    const now = new Date();
    if (enabled.length === 0) {
      const tomorrow = setMinutes(setHours(addDays(now, 1), 10), 0);
      return format(tomorrow, "yyyy-MM-dd'T'HH:mm");
    }
    for (let offset = 0; offset < 14; offset++) {
      const candidateDay = addDays(now, offset);
      const dow = candidateDay.getDay();
      const matching = enabled
        .filter((s) => s.dayOfWeek === dow)
        .sort((a, b) => a.time.localeCompare(b.time));
      for (const slot of matching) {
        const [hh, mm] = slot.time.split(':').map((n) => parseInt(n, 10) || 0);
        const dt = setMinutes(setHours(candidateDay, hh), mm);
        if (dt > now) {
          return format(dt, "yyyy-MM-dd'T'HH:mm");
        }
      }
    }
    return format(setMinutes(setHours(addDays(now, 1), 10), 0), "yyyy-MM-dd'T'HH:mm");
  };

  const handleAiMode = async (mode: 'caption' | 'rewrite' | 'shorten' | 'expand' | 'hook' | 'thread') => {
    setAiError('');
    const promptInput = mode === 'caption' ? (aiPrompt.trim() || content.trim()) : (activeText.trim() || aiPrompt.trim());
    if (!promptInput) {
      setAiError('Enter a topic or draft text first.');
      return;
    }
    setAiBusy(true);
    try {
      const targetPlatforms = activeTab === 'master' ? selectedPlatforms : [activeTab];
      const text = await generateCaption({
        prompt: promptInput,
        tone: aiTone,
        language: aiLanguage,
        platforms: targetPlatforms,
        mode,
        includeEmojis: aiEmojis,
        includeHashtags: mode === 'thread' ? false : aiHashtags,
      });
      if (mode === 'thread') {
        const parts = text.split(/\n-{3,}\n/).map((s) => s.trim()).filter(Boolean);
        if (parts.length > 1) {
          setContent(parts[0]);
          setThreadSlides(parts.slice(1, 10));
          setPostType('thread');
        } else {
          setActiveText(text);
        }
      } else {
        setActiveText(text);
      }
      setAiGenerated(true);
      setStatusMessage(`AI ${mode} ready.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleRepurposeAll = async () => {
    setAiError('');
    const src = (content || aiPrompt).trim();
    if (src.length < 10) {
      setAiError('Write at least a sentence in the master caption or prompt first.');
      return;
    }
    setAiBusy(true);
    try {
      const variants = await repurposeContent({
        sourceText: src,
        tone: aiTone,
        language: aiLanguage,
        platforms: selectedPlatforms,
      });
      const nextOverrides: Partial<Record<PlatformId, string>> = { ...platformOverrides };
      for (const v of variants) {
        if (selectedPlatforms.includes(v.platform)) {
          nextOverrides[v.platform] = v.content;
        }
      }
      setPlatformOverrides(nextOverrides);
      if (variants[0]?.firstComment && !firstComment) {
        setFirstComment(variants[0].firstComment);
      }
      setAiGenerated(true);
      setStatusMessage(`Tailored versions created for ${variants.length} platforms.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Repurposing failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiHashtags = async () => {
    setAiError('');
    const topic = (content || aiPrompt).trim();
    if (topic.length < 3) {
      setAiError('Add a caption or topic to suggest hashtags.');
      return;
    }
    setAiBusy(true);
    try {
      const res = await generateHashtags({
        topic,
        platform: activeTab === 'master' ? selectedPlatforms[0] : activeTab,
        language: aiLanguage,
      });
      const all = [...res.niche.slice(0, 3), ...res.community.slice(0, 2), ...res.broad.slice(0, 2)]
        .map((h) => (h.startsWith('#') ? h : `#${h.replace(/\s+/g, '')}`));
      setFirstComment((prev) => (prev ? `${prev}\n${all.join(' ')}` : all.join(' ')));
      setStatusMessage('Hashtags added to First Comment.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Hashtag suggestion failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAddMediaUrl = () => {
    const trimmed = mediaInputUrl.trim();
    if (!trimmed) return;
    if (mediaUrls.length >= 10) return;
    setMediaUrls((prev) => [...prev, trimmed]);
    setMediaInputUrl('');
  };

  const handleSave = async (status: PostStatus, options?: { publishNow?: boolean; useNextQueue?: boolean }) => {
    if (!content.trim() && !Object.values(platformOverrides).some((v) => v?.trim())) {
      setStatusMessage('Add caption text before saving.');
      return;
    }
    setSaving(true);
    setStatusMessage('');
    try {
      let schedIso = '';
      if (options?.useNextQueue) {
        const nextLocal = findNextQueueSlot();
        setScheduledInput(nextLocal);
        schedIso = new Date(nextLocal).toISOString();
      } else if (scheduledInput && (status === 'scheduled' || status === 'in_review' || status === 'approved')) {
        schedIso = new Date(scheduledInput).toISOString();
      } else if (options?.publishNow) {
        schedIso = new Date().toISOString();
      }

      const channelIds = channels
        .filter((c) => selectedPlatforms.includes(c.platform) && c.isActive)
        .map((c) => c.id);

      await onSavePost(
        {
          title: title.trim() || content.trim().split('\n')[0].slice(0, 60) || 'Untitled Post',
          content: content.trim(),
          platformOverrides,
          platforms: selectedPlatforms,
          channelIds,
          mediaUrls,
          threadSlides: threadSlides.map((s) => s.trim()).filter(Boolean),
          firstComment: firstComment.trim(),
          linkUrl: linkUrl.trim(),
          campaign: campaign.trim(),
          postType,
          status,
          scheduledAt: schedIso,
          publishedAt: options?.publishNow ? new Date().toISOString() : (initialPost?.publishedAt || ''),
          evergreen,
          recycleDays: evergreen ? recycleDays : 0,
          impressions: initialPost?.impressions || 0,
          likes: initialPost?.likes || 0,
          comments: initialPost?.comments || 0,
          shares: initialPost?.shares || 0,
          clicks: initialPost?.clicks || 0,
          notes: notes.trim(),
          aiGenerated,
        },
        initialPost?.id,
        options,
      );
      setStatusMessage(
        options?.publishNow
          ? 'Post published and logged.'
          : status === 'scheduled'
            ? 'Post scheduled on calendar.'
            : status === 'in_review'
              ? 'Submitted for approval review.'
              : 'Draft saved to cloud.',
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not save post.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Editor Column */}
      <div className="xl:col-span-7 space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          {/* Edit Header */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {initialPost ? 'Edit post' : 'Compose new post'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select target channels, write once or tailor per platform.
              </p>
            </div>
            {initialPost && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
              >
                New blank post
              </button>
            )}
          </div>

          {/* Target Platforms */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Target channels
            </label>
            <div className="flex flex-wrap gap-2">
              {PLATFORM_LIST.map((p) => {
                const active = selectedPlatforms.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePlatform(p.id)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-500'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <PlatformMark platform={p.id} size="sm" />
                    <span>{p.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Internal Title & Post Type */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="post-title" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Internal title
              </label>
              <input
                id="post-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q1 Product Launch Teaser"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
            <div>
              <label htmlFor="post-type" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Format
              </label>
              <select
                id="post-type"
                value={postType}
                onChange={(e) => setPostType(e.target.value as PostType)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                <option value="post">Feed post</option>
                <option value="carousel">Carousel</option>
                <option value="reel">Reel</option>
                <option value="short">Short</option>
                <option value="thread">Thread</option>
                <option value="story">Story</option>
                <option value="pin">Pin</option>
              </select>
            </div>
          </div>

          {/* Master / Override Tabs */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
                <button
                  type="button"
                  onClick={() => setActiveTab('master')}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'master'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Master
                </button>
                {selectedPlatforms.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setActiveTab(p)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === p
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {PLATFORMS[p].shortName}
                    {platformOverrides[p] ? ' *' : ''}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTemplatePicker((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Templates
                </button>
                <button
                  type="button"
                  onClick={() => setShowAiPanel((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                    showAiPanel
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  AI Assist
                </button>
              </div>
            </div>

            {/* Template Picker */}
            {showTemplatePicker && (
              <div className="mb-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Insert saved template</span>
                  <button type="button" onClick={() => setShowTemplatePicker(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {templates.length === 0 ? (
                  <p className="text-xs text-slate-500">No saved templates yet. Create some in the Templates section.</p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {templates.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          if (t.category === 'hashtags') {
                            setFirstComment((prev) => (prev ? `${prev}\n${t.content}` : t.content));
                          } else {
                            setActiveText(activeText ? `${activeText}\n\n${t.content}` : t.content);
                          }
                          setShowTemplatePicker(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
                      >
                        <div className="text-xs font-medium text-slate-900 dark:text-white">
                          {t.name} <span className="text-slate-400 font-normal">· {t.category}</span>
                        </div>
                        <div className="text-xs text-slate-500 truncate">{t.content}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* AI Assist Panel */}
            {showAiPanel && (
              <div className="mb-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value as (typeof TONES)[number])}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 capitalize"
                  >
                    {TONES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <select
                    value={aiLanguage}
                    onChange={(e) => setAiLanguage(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <input type="checkbox" checked={aiEmojis} onChange={(e) => setAiEmojis(e.target.checked)} className="rounded" />
                    Emojis
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <input type="checkbox" checked={aiHashtags} onChange={(e) => setAiHashtags(e.target.checked)} className="rounded" />
                    Hashtags
                  </label>
                </div>

                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Describe your post idea (e.g. Launch announcement for handmade leather bags in Gujarati)..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                />

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => handleAiMode('caption')}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-60"
                  >
                    {aiBusy ? 'Working...' : 'Generate caption'}
                  </button>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleRepurposeAll}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 disabled:opacity-60"
                  >
                    Repurpose all
                  </button>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => handleAiMode('hook')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 disabled:opacity-60"
                  >
                    Stronger hook
                  </button>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => handleAiMode('shorten')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 disabled:opacity-60"
                  >
                    Shorten
                  </button>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => handleAiMode('expand')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 disabled:opacity-60"
                  >
                    Expand
                  </button>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => handleAiMode('thread')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 disabled:opacity-60"
                  >
                    Build thread
                  </button>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleAiHashtags}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 disabled:opacity-60"
                  >
                    <Hash className="w-3 h-3" />
                    Tags to comment
                  </button>
                </div>

                {aiError && <p className="text-xs text-red-600 dark:text-red-400">{aiError}</p>}
              </div>
            )}

            {/* Main Textarea */}
            <textarea
              rows={6}
              value={activeText}
              onChange={(e) => setActiveText(e.target.value)}
              placeholder={
                activeTab === 'master'
                  ? 'Write your post caption here...'
                  : `Custom caption override for ${PLATFORMS[activeTab].name}...`
              }
              className="w-full px-3.5 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white leading-relaxed focus:bg-white dark:focus:bg-slate-900 resize-y"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                {activeTab === 'master'
                  ? 'Applies to all selected channels unless overridden.'
                  : `Override active for ${PLATFORMS[activeTab].name}`}
                {activeTab !== 'master' && platformOverrides[activeTab] && (
                  <button
                    type="button"
                    onClick={() =>
                      setPlatformOverrides((prev) => {
                        const copy = { ...prev };
                        delete copy[activeTab];
                        return copy;
                      })
                    }
                    className="ml-2 text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Reset to master
                  </button>
                )}
              </span>
              <span className="font-mono tabular-nums">
                {activeText.length} chars
              </span>
            </div>
          </div>

          {/* Media Attachments */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Media attachments ({mediaUrls.length}/10)
              </span>
              <div className="flex items-center gap-3">
                <input
                  ref={fileUploadRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleComposerUpload(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingMedia}
                  onClick={() => fileUploadRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingMedia ? 'Uploading...' : 'Upload file'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMediaPicker((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Pick from library
                </button>
              </div>
            </div>

            {mediaUrls.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-3">
                {mediaUrls.map((url, idx) => (
                  <div key={`${url}_${idx}`} className="relative group aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                    <SafeImage src={url} alt={`Attachment ${idx + 1}`} className="w-full h-full" />
                    <button
                      type="button"
                      onClick={() => setMediaUrls((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1.5 right-1.5 p-1 rounded-md bg-slate-900/75 text-white opacity-90 hover:opacity-100"
                      title="Remove media"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="url"
                value={mediaInputUrl}
                onChange={(e) => setMediaInputUrl(e.target.value)}
                placeholder="Paste image URL (https://...)"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleAddMediaUrl}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Attach URL
              </button>
            </div>

            {showMediaPicker && (
              <div className="mt-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                {mediaAssets.length === 0 ? (
                  <p className="text-xs text-slate-500">Your Media Library is empty.</p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                    {mediaAssets.map((asset) => {
                      const picked = mediaUrls.includes(asset.url);
                      return (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => {
                            if (picked) {
                              setMediaUrls((prev) => prev.filter((u) => u !== asset.url));
                            } else if (mediaUrls.length < 10) {
                              setMediaUrls((prev) => [...prev, asset.url]);
                            }
                          }}
                          className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-colors ${
                            picked ? 'border-blue-600' : 'border-transparent'
                          }`}
                        >
                          <SafeImage src={asset.url} alt={asset.title} className="w-full h-full" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Thread / Carousel Slides */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Thread / follow-up slides ({threadSlides.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  if (threadSlides.length < 9) setThreadSlides((prev) => [...prev, '']);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add slide
              </button>
            </div>
            {threadSlides.map((slide, idx) => (
              <div key={idx} className="flex gap-2 items-start">
                <span className="font-mono text-xs text-slate-400 pt-2.5 w-6">{idx + 2}/</span>
                <textarea
                  rows={2}
                  value={slide}
                  onChange={(e) =>
                    setThreadSlides((prev) => prev.map((s, i) => (i === idx ? e.target.value : s)))
                  }
                  placeholder="Follow-up tweet or slide caption..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setThreadSlides((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-2 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* First Comment, Link & Campaign */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="first-comment" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                First comment (auto-posted hashtags or links)
              </label>
              <input
                id="first-comment"
                type="text"
                value={firstComment}
                onChange={(e) => setFirstComment(e.target.value)}
                placeholder="Optional comment posted immediately below your post..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="link-url" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Destination link
              </label>
              <input
                id="link-url"
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://yoursite.com/offer"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="campaign-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Campaign label
              </label>
              <input
                id="campaign-name"
                type="text"
                list="campaign-options"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                placeholder="e.g. Q1 Launch"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />
              <datalist id="campaign-options">
                {campaigns.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Scheduling & Evergreen */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label htmlFor="schedule-at" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Schedule date & time
                </label>
                <input
                  id="schedule-at"
                  type="datetime-local"
                  value={scheduledInput}
                  onChange={(e) => setScheduledInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white font-mono"
                />
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={evergreen}
                    onChange={(e) => setEvergreen(e.target.checked)}
                    className="rounded"
                  />
                  <Repeat className="w-3.5 h-3.5 text-slate-500" />
                  Evergreen recycle
                </label>
                {evergreen && (
                  <select
                    value={recycleDays}
                    onChange={(e) => setRecycleDays(Number(e.target.value))}
                    className="text-xs bg-transparent text-slate-700 dark:text-slate-300 font-mono"
                  >
                    <option value={14}>14d</option>
                    <option value={30}>30d</option>
                    <option value={45}>45d</option>
                    <option value={60}>60d</option>
                  </select>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="internal-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Reviewer notes (internal)
              </label>
              <input
                id="internal-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes for team review or publishing checklist..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Action Bar */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('draft')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Save draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('in_review')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                Send for review
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('scheduled', { useNextQueue: true })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 disabled:opacity-60 whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5" />
                Next queue slot
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving || !scheduledInput}
                onClick={() => handleSave('scheduled')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" />
                Schedule
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('published', { publishNow: true })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                Publish now
              </button>
            </div>
          </div>

          {statusMessage && (
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">{statusMessage}</p>
          )}
        </div>
      </div>

      {/* Right Live Preview Column */}
      <div className="xl:col-span-5 space-y-4 xl:sticky xl:top-20">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Live platform previews ({selectedPlatforms.length})
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Updates as you type
          </span>
        </div>
        <div className="space-y-4 max-h-[calc(100vh-8.5rem)] overflow-y-auto pr-1">
          {selectedPlatforms.map((platform) => {
            const channel = channels.find((c) => c.platform === platform);
            const previewContent = platformOverrides[platform] ?? content;
            return (
              <PostPreviewCard
                key={platform}
                platform={platform}
                channel={channel}
                content={previewContent}
                firstComment={firstComment}
                mediaUrls={mediaUrls}
                threadSlides={threadSlides.filter((s) => s.trim())}
                linkUrl={linkUrl}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
