import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  LIMITS,
  GENERATED_MEDIA,
  type UserProfile,
  type SocialChannel,
  type SocialPost,
  type QueueSlot,
  type MediaAsset,
  type PostTemplate,
  type Campaign,
  type PublishLog,
  type TeamMember,
  type InboxMessage,
  type PlatformId,
} from '../types';

function clamp(str: string | undefined | null, max: number): string {
  return (str ?? '').toString().trim().slice(0, max);
}

function clampList(items: string[] | undefined, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((x) => clamp(x, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in to perform this action.');
  }
  return uid;
}

export async function ensureUserProfile(): Promise<UserProfile> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) };
    }
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const profile: Omit<UserProfile, 'id'> = {
      ownerId: user.uid,
      displayName: clamp(user.displayName || 'Creator', LIMITS.NAME_MAX),
      email: clamp(user.email || '', LIMITS.TITLE_MAX),
      photoURL: clamp(user.photoURL || '', LIMITS.URL_MAX),
      workspaceName: clamp(`${user.displayName?.split(' ')[0] || 'My'} Studio`, LIMITS.NAME_MAX),
      timezone: clamp(tz, LIMITS.TIMEZONE_MAX),
      queuePaused: false,
      webhookUrl: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return { id: user.uid, ...profile };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  patch: Partial<
    Pick<
      UserProfile,
      'displayName' | 'workspaceName' | 'timezone' | 'queuePaused' | 'autoDispatchEnabled' | 'planTier' | 'webhookUrl'
    >
  >,
): Promise<void> {
  const uid = requireUid();
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.displayName !== undefined) payload.displayName = clamp(patch.displayName, LIMITS.NAME_MAX);
    if (patch.workspaceName !== undefined) payload.workspaceName = clamp(patch.workspaceName, LIMITS.NAME_MAX);
    if (patch.timezone !== undefined) payload.timezone = clamp(patch.timezone, LIMITS.TIMEZONE_MAX);
    if (patch.queuePaused !== undefined) payload.queuePaused = Boolean(patch.queuePaused);
    if (patch.autoDispatchEnabled !== undefined) payload.autoDispatchEnabled = Boolean(patch.autoDispatchEnabled);
    if (patch.planTier !== undefined) payload.planTier = patch.planTier;
    if (patch.webhookUrl !== undefined) payload.webhookUrl = clamp(patch.webhookUrl, LIMITS.URL_MAX);
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

async function listOwned<T extends { id: string }>(colName: string, maxRows = 100): Promise<T[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(collection(db, colName), where('ownerId', '==', uid), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colName);
  }
}

export async function fetchWorkspaceData() {
  const [channels, posts, queueSlots, mediaAssets, templates, campaigns, publishLogs, teamMembers, inboxMessages] =
    await Promise.all([
      listOwned<SocialChannel>('channels', 50),
      listOwned<SocialPost>('posts', 100),
      listOwned<QueueSlot>('queueSlots', 50),
      listOwned<MediaAsset>('mediaAssets', 80),
      listOwned<PostTemplate>('templates', 60),
      listOwned<Campaign>('campaigns', 40),
      listOwned<PublishLog>('publishLogs', 50),
      listOwned<TeamMember>('teamMembers', 40),
      listOwned<InboxMessage>('inboxMessages', 60),
    ]);
  return { channels, posts, queueSlots, mediaAssets, templates, campaigns, publishLogs, teamMembers, inboxMessages };
}

// CHANNELS
export async function createChannel(
  input: Omit<SocialChannel, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<SocialChannel> {
  const uid = requireUid();
  const id = makeId('ch');
  const data = {
    ownerId: uid,
    platform: input.platform,
    handle: clamp(input.handle, LIMITS.HANDLE_MAX),
    displayName: clamp(input.displayName, LIMITS.NAME_MAX),
    avatarUrl: clamp(input.avatarUrl, LIMITS.URL_MAX),
    followersCount: Math.max(0, Math.min(100_000_000, Math.round(input.followersCount || 0))),
    connectionMode: input.connectionMode,
    defaultHashtags: clamp(input.defaultHashtags, LIMITS.DESC_MAX),
    isActive: Boolean(input.isActive),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'channels', id), data);
    return { id, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `channels/${id}`);
  }
}

export async function updateChannel(
  id: string,
  patch: Partial<Pick<SocialChannel, 'handle' | 'displayName' | 'followersCount' | 'connectionMode' | 'defaultHashtags' | 'isActive'>>,
): Promise<void> {
  requireUid();
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.handle !== undefined) payload.handle = clamp(patch.handle, LIMITS.HANDLE_MAX);
  if (patch.displayName !== undefined) payload.displayName = clamp(patch.displayName, LIMITS.NAME_MAX);
  if (patch.followersCount !== undefined) payload.followersCount = Math.max(0, Math.min(100_000_000, Math.round(patch.followersCount)));
  if (patch.connectionMode !== undefined) payload.connectionMode = patch.connectionMode;
  if (patch.defaultHashtags !== undefined) payload.defaultHashtags = clamp(patch.defaultHashtags, LIMITS.DESC_MAX);
  if (patch.isActive !== undefined) payload.isActive = Boolean(patch.isActive);
  try {
    await updateDoc(doc(db, 'channels', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `channels/${id}`);
  }
}

export async function deleteChannel(id: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'channels', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `channels/${id}`);
  }
}

// POSTS
function sanitizeOverrides(
  overrides: Partial<Record<PlatformId, string>> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!overrides) return out;
  const allowed: PlatformId[] = [
    'instagram',
    'x',
    'linkedin',
    'tiktok',
    'youtube',
    'facebook',
    'threads',
    'pinterest',
    'bluesky',
  ];
  for (const key of allowed) {
    const val = overrides[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      out[key] = clamp(val, LIMITS.CONTENT_MAX);
    }
  }
  return out;
}

export async function savePost(
  input: Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<SocialPost> {
  const uid = requireUid();
  const id = existingId || makeId('post');
  const commonFields = {
    title: clamp(input.title || input.content.slice(0, 60) || 'Untitled Post', LIMITS.TITLE_MAX),
    content: clamp(input.content, LIMITS.CONTENT_MAX),
    platformOverrides: sanitizeOverrides(input.platformOverrides),
    platforms: clampList(input.platforms, LIMITS.ARRAY_MAX, 24) as PlatformId[],
    channelIds: clampList(input.channelIds, LIMITS.ARRAY_MAX, LIMITS.ID_MAX),
    mediaUrls: clampList(input.mediaUrls, LIMITS.ARRAY_MAX, LIMITS.URL_MAX),
    threadSlides: clampList(input.threadSlides, LIMITS.ARRAY_MAX, LIMITS.SLIDE_MAX),
    firstComment: clamp(input.firstComment, LIMITS.COMMENT_MAX),
    linkUrl: clamp(input.linkUrl, LIMITS.URL_MAX),
    campaign: clamp(input.campaign, LIMITS.NAME_MAX),
    postType: input.postType,
    status: input.status,
    scheduledAt: clamp(input.scheduledAt, 64),
    publishedAt: clamp(input.publishedAt, 64),
    evergreen: Boolean(input.evergreen),
    recycleDays: Math.max(0, Math.min(365, Math.round(input.recycleDays || 0))),
    impressions: Math.max(0, Math.min(100_000_000, Math.round(input.impressions || 0))),
    likes: Math.max(0, Math.min(100_000_000, Math.round(input.likes || 0))),
    comments: Math.max(0, Math.min(10_000_000, Math.round(input.comments || 0))),
    shares: Math.max(0, Math.min(10_000_000, Math.round(input.shares || 0))),
    clicks: Math.max(0, Math.min(10_000_000, Math.round(input.clicks || 0))),
    notes: clamp(input.notes, LIMITS.NOTES_MAX),
    aiGenerated: Boolean(input.aiGenerated),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'posts', existingId), commonFields);
      return { id: existingId, ownerId: uid, ...commonFields };
    }
    const createPayload = {
      ownerId: uid,
      ...commonFields,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'posts', id), createPayload);
    return { id, ...createPayload };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `posts/${id}`);
  }
}

export async function updatePostFields(
  id: string,
  patch: Partial<Pick<SocialPost, 'status' | 'scheduledAt' | 'publishedAt' | 'notes' | 'impressions' | 'likes' | 'comments' | 'shares' | 'clicks'>>,
): Promise<void> {
  requireUid();
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.scheduledAt !== undefined) payload.scheduledAt = clamp(patch.scheduledAt, 64);
  if (patch.publishedAt !== undefined) payload.publishedAt = clamp(patch.publishedAt, 64);
  if (patch.notes !== undefined) payload.notes = clamp(patch.notes, LIMITS.NOTES_MAX);
  if (patch.impressions !== undefined) payload.impressions = Math.max(0, Math.round(patch.impressions));
  if (patch.likes !== undefined) payload.likes = Math.max(0, Math.round(patch.likes));
  if (patch.comments !== undefined) payload.comments = Math.max(0, Math.round(patch.comments));
  if (patch.shares !== undefined) payload.shares = Math.max(0, Math.round(patch.shares));
  if (patch.clicks !== undefined) payload.clicks = Math.max(0, Math.round(patch.clicks));
  try {
    await updateDoc(doc(db, 'posts', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${id}`);
  }
}

export async function deletePost(id: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'posts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${id}`);
  }
}

// QUEUE SLOTS
export async function createQueueSlot(
  input: Omit<QueueSlot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<QueueSlot> {
  const uid = requireUid();
  const id = makeId('slot');
  const data = {
    ownerId: uid,
    dayOfWeek: Math.max(0, Math.min(6, Math.round(input.dayOfWeek))),
    time: clamp(input.time, 10),
    label: clamp(input.label, LIMITS.NAME_MAX),
    platforms: clampList(input.platforms, LIMITS.ARRAY_MAX, 24) as PlatformId[],
    enabled: Boolean(input.enabled),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'queueSlots', id), data);
    return { id, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `queueSlots/${id}`);
  }
}

export async function toggleQueueSlot(id: string, enabled: boolean): Promise<void> {
  requireUid();
  try {
    await updateDoc(doc(db, 'queueSlots', id), { enabled, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `queueSlots/${id}`);
  }
}

export async function deleteQueueSlot(id: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'queueSlots', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `queueSlots/${id}`);
  }
}

// MEDIA ASSETS
export async function createMediaAsset(
  input: Omit<MediaAsset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<MediaAsset> {
  const uid = requireUid();
  const id = makeId('med');
  const data = {
    ownerId: uid,
    title: clamp(input.title, LIMITS.TITLE_MAX),
    url: clamp(input.url, LIMITS.URL_MAX),
    mediaType: input.mediaType,
    aspectRatio: clamp(input.aspectRatio, 20),
    tags: clampList(input.tags, LIMITS.ARRAY_MAX, LIMITS.TAG_MAX),
    altText: clamp(input.altText, LIMITS.DESC_MAX),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'mediaAssets', id), data);
    return { id, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `mediaAssets/${id}`);
  }
}

export async function deleteMediaAsset(id: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'mediaAssets', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `mediaAssets/${id}`);
  }
}

// TEMPLATES
export async function createTemplate(
  input: Omit<PostTemplate, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<PostTemplate> {
  const uid = requireUid();
  const id = makeId('tpl');
  const data = {
    ownerId: uid,
    name: clamp(input.name, LIMITS.NAME_MAX),
    category: input.category,
    content: clamp(input.content, LIMITS.CONTENT_MAX),
    platforms: clampList(input.platforms, LIMITS.ARRAY_MAX, 24) as PlatformId[],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'templates', id), data);
    return { id, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `templates/${id}`);
  }
}

export async function deleteTemplate(id: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'templates', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `templates/${id}`);
  }
}

// CAMPAIGNS
export async function createCampaign(
  input: Omit<Campaign, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<Campaign> {
  const uid = requireUid();
  const id = makeId('cmp');
  const data = {
    ownerId: uid,
    name: clamp(input.name, LIMITS.NAME_MAX),
    colorHex: clamp(input.colorHex || '#2563EB', 16),
    description: clamp(input.description, LIMITS.DESC_MAX),
    targetDate: clamp(input.targetDate, 32),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'campaigns', id), data);
    return { id, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `campaigns/${id}`);
  }
}

export async function deleteCampaign(id: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'campaigns', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `campaigns/${id}`);
  }
}

// PUBLISH LOGS
export async function addPublishLog(
  input: Omit<PublishLog, 'id' | 'ownerId' | 'createdAt'>,
): Promise<PublishLog> {
  const uid = requireUid();
  const id = makeId('log');
  const data = {
    ownerId: uid,
    postId: clamp(input.postId, LIMITS.ID_MAX),
    platform: input.platform,
    channelHandle: clamp(input.channelHandle, LIMITS.HANDLE_MAX),
    action: input.action,
    outcome: input.outcome,
    message: clamp(input.message, LIMITS.DESC_MAX),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'publishLogs', id), data);
    return { id, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `publishLogs/${id}`);
  }
}

// TEAM MEMBERS
export async function createTeamMember(
  input: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<TeamMember> {
  const uid = requireUid();
  const id = makeId('tm');
  const data = {
    ownerId: uid,
    name: clamp(input.name, LIMITS.NAME_MAX),
    email: clamp(input.email, LIMITS.TITLE_MAX),
    role: input.role,
    inviteStatus: input.inviteStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'teamMembers', id), data);
    return { id, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `teamMembers/${id}`);
  }
}

export async function updateTeamMember(
  id: string,
  patch: Partial<Pick<TeamMember, 'name' | 'role' | 'inviteStatus'>>,
): Promise<void> {
  requireUid();
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) payload.name = clamp(patch.name, LIMITS.NAME_MAX);
  if (patch.role !== undefined) payload.role = patch.role;
  if (patch.inviteStatus !== undefined) payload.inviteStatus = patch.inviteStatus;
  try {
    await updateDoc(doc(db, 'teamMembers', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teamMembers/${id}`);
  }
}

export async function deleteTeamMember(id: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'teamMembers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `teamMembers/${id}`);
  }
}

// INBOX MESSAGES
export async function createInboxMessage(
  input: Omit<InboxMessage, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<InboxMessage> {
  const uid = requireUid();
  const id = makeId('inb');
  const data = {
    ownerId: uid,
    platform: input.platform,
    itemType: input.itemType,
    senderName: clamp(input.senderName, LIMITS.NAME_MAX),
    senderHandle: clamp(input.senderHandle, LIMITS.HANDLE_MAX),
    message: clamp(input.message, LIMITS.COMMENT_MAX),
    replyText: clamp(input.replyText, LIMITS.COMMENT_MAX),
    status: input.status,
    postTitle: clamp(input.postTitle, LIMITS.TITLE_MAX),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'inboxMessages', id), data);
    return { id, ...data };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `inboxMessages/${id}`);
  }
}

export async function updateInboxMessage(
  id: string,
  patch: Partial<Pick<InboxMessage, 'replyText' | 'status'>>,
): Promise<void> {
  requireUid();
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.replyText !== undefined) payload.replyText = clamp(patch.replyText, LIMITS.COMMENT_MAX);
  if (patch.status !== undefined) payload.status = patch.status;
  try {
    await updateDoc(doc(db, 'inboxMessages', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inboxMessages/${id}`);
  }
}

export async function deleteInboxMessage(id: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'inboxMessages', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inboxMessages/${id}`);
  }
}

// ONE-CLICK SAMPLE WORKSPACE SEED (bounded <= 10 docs total per batch, user triggered only)
export async function seedStarterWorkspace(): Promise<void> {
  const uid = requireUid();
  const batch = writeBatch(db);
  const now = new Date();
  const addDaysIso = (days: number, hour: number, min: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hour, min, 0, 0);
    return d.toISOString();
  };

  const sampleChannels: Array<Omit<SocialChannel, 'createdAt' | 'updatedAt' | 'ownerId'>> = [
    {
      id: makeId('ch'),
      platform: 'instagram',
      handle: '@postlinestudio',
      displayName: 'Postline Studio',
      avatarUrl: GENERATED_MEDIA.creatorPortrait,
      followersCount: 18400,
      connectionMode: 'sandbox',
      defaultHashtags: '#contentstrategy #socialmediatools #creatordesk',
      isActive: true,
    },
    {
      id: makeId('ch'),
      platform: 'x',
      handle: '@postlinehq',
      displayName: 'Postline HQ',
      avatarUrl: GENERATED_MEDIA.creatorPortrait,
      followersCount: 9240,
      connectionMode: 'sandbox',
      defaultHashtags: '#buildinpublic #marketing',
      isActive: true,
    },
    {
      id: makeId('ch'),
      platform: 'linkedin',
      handle: 'postline-studio',
      displayName: 'Postline Studio',
      avatarUrl: GENERATED_MEDIA.creatorPortrait,
      followersCount: 12650,
      connectionMode: 'sandbox',
      defaultHashtags: '#B2BMarketing #ContentOps',
      isActive: true,
    },
    {
      id: makeId('ch'),
      platform: 'tiktok',
      handle: '@postlinestudio',
      displayName: 'Postline Studio',
      avatarUrl: GENERATED_MEDIA.creatorPortrait,
      followersCount: 31200,
      connectionMode: 'sandbox',
      defaultHashtags: '#socialmediatips #creatorworkflow',
      isActive: true,
    },
    {
      id: makeId('ch'),
      platform: 'threads',
      handle: '@postlinestudio',
      displayName: 'Postline Studio',
      avatarUrl: GENERATED_MEDIA.creatorPortrait,
      followersCount: 6820,
      connectionMode: 'sandbox',
      defaultHashtags: '',
      isActive: true,
    },
  ];

  for (const ch of sampleChannels) {
    const { id, ...rest } = ch;
    batch.set(doc(db, 'channels', id), {
      ownerId: uid,
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const chIds = sampleChannels.map((c) => c.id);

  const sampleMedia: Array<Omit<MediaAsset, 'createdAt' | 'updatedAt' | 'ownerId'>> = [
    {
      id: makeId('med'),
      title: 'Morning Studio Desk',
      url: GENERATED_MEDIA.heroDesk,
      mediaType: 'image',
      aspectRatio: '16:9',
      tags: ['workspace', 'editorial', 'launch'],
      altText: 'Sunlit creative agency desk with laptop and coffee cup',
    },
    {
      id: makeId('med'),
      title: 'Acoustic Speaker Hero',
      url: GENERATED_MEDIA.productSpeaker,
      mediaType: 'image',
      aspectRatio: '4:3',
      tags: ['product', 'minimal', 'studio'],
      altText: 'Matte charcoal wireless speaker on pale stone surface',
    },
    {
      id: makeId('med'),
      title: 'Rooftop Reel Cover',
      url: GENERATED_MEDIA.reelRooftop,
      mediaType: 'image',
      aspectRatio: '9:16',
      tags: ['reel', 'story', 'rooftop'],
      altText: 'Mirrorless camera and sketchbook on a rooftop desk at sunset',
    },
    {
      id: makeId('med'),
      title: 'Palette Campaign Flatlay',
      url: GENERATED_MEDIA.campaignFlatlay,
      mediaType: 'image',
      aspectRatio: '4:3',
      tags: ['campaign', 'design', 'flatlay'],
      altText: 'Color swatches, fountain pen, and linen notebook flatlay',
    },
  ];

  for (const asset of sampleMedia) {
    const { id, ...rest } = asset;
    batch.set(doc(db, 'mediaAssets', id), {
      ownerId: uid,
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();

    const batch2 = writeBatch(db);
    const samplePosts: Array<Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = [
      {
        title: 'Q1 Product Launch Teaser',
        content:
          'We spent six months stripping away every distraction from studio acoustics. Meet the new Series 02 matte speaker — tuned for calm rooms, built for daily listening.\n\nDrops Tuesday at 10 AM EST. Early access link in first comment.',
        platformOverrides: {
          x: 'Six months of stripping away distractions. Series 02 matte speaker drops Tuesday at 10 AM EST. First listen link below.',
        },
        platforms: ['instagram', 'x', 'linkedin'],
        channelIds: [chIds[0], chIds[1], chIds[2]],
        mediaUrls: [GENERATED_MEDIA.productSpeaker],
        threadSlides: [],
        firstComment: 'Reserve early access here: https://example.com/series-02 #IndustrialDesign #AudioGear',
        linkUrl: 'https://example.com/series-02',
        campaign: 'Q1 Launch',
        postType: 'post',
        status: 'scheduled',
        scheduledAt: addDaysIso(1, 10, 0),
        publishedAt: '',
        evergreen: false,
        recycleDays: 0,
        impressions: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        clicks: 0,
        notes: 'Confirm final product link before publishing.',
        aiGenerated: false,
      },
      {
        title: 'Behind the Scenes — Rooftop Edit',
        content:
          'How we shoot an entire week of vertical reels in one golden-hour session.\n\nStep 1: Natural backlight.\nStep 2: 3 anchor shots per concept.\nStep 3: Batch captions before leaving the roof.',
        platformOverrides: {},
        platforms: ['instagram', 'tiktok'],
        channelIds: [chIds[0], chIds[3]],
        mediaUrls: [GENERATED_MEDIA.reelRooftop],
        threadSlides: [],
        firstComment: 'Save this checklist for your next batch shoot day.',
        linkUrl: '',
        campaign: 'Creator Workflow',
        postType: 'reel',
        status: 'in_review',
        scheduledAt: addDaysIso(3, 18, 30),
        publishedAt: '',
        evergreen: true,
        recycleDays: 30,
        impressions: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        clicks: 0,
        notes: 'Needs final sign-off from brand lead.',
        aiGenerated: false,
      },
      {
        title: 'Editorial Color System Breakdown',
        content:
          'Great brand feeds rarely rely on loud colors. We keep 60% calm neutrals, 30% structural contrast, and reserve just 10% for high-intent calls to action.\n\nHere is our swatch deck from last week’s client rebrand.',
        platformOverrides: {},
        platforms: ['linkedin', 'threads'],
        channelIds: [chIds[2], chIds[4]],
        mediaUrls: [GENERATED_MEDIA.campaignFlatlay],
        threadSlides: [
          '1/ Most feeds look noisy because every post fights for attention with a different palette.',
          '2/ Anchor your grid with 2 neutral tones that give your product photography breathing room.',
          '3/ Reserve one accent hue strictly for announcements and buttons.',
        ],
        firstComment: 'Download our neutral palette PDF template.',
        linkUrl: '',
        campaign: 'Design Systems',
        postType: 'carousel',
        status: 'published',
        scheduledAt: addDaysIso(-2, 9, 30),
        publishedAt: addDaysIso(-2, 9, 30),
        evergreen: true,
        recycleDays: 45,
        impressions: 14820,
        likes: 942,
        comments: 68,
        shares: 134,
        clicks: 289,
        notes: '',
        aiGenerated: false,
      },
      {
        title: 'Weekly Planning Routine',
        content:
          'Every Monday morning at 9 AM, we lock five days of content in 40 minutes: one educational breakdown, one product spotlight, one behind-the-scenes clip, one community question, and one founder note.',
        platformOverrides: {},
        platforms: ['linkedin', 'x', 'instagram'],
        channelIds: [chIds[2], chIds[1], chIds[0]],
        mediaUrls: [GENERATED_MEDIA.heroDesk],
        threadSlides: [],
        firstComment: '#ContentCalendar #SocialMediaOps #Productivity',
        linkUrl: '',
        campaign: 'Creator Workflow',
        postType: 'post',
        status: 'published',
        scheduledAt: addDaysIso(-5, 11, 0),
        publishedAt: addDaysIso(-5, 11, 0),
        evergreen: true,
        recycleDays: 30,
        impressions: 21450,
        likes: 1380,
        comments: 112,
        shares: 245,
        clicks: 410,
        notes: '',
        aiGenerated: false,
      },
      {
        title: 'Draft: Community Q&A Prompt',
        content:
          'What is the single social media task that eats most of your week right now? Writing hooks, editing reels, resizing creatives, or replying to comments?',
        platformOverrides: {},
        platforms: ['x', 'threads'],
        channelIds: [chIds[1], chIds[4]],
        mediaUrls: [],
        threadSlides: [],
        firstComment: '',
        linkUrl: '',
        campaign: 'Community',
        postType: 'post',
        status: 'draft',
        scheduledAt: '',
        publishedAt: '',
        evergreen: false,
        recycleDays: 0,
        impressions: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        clicks: 0,
        notes: 'Good filler for Thursday afternoon slot.',
        aiGenerated: false,
      },
      {
        title: 'Studio Design Principles',
        content:
          'Quiet software helps you ship better creative work. No crowded popups, no cluttered menus — just your calendar, your queue, and clear results.',
        platformOverrides: {},
        platforms: ['linkedin', 'instagram'],
        channelIds: [chIds[2], chIds[0]],
        mediaUrls: [GENERATED_MEDIA.heroDesk],
        threadSlides: [],
        firstComment: '',
        linkUrl: '',
        campaign: 'Q1 Launch',
        postType: 'post',
        status: 'published',
        scheduledAt: addDaysIso(-9, 14, 0),
        publishedAt: addDaysIso(-9, 14, 0),
        evergreen: false,
        recycleDays: 0,
        impressions: 9840,
        likes: 615,
        comments: 42,
        shares: 88,
        clicks: 175,
        notes: '',
        aiGenerated: false,
      },
    ];

    for (const p of samplePosts) {
      const id = makeId('post');
      batch2.set(doc(db, 'posts', id), {
        ownerId: uid,
        ...p,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const defaultSlots: Array<Omit<QueueSlot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = [
      { dayOfWeek: 1, time: '09:30', label: 'Monday Morning Slot', platforms: ['linkedin', 'x', 'instagram'], enabled: true },
      { dayOfWeek: 3, time: '12:30', label: 'Wednesday Midday Slot', platforms: ['instagram', 'threads'], enabled: true },
      { dayOfWeek: 5, time: '18:00', label: 'Friday Evening Slot', platforms: ['tiktok', 'instagram', 'x'], enabled: true },
    ];
    for (const s of defaultSlots) {
      const id = makeId('slot');
      batch2.set(doc(db, 'queueSlots', id), {
        ownerId: uid,
        ...s,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch2.commit();

    const batch3 = writeBatch(db);
    const campaigns = [
      { name: 'Q1 Launch', colorHex: '#2563EB', description: 'Series 02 speaker release and teaser sequence.', targetDate: addDaysIso(14, 0, 0).slice(0, 10) },
      { name: 'Creator Workflow', colorHex: '#059669', description: 'Behind-the-scenes studio process & tips.', targetDate: addDaysIso(30, 0, 0).slice(0, 10) },
      { name: 'Design Systems', colorHex: '#D97706', description: 'Visual craft, typography, and brand breakdowns.', targetDate: addDaysIso(45, 0, 0).slice(0, 10) },
    ];
    for (const c of campaigns) {
      const id = makeId('cmp');
      batch3.set(doc(db, 'campaigns', id), {
        ownerId: uid,
        ...c,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const templates = [
      {
        name: 'Product Launch Teaser',
        category: 'caption' as const,
        content: 'We spent [timeframe] building [product] to solve [core problem].\n\nWhat changed:\n- [Benefit 1]\n- [Benefit 2]\n\nLaunching [date]. Early access link in comments.',
        platforms: ['instagram', 'linkedin', 'x'] as PlatformId[],
      },
      {
        name: 'Core Brand Hashtags',
        category: 'hashtags' as const,
        content: '#ContentStrategy #SocialMediaMarketing #BrandDesign #CreatorWorkflow #DigitalPublishing',
        platforms: ['instagram', 'linkedin', 'threads'] as PlatformId[],
      },
    ];
    for (const t of templates) {
      const id = makeId('tpl');
      batch3.set(doc(db, 'templates', id), {
        ownerId: uid,
        ...t,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch3.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'workspace_seed');
  }
}
