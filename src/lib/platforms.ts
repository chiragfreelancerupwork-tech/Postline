import type { PlatformId, PostStatus } from '../types';

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  shortName: string;
  maxChars: number;
  maxMedia: number;
  recommendedRatio: string;
  accent: string;
  bgSoft: string;
  textAccent: string;
  apiEnvHint: string;
  supportsFirstComment: boolean;
  supportsThreads: boolean;
  bestHours: string[];
}

export const PLATFORMS: Record<PlatformId, PlatformMeta> = {
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    shortName: 'IG',
    maxChars: 2200,
    maxMedia: 10,
    recommendedRatio: '4:5 or 9:16',
    accent: '#E1306C',
    bgSoft: 'bg-pink-50 dark:bg-pink-950/40',
    textAccent: 'text-pink-700 dark:text-pink-300',
    apiEnvHint: 'INSTAGRAM_ACCESS_TOKEN (Meta Graph API)',
    supportsFirstComment: true,
    supportsThreads: false,
    bestHours: ['09:00', '12:30', '18:30'],
  },
  x: {
    id: 'x',
    name: 'X (Twitter)',
    shortName: 'X',
    maxChars: 280,
    maxMedia: 4,
    recommendedRatio: '16:9 or 1:1',
    accent: '#0F172A',
    bgSoft: 'bg-slate-100 dark:bg-slate-800',
    textAccent: 'text-slate-900 dark:text-slate-100',
    apiEnvHint: 'X_API_KEY / OAuth 2.0 User Context',
    supportsFirstComment: true,
    supportsThreads: true,
    bestHours: ['08:30', '12:00', '17:00'],
  },
  linkedin: {
    id: 'linkedin',
    name: 'LinkedIn',
    shortName: 'LI',
    maxChars: 3000,
    maxMedia: 9,
    recommendedRatio: '1:1 or 4:5',
    accent: '#0A66C2',
    bgSoft: 'bg-blue-50 dark:bg-blue-950/40',
    textAccent: 'text-blue-700 dark:text-blue-300',
    apiEnvHint: 'LINKEDIN_ACCESS_TOKEN (Marketing API)',
    supportsFirstComment: true,
    supportsThreads: false,
    bestHours: ['08:00', '10:30', '14:00'],
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok',
    shortName: 'TT',
    maxChars: 2200,
    maxMedia: 1,
    recommendedRatio: '9:16',
    accent: '#0F172A',
    bgSoft: 'bg-slate-100 dark:bg-slate-800',
    textAccent: 'text-slate-800 dark:text-slate-200',
    apiEnvHint: 'TIKTOK_CLIENT_KEY (Content Posting API)',
    supportsFirstComment: false,
    supportsThreads: false,
    bestHours: ['11:00', '16:00', '20:00'],
  },
  youtube: {
    id: 'youtube',
    name: 'YouTube Shorts',
    shortName: 'YT',
    maxChars: 5000,
    maxMedia: 1,
    recommendedRatio: '9:16 or 16:9',
    accent: '#DC2626',
    bgSoft: 'bg-red-50 dark:bg-red-950/40',
    textAccent: 'text-red-700 dark:text-red-300',
    apiEnvHint: 'YOUTUBE_OAUTH_CLIENT (Data API v3)',
    supportsFirstComment: true,
    supportsThreads: false,
    bestHours: ['14:00', '17:30', '20:30'],
  },
  facebook: {
    id: 'facebook',
    name: 'Facebook',
    shortName: 'FB',
    maxChars: 5000,
    maxMedia: 10,
    recommendedRatio: '16:9 or 1:1',
    accent: '#1877F2',
    bgSoft: 'bg-blue-50 dark:bg-blue-950/40',
    textAccent: 'text-blue-700 dark:text-blue-300',
    apiEnvHint: 'META_PAGE_ACCESS_TOKEN',
    supportsFirstComment: true,
    supportsThreads: false,
    bestHours: ['09:30', '13:00', '19:00'],
  },
  threads: {
    id: 'threads',
    name: 'Threads',
    shortName: 'TH',
    maxChars: 500,
    maxMedia: 10,
    recommendedRatio: '4:5 or 1:1',
    accent: '#18181B',
    bgSoft: 'bg-zinc-100 dark:bg-zinc-800',
    textAccent: 'text-zinc-900 dark:text-zinc-100',
    apiEnvHint: 'THREADS_ACCESS_TOKEN (Meta Threads API)',
    supportsFirstComment: true,
    supportsThreads: true,
    bestHours: ['09:00', '13:30', '19:30'],
  },
  pinterest: {
    id: 'pinterest',
    name: 'Pinterest',
    shortName: 'PT',
    maxChars: 500,
    maxMedia: 1,
    recommendedRatio: '2:3',
    accent: '#BD081C',
    bgSoft: 'bg-rose-50 dark:bg-rose-950/40',
    textAccent: 'text-rose-700 dark:text-rose-300',
    apiEnvHint: 'PINTEREST_ACCESS_TOKEN (API v5)',
    supportsFirstComment: false,
    supportsThreads: false,
    bestHours: ['12:00', '15:00', '21:00'],
  },
  bluesky: {
    id: 'bluesky',
    name: 'Bluesky',
    shortName: 'BS',
    maxChars: 300,
    maxMedia: 4,
    recommendedRatio: '16:9 or 1:1',
    accent: '#0284C7',
    bgSoft: 'bg-sky-50 dark:bg-sky-950/40',
    textAccent: 'text-sky-700 dark:text-sky-300',
    apiEnvHint: 'BLUESKY_HANDLE + APP_PASSWORD (AT Proto)',
    supportsFirstComment: true,
    supportsThreads: true,
    bestHours: ['09:00', '12:00', '18:00'],
  },
};

export const PLATFORM_LIST: PlatformMeta[] = Object.values(PLATFORMS);

export const STATUS_META: Record<
  PostStatus,
  { label: string; textClass: string; borderClass: string }
> = {
  draft: {
    label: 'Draft',
    textClass: 'text-slate-600 dark:text-slate-400',
    borderClass: 'border-slate-300 dark:border-slate-700',
  },
  in_review: {
    label: 'In Review',
    textClass: 'text-amber-700 dark:text-amber-400',
    borderClass: 'border-amber-300 dark:border-amber-700',
  },
  approved: {
    label: 'Approved',
    textClass: 'text-sky-700 dark:text-sky-400',
    borderClass: 'border-sky-300 dark:border-sky-700',
  },
  scheduled: {
    label: 'Scheduled',
    textClass: 'text-blue-700 dark:text-blue-400',
    borderClass: 'border-blue-300 dark:border-blue-700',
  },
  published: {
    label: 'Published',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    borderClass: 'border-emerald-300 dark:border-emerald-700',
  },
  failed: {
    label: 'Failed',
    textClass: 'text-red-700 dark:text-red-400',
    borderClass: 'border-red-300 dark:border-red-700',
  },
};

export const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const DAYS_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
  return String(num);
}

export function getEngagementRate(post: {
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  clicks: number;
}): number {
  if (!post.impressions || post.impressions <= 0) return 0;
  return ((post.likes + post.comments + post.shares + post.clicks) / post.impressions) * 100;
}
