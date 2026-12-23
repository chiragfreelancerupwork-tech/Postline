import { CheckCircle2, Clock, FileEdit, AlertCircle, Eye, ThumbsUp } from 'lucide-react';
import type { PlatformId, PostStatus } from '../types';
import { PLATFORMS, STATUS_META } from '../lib/platforms';

export function PlatformMark({
  platform,
  size = 'md',
}: {
  platform: PlatformId;
  size?: 'sm' | 'md' | 'lg';
}) {
  const meta = PLATFORMS[platform];
  const dims =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-9 h-9' : 'w-7 h-7';
  const svgDims =
    size === 'sm' ? 'w-3 h-3' : size === 'lg' ? 'w-4.5 h-4.5' : 'w-3.5 h-3.5';

  return (
    <span
      title={meta.name}
      style={{ backgroundColor: meta.accent }}
      className={`${dims} inline-flex items-center justify-center rounded-lg text-white shrink-0`}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className={svgDims} aria-hidden="true">
        {platform === 'instagram' && (
          <path d="M12 2.2c3.2 0 3.6 0 4.8.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8 0 3.2 0 3.6-.1 4.8-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.8.1-3.2 0-3.6 0-4.8-.1-3.3-.1-4.8-1.7-4.9-4.9-.1-1.3-.1-1.6-.1-4.8 0-3.2 0-3.6.1-4.8.1-3.2 1.7-4.8 4.9-4.9 1.2-.1 1.6-.1 4.8-.1zm0 2.2c-3.1 0-3.5 0-4.7.1-2.1.1-3 1.1-3.1 3.1-.1 1.2-.1 1.6-.1 4.4 0 2.9 0 3.2.1 4.4.1 2.1 1 3 3.1 3.1 1.2.1 1.6.1 4.7.1 3.1 0 3.5 0 4.7-.1 2.1-.1 3-1 3.1-3.1.1-1.2.1-1.6.1-4.4 0-2.9 0-3.2-.1-4.4-.1-2-1-3-3.1-3.1-1.2-.1-1.6-.1-4.7-.1zm0 3.7a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8zm0 2.2a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4zm4.8-3.8a1 1 0 1 1 0 2 1 1 0 0 1 0-2z" />
        )}
        {platform === 'x' && (
          <path d="M18.2 2.2h3.3l-7.2 8.2L22.8 21.8h-6.6l-5.2-6.8-5.9 6.8H1.8l7.7-8.8L1.3 2.2h6.8l4.7 6.2 5.4-6.2zm-1.2 17.6h1.8L7.1 4H5.2l11.8 15.8z" />
        )}
        {platform === 'linkedin' && (
          <path d="M6.9 8.5V20H3.1V8.5h3.8zM5 3.1c1.3 0 2.2.9 2.2 2.1C7.2 6.4 6.3 7.3 5 7.3c-1.2 0-2.1-.9-2.1-2.1C2.9 4 3.8 3.1 5 3.1zM20.9 13.4V20h-3.8v-6.1c0-1.5-.6-2.6-2-2.6-1.1 0-1.7.7-2 1.4-.1.3-.1.7-.1 1V20H9.2V8.5h3.6v1.6c.5-.8 1.4-1.9 3.4-1.9 2.5 0 4.7 1.7 4.7 5.2z" />
        )}
        {platform === 'tiktok' && (
          <path d="M19.6 6.7c-1.7-.4-3.1-1.7-3.5-3.4V2.5h-3.4v12.8c0 1.6-1.3 2.9-2.9 2.9a2.9 2.9 0 0 1-1.8-5.2V9.5a6.3 6.3 0 1 0 8.1 6V9.2c1.1.8 2.4 1.2 3.8 1.2V7c-.1-.1-.2-.2-.3-.3z" />
        )}
        {platform === 'youtube' && (
          <path d="M22.5 7.2a2.9 2.9 0 0 0-2-2C18.7 4.7 12 4.7 12 4.7s-6.7 0-8.5.5a2.9 2.9 0 0 0-2 2C1 9 1 12 1 12s0 3 .5 4.8a2.9 2.9 0 0 0 2 2c1.8.5 8.5.5 8.5.5s6.7 0 8.5-.5a2.9 2.9 0 0 0 2-2C23 15 23 12 23 12s0-3-.5-4.8zM9.8 15.1V8.9l5.7 3.1-5.7 3.1z" />
        )}
        {platform === 'facebook' && (
          <path d="M13.5 21.5v-8.4h2.8l.4-3.3h-3.2V7.7c0-.9.3-1.6 1.6-1.6h1.7V3.2c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v2.2H7v3.3h2.8v8.4h3.7z" />
        )}
        {platform === 'threads' && (
          <path d="M12.2 2C6.8 2 3 5.6 3 12s3.8 10 9.2 10c2.9 0 5.4-1 7-2.9l-2-1.8c-1.1 1.3-2.9 2.1-4.9 2.1-4 0-6.5-2.6-6.5-7.4S8.3 4.6 12.2 4.6c3.7 0 6.1 2.2 6.3 5.8-.9-.4-2-.7-3.2-.7-3.2 0-5.4 1.8-5.4 4.4 0 2.3 1.8 3.9 4.3 3.9 2.3 0 4.2-1.3 4.8-3.5.7.5 1.1 1.2 1.1 2.1 0 .2 0 .4-.1.6l2.4.8c.2-.5.2-1.1.2-1.7 0-1.9-.9-3.4-2.4-4.4-.1-5.3-3.5-8.9-8.4-8.9zm1.7 13.7c-1.1 0-1.9-.6-1.9-1.5 0-1.1 1-1.8 2.8-1.8.8 0 1.6.1 2.2.4-.3 1.8-1.5 2.9-3.1 2.9z" />
        )}
        {platform === 'pinterest' && (
          <path d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.3-5.4s-.3-.7-.3-1.6c0-1.5.9-2.6 2-2.6.9 0 1.4.7 1.4 1.5 0 .9-.6 2.3-.9 3.6-.3 1.1.5 2 1.6 2 1.9 0 3.4-2 3.4-4.9 0-2.6-1.8-4.4-4.5-4.4-3.1 0-4.9 2.3-4.9 4.7 0 .9.4 1.9.8 2.5.1.1.1.2.1.3l-.3 1.2c-.1.2-.2.3-.4.2-1.4-.6-2.2-2.6-2.2-4.2 0-3.4 2.5-6.6 7.2-6.6 3.8 0 6.7 2.7 6.7 6.3 0 3.8-2.4 6.8-5.7 6.8-1.1 0-2.2-.6-2.5-1.3l-.7 2.6c-.2.9-.9 2.1-1.4 2.8A10 10 0 1 0 12 2z" />
        )}
        {platform === 'bluesky' && (
          <path d="M12 10.8C10.9 8.7 8 4.8 5.2 2.9 2.6 1.1 1.6 1.4 1.6 2.6c0 .9.5 7.4.8 8.4 1 3.7 4.7 4.7 8 4.2-.6.1-5.2.9-3.2 4.6 1.5 2.7 3.8 1.5 4.8-.3 1 1.8 3.3 3 4.8.3 2-3.7-2.6-4.5-3.2-4.6 3.3.5 7-.5 8-4.2.3-1 .8-7.5.8-8.4 0-1.2-1-1.5-3.6.3-2.8 1.9-5.7 5.8-6.8 7.9z" />
        )}
      </svg>
    </span>
  );
}

export function StatusText({ status }: { status: PostStatus }) {
  const meta = STATUS_META[status];
  const Icon =
    status === 'published'
      ? CheckCircle2
      : status === 'scheduled'
        ? Clock
        : status === 'in_review'
          ? Eye
          : status === 'approved'
            ? ThumbsUp
            : status === 'failed'
              ? AlertCircle
              : FileEdit;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.textClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}

function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const safeSrc = isSafeImageUrl(src) ? src.trim() : '';
  return (
    <div className={`relative overflow-hidden bg-slate-100 dark:bg-slate-800 ${className}`}>
      {safeSrc ? (
        <img
          src={safeSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={(e) => {
            const target = e.currentTarget;
            target.style.display = 'none';
            const fb = target.nextElementSibling as HTMLElement | null;
            if (fb) fb.style.display = 'flex';
          }}
        />
      ) : null}
      <div
        style={{ display: safeSrc ? 'none' : 'flex' }}
        className="w-full h-full items-center justify-center p-4 text-center text-xs text-slate-500 dark:text-slate-400 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900"
      >
        <span>{fallbackTitle || alt || 'Media preview'}</span>
      </div>
    </div>
  );
}
