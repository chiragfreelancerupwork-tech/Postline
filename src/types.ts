export type PlatformId =
  | 'instagram'
  | 'x'
  | 'linkedin'
  | 'tiktok'
  | 'youtube'
  | 'facebook'
  | 'threads'
  | 'pinterest'
  | 'bluesky';

export type PostStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'scheduled'
  | 'published'
  | 'failed';

export type PostType =
  | 'post'
  | 'carousel'
  | 'reel'
  | 'short'
  | 'thread'
  | 'story'
  | 'pin';

export type ConnectionMode = 'sandbox' | 'webhook' | 'oauth_pending';

export type TemplateCategory = 'caption' | 'hashtags' | 'thread';

export type MediaType = 'image' | 'video' | 'carousel' | 'document';

export type TeamRole = 'owner' | 'admin' | 'editor' | 'approver' | 'viewer';

export type PlanTier = 'free' | 'creator' | 'pro' | 'agency';

export type InboxItemType = 'comment' | 'dm' | 'mention';

export type InboxStatus = 'open' | 'replied' | 'archived';

export type AppView =
  | 'overview'
  | 'compose'
  | 'calendar'
  | 'queue'
  | 'ai_studio'
  | 'analytics'
  | 'inbox'
  | 'approvals'
  | 'media'
  | 'templates'
  | 'team'
  | 'billing'
  | 'channels'
  | 'settings';

export const LIMITS = {
  ID_MAX: 128,
  NAME_MAX: 120,
  HANDLE_MAX: 80,
  TITLE_MAX: 200,
  CONTENT_MAX: 5000,
  COMMENT_MAX: 2000,
  URL_MAX: 1000,
  NOTES_MAX: 1000,
  DESC_MAX: 500,
  TIMEZONE_MAX: 80,
  ARRAY_MAX: 10,
  TAG_MAX: 40,
  SLIDE_MAX: 1000,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export interface UserProfile {
  id: string;
  ownerId: string;
  displayName: string;
  email: string;
  photoURL: string;
  workspaceName: string;
  timezone: string;
  queuePaused: boolean;
  autoDispatchEnabled?: boolean;
  planTier?: PlanTier;
  webhookUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SocialChannel {
  id: string;
  ownerId: string;
  platform: PlatformId;
  handle: string;
  displayName: string;
  avatarUrl: string;
  followersCount: number;
  connectionMode: ConnectionMode;
  defaultHashtags: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SocialPost {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  platformOverrides: Partial<Record<PlatformId, string>>;
  platforms: PlatformId[];
  channelIds: string[];
  mediaUrls: string[];
  threadSlides: string[];
  firstComment: string;
  linkUrl: string;
  campaign: string;
  postType: PostType;
  status: PostStatus;
  scheduledAt: string;
  publishedAt: string;
  evergreen: boolean;
  recycleDays: number;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  clicks: number;
  notes: string;
  aiGenerated: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QueueSlot {
  id: string;
  ownerId: string;
  dayOfWeek: number;
  time: string;
  label: string;
  platforms: PlatformId[];
  enabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MediaAsset {
  id: string;
  ownerId: string;
  title: string;
  url: string;
  mediaType: MediaType;
  aspectRatio: string;
  tags: string[];
  altText: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PostTemplate {
  id: string;
  ownerId: string;
  name: string;
  category: TemplateCategory;
  content: string;
  platforms: PlatformId[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Campaign {
  id: string;
  ownerId: string;
  name: string;
  colorHex: string;
  description: string;
  targetDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublishLog {
  id: string;
  ownerId: string;
  postId: string;
  platform: PlatformId;
  channelHandle: string;
  action: 'publish' | 'schedule' | 'webhook' | 'retry';
  outcome: 'success' | 'simulated' | 'error';
  message: string;
  createdAt?: unknown;
}

export interface TeamMember {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  role: TeamRole;
  inviteStatus: 'active' | 'invited';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InboxMessage {
  id: string;
  ownerId: string;
  platform: PlatformId;
  itemType: InboxItemType;
  senderName: string;
  senderHandle: string;
  message: string;
  replyText: string;
  status: InboxStatus;
  postTitle: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlatformApiStatus {
  id: PlatformId;
  name: string;
  maxChars: number;
  requiredEnv: string[];
  configured: boolean;
  missingEnv: string[];
}

export interface AiIdea {
  title: string;
  hook: string;
  content: string;
  postType: string;
  bestDay: string;
  bestTime: string;
  platforms: string[];
}

export interface AiRepurposeVariant {
  platform: PlatformId;
  content: string;
  firstComment: string;
  suggestedTime: string;
}

export const GENERATED_MEDIA = {
  heroDesk: '/src/assets/images/hero_workspace_editorial_1798011403333.jpg',
  productSpeaker: '/src/assets/images/media_product_launch_1798011403367.jpg',
  creatorPortrait: '/src/assets/images/media_creator_portrait_1798011403767.jpg',
  reelRooftop: '/src/assets/images/media_reel_cover_1798011403446.jpg',
  campaignFlatlay: '/src/assets/images/media_analytics_campaign_1798011404081.jpg',
} as const;
