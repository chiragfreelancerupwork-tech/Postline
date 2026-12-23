import { Heart, MessageCircle, Repeat2, Send, Bookmark, Share2, ThumbsUp, MoreHorizontal } from 'lucide-react';
import type { PlatformId, SocialChannel } from '../types';
import { PLATFORMS } from '../lib/platforms';
import { PlatformMark, SafeImage } from './PlatformIcon';

interface PostPreviewCardProps {
  platform: PlatformId;
  channel?: SocialChannel;
  content: string;
  firstComment?: string;
  mediaUrls?: string[];
  threadSlides?: string[];
  linkUrl?: string;
}

export function PostPreviewCard({
  platform,
  channel,
  content,
  firstComment,
  mediaUrls = [],
  threadSlides = [],
  linkUrl,
}: PostPreviewCardProps) {
  const meta = PLATFORMS[platform];
  const displayName = channel?.displayName || 'Your Brand';
  const handle = channel?.handle || '@yourbrand';
  const avatar = channel?.avatarUrl || '';
  const body = content || 'Start typing your caption to preview how it renders on ' + meta.name + '.';
  const overLimit = content.length > meta.maxChars;
  const primaryMedia = mediaUrls[0] || '';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Header metadata bar */}
      <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <PlatformMark platform={platform} size="sm" />
          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{meta.name} preview</span>
        </div>
        <span
          className={`font-mono tabular-nums whitespace-nowrap ${
            overLimit ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {content.length} / {meta.maxChars}
        </span>
      </div>

      {/* Native-inspired body */}
      <div className="p-4">
        {/* Account header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <SafeImage
              src={avatar}
              alt={displayName}
              className="w-9 h-9 rounded-full shrink-0 border border-slate-200 dark:border-slate-700"
              fallbackTitle={displayName.slice(0, 2).toUpperCase()}
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{displayName}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {handle} · Just now
              </div>
            </div>
          </div>
          <MoreHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        {/* Instagram puts image above caption */}
        {platform === 'instagram' && primaryMedia && (
          <SafeImage
            src={primaryMedia}
            alt="Post creative preview"
            className="w-full aspect-square rounded-lg mb-3"
          />
        )}

        {/* TikTok & YouTube Shorts vertical frame */}
        {(platform === 'tiktok' || platform === 'youtube' || platform === 'pinterest') && primaryMedia && (
          <SafeImage
            src={primaryMedia}
            alt="Vertical creative preview"
            className="w-full aspect-[4/5] max-h-72 rounded-lg mb-3"
          />
        )}

        {/* Caption text */}
        <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
          {body}
        </p>

        {/* Link card preview if present */}
        {linkUrl && (
          <div className="mt-3 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-blue-600 dark:text-blue-400 truncate">
            {linkUrl}
          </div>
        )}

        {/* X / LinkedIn / Facebook / Threads / Bluesky put media below caption */}
        {['x', 'linkedin', 'facebook', 'threads', 'bluesky'].includes(platform) && primaryMedia && (
          <SafeImage
            src={primaryMedia}
            alt="Post attachment preview"
            className="w-full aspect-[16/10] rounded-lg mt-3"
          />
        )}

        {/* Additional thread slides */}
        {threadSlides.length > 0 && meta.supportsThreads && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            {threadSlides.map((slide, idx) => (
              <div key={idx} className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 rounded-lg p-2.5">
                <span className="font-mono text-slate-400 mr-1.5">{idx + 2}/{threadSlides.length + 1}</span>
                <span className="whitespace-pre-wrap">{slide}</span>
              </div>
            ))}
          </div>
        )}

        {/* Platform engagement actions footer */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-slate-500 dark:text-slate-400">
          {platform === 'instagram' ? (
            <>
              <div className="flex items-center gap-4">
                <Heart className="w-4 h-4" />
                <MessageCircle className="w-4 h-4" />
                <Send className="w-4 h-4" />
              </div>
              <Bookmark className="w-4 h-4" />
            </>
          ) : platform === 'linkedin' || platform === 'facebook' ? (
            <div className="w-full flex items-center justify-around text-xs">
              <span className="inline-flex items-center gap-1.5"><ThumbsUp className="w-3.5 h-3.5" /> Like</span>
              <span className="inline-flex items-center gap-1.5"><MessageCircle className="w-3.5 h-3.5" /> Comment</span>
              <span className="inline-flex items-center gap-1.5"><Share2 className="w-3.5 h-3.5" /> Share</span>
            </div>
          ) : (
            <div className="w-full flex items-center justify-between text-xs pr-4">
              <MessageCircle className="w-4 h-4" />
              <Repeat2 className="w-4 h-4" />
              <Heart className="w-4 h-4" />
              <Share2 className="w-4 h-4" />
            </div>
          )}
        </div>

        {/* First comment preview */}
        {firstComment && meta.supportsFirstComment && (
          <div className="mt-3 pt-3 border-t border-dashed border-slate-200 dark:border-slate-700 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300 mr-1.5">First comment:</span>
            <span className="text-slate-500 dark:text-slate-400 whitespace-pre-wrap break-words">{firstComment}</span>
          </div>
        )}

        {overLimit && (
          <p className="mt-3 text-xs text-red-600 dark:text-red-400 font-medium">
            Caption exceeds {meta.name} limit by {content.length - meta.maxChars} characters. Add a platform override to shorten it.
          </p>
        )}
      </div>
    </div>
  );
}
