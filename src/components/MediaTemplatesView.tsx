import { useState, useRef } from 'react';
import { format, parseISO } from 'date-fns';
import { Plus, Trash2, ArrowUpRight, CheckCircle2, RotateCcw, Copy, Check, Upload } from 'lucide-react';
import type { MediaAsset, MediaType, PlatformId, PostTemplate, SocialPost, TemplateCategory } from '../types';
import { PLATFORM_LIST } from '../lib/platforms';
import { PlatformMark, SafeImage, StatusText } from './PlatformIcon';
import { uploadMediaFile } from '../services/aiService';

// 1. MEDIA LIBRARY
export function MediaLibraryView({
  assets,
  onAddAsset,
  onDeleteAsset,
  onUseInComposer,
}: {
  assets: MediaAsset[];
  onAddAsset: (asset: Omit<MediaAsset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteAsset: (id: string) => Promise<void>;
  onUseInComposer: (url: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [aspectRatio, setAspectRatio] = useState('4:5');
  const [mediaType, setMediaType] = useState<MediaType>('image');
  const [tagsText, setTagsText] = useState('');
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setUploadMsg('');
    try {
      const uploaded = await uploadMediaFile(file);
      await onAddAsset({
        title: title.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 60),
        url: uploaded.url,
        mediaType: uploaded.mediaType,
        aspectRatio,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 10),
        altText: file.name,
      });
      setTitle('');
      setTagsText('');
      setUploadMsg(`Uploaded ${file.name} (${Math.round(uploaded.sizeBytes / 1024)} KB).`);
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const filtered = assets.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.tags.some((t) => t.toLowerCase().includes(q));
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    await onAddAsset({
      title: title.trim() || 'Untitled Creative',
      url: url.trim(),
      mediaType,
      aspectRatio,
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10),
      altText: title.trim() || 'Brand media asset',
    });
    setTitle('');
    setUrl('');
    setTagsText('');
  };

  return (
    <div className="space-y-6">
      {/* Real Binary File Upload Dropzone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) handleFileUpload(file);
        }}
        className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4"
      >
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Upload images or videos
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Drag and drop JPG, PNG, WebP, GIF, MP4, or WebM files up to 15 MB. Stored safely on the app server.
          </p>
          {uploadMsg && <p className="text-xs text-blue-600 dark:text-blue-400 mt-1.5">{uploadMsg}</p>}
        </div>
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFileUpload(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => uploadInputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Uploading...' : 'Choose file'}
        </button>
      </div>
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Asset title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Spring Lookbook Cover"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
        </div>
        <div className="md:col-span-4">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Image or media URL</label>
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/creative.jpg"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Ratio & Type</label>
          <div className="flex gap-1.5">
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value)}
              className="w-1/2 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <option value="1:1">1:1</option>
              <option value="4:5">4:5</option>
              <option value="9:16">9:16</option>
              <option value="16:9">16:9</option>
              <option value="4:3">4:3</option>
            </select>
            <select
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as MediaType)}
              className="w-1/2 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <option value="image">Img</option>
              <option value="video">Vid</option>
              <option value="carousel">Car</option>
            </select>
          </div>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Tags (comma)</label>
          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="launch, reel"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
        </div>
        <div className="md:col-span-1">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </form>

      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {filtered.length} assets in library
        </span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by title or tag..."
          className="px-3 py-1.5 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-sm text-slate-500">
          No media assets match your filter. Add an image URL above or load the sample workspace.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.map((a) => (
            <div
              key={a.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
            >
              <SafeImage src={a.url} alt={a.altText || a.title} className="w-full aspect-[4/3]" />
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{a.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    {a.aspectRatio} · {a.mediaType}
                    {a.tags.length > 0 ? ` · ${a.tags.slice(0, 2).join(', ')}` : ''}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onUseInComposer(a.url)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Use in post
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAsset(a.id)}
                    className="p-1 text-slate-400 hover:text-red-600"
                    title="Delete asset"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 2. TEMPLATES & HASHTAG GROUPS
export function TemplatesView({
  templates,
  onCreateTemplate,
  onDeleteTemplate,
  onUseTemplate,
}: {
  templates: PostTemplate[];
  onCreateTemplate: (tpl: Omit<PostTemplate, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onUseTemplate: (content: string, name: string) => void;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('caption');
  const [content, setContent] = useState('');
  const [platforms, setPlatforms] = useState<PlatformId[]>(['instagram', 'linkedin']);
  const [copiedId, setCopiedId] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !content.trim()) return;
    await onCreateTemplate({
      name: name.trim(),
      category,
      content: content.trim(),
      platforms,
    });
    setName('');
    setContent('');
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Template name (e.g. Launch Announcement)"
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as TemplateCategory)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          >
            <option value="caption">Caption template</option>
            <option value="hashtags">Hashtag group</option>
            <option value="thread">Thread outline</option>
          </select>
        </div>
        <textarea
          rows={3}
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Reusable text, hook pattern, or #hashtag list..."
          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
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
                  className={`px-2 py-1 rounded border text-xs ${
                    active ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  {p.shortName}
                </button>
              );
            })}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" />
            Save template
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {templates.length === 0 ? (
          <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
            Save reusable captions, CTAs, and hashtag groups here for instant insertion inside the Composer.
          </div>
        ) : (
          templates.map((t) => (
            <div
              key={t.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">{t.name}</h3>
                  <span className="text-xs text-slate-400 capitalize">{t.category}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap leading-relaxed">
                  {t.content}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1">
                  {t.platforms.map((pl) => (
                    <PlatformMark key={pl} platform={pl} size="sm" />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(t.content).catch(() => {});
                      setCopiedId(t.id);
                      setTimeout(() => setCopiedId(''), 1500);
                    }}
                    className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    title="Copy text"
                  >
                    {copiedId === t.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseTemplate(t.content, t.name)}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Use
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTemplate(t.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                    title="Delete template"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// 3. APPROVAL QUEUE
export function ApprovalsView({
  posts,
  onApprove,
  onRequestChanges,
  onEditPost,
}: {
  posts: SocialPost[];
  onApprove: (post: SocialPost) => Promise<void>;
  onRequestChanges: (post: SocialPost, note: string) => Promise<void>;
  onEditPost: (post: SocialPost) => void;
}) {
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const inReview = posts.filter((p) => p.status === 'in_review');
  const approved = posts.filter((p) => p.status === 'approved');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Approvals & review queue
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Review posts awaiting sign-off before they move to the publishing schedule.
        </p>
      </div>

      {inReview.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
          All caught up — no posts are currently waiting for review.
        </div>
      ) : (
        <div className="space-y-4">
          {inReview.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <StatusText status={p.status} />
                    {p.scheduledAt && (
                      <span className="text-xs font-mono text-slate-500">
                        · Target: {format(parseISO(p.scheduledAt), 'MMM d, HH:mm')}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {p.title}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  {p.platforms.map((pl) => (
                    <PlatformMark key={pl} platform={pl} size="sm" />
                  ))}
                </div>
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                {p.content}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={noteById[p.id] ?? p.notes}
                  onChange={(e) => setNoteById((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  placeholder="Optional feedback note..."
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <button
                  type="button"
                  onClick={() => onEditPost(p)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onRequestChanges(p, noteById[p.id] ?? p.notes)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Return to draft
                </button>
                <button
                  type="button"
                  onClick={() => onApprove(p)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Approve & schedule
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {approved.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
            Recently approved ({approved.length})
          </h3>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {approved.map((p) => (
              <div key={p.id} className="px-4 py-3 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-900 dark:text-white">{p.title}</span>
                <button type="button" onClick={() => onEditPost(p)} className="text-blue-600 dark:text-blue-400 hover:underline">
                  Schedule
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
