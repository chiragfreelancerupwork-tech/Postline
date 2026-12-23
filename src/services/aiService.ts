import { auth } from '../lib/firebase';
import type { AiIdea, AiRepurposeVariant, MediaType, PlatformApiStatus, PlatformId } from '../types';

export interface GenerateCaptionParams {
  prompt: string;
  tone: 'professional' | 'casual' | 'bold' | 'educational' | 'promotional' | 'storytelling';
  language: string;
  platforms: PlatformId[];
  mode: 'caption' | 'rewrite' | 'shorten' | 'expand' | 'hook' | 'thread';
  includeEmojis: boolean;
  includeHashtags: boolean;
}

async function getAuthHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extra };
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function generateCaption(params: GenerateCaptionParams): Promise<string> {
  const res = await postJson<{ text: string }>('/api/ai/generate', params);
  return res.text;
}

export async function repurposeContent(params: {
  sourceText: string;
  tone: 'professional' | 'casual' | 'bold' | 'educational' | 'promotional' | 'storytelling';
  language: string;
  platforms: PlatformId[];
}): Promise<AiRepurposeVariant[]> {
  const res = await postJson<{ variants: AiRepurposeVariant[] }>('/api/ai/repurpose', params);
  return res.variants || [];
}

export async function generateContentIdeas(params: {
  niche: string;
  audience?: string;
  goal?: string;
  language: string;
  count: number;
}): Promise<AiIdea[]> {
  const res = await postJson<{ ideas: AiIdea[] }>('/api/ai/ideas', params);
  return res.ideas || [];
}

export async function generateHashtags(params: {
  topic: string;
  platform: PlatformId;
  language: string;
}): Promise<{ niche: string[]; community: string[]; broad: string[] }> {
  return postJson('/api/ai/hashtags', params);
}

export async function generateInboxReply(params: {
  platform: PlatformId;
  senderName: string;
  incomingMessage: string;
  tone: 'friendly' | 'helpful' | 'professional' | 'concise' | 'playful';
  language: string;
}): Promise<string> {
  const res = await postJson<{ reply: string }>('/api/ai/reply', params);
  return res.reply;
}

export async function dispatchPublishWebhook(params: {
  webhookUrl: string;
  payload: {
    event: string;
    postId: string;
    title: string;
    content: string;
    platforms: PlatformId[];
    mediaUrls?: string[];
    scheduledAt?: string;
  };
}): Promise<{ ok: boolean; status: number; statusText: string }> {
  return postJson('/api/publish/webhook', params);
}

export async function publishDirectToPlatforms(params: {
  content: string;
  platformOverrides?: Partial<Record<PlatformId, string>>;
  platforms: PlatformId[];
  mediaUrls?: string[];
  linkUrl?: string;
}): Promise<
  Array<{ platform: string; status: 'published' | 'unconfigured' | 'error'; message: string; externalId?: string }>
> {
  const res = await postJson<{
    results: Array<{ platform: string; status: 'published' | 'unconfigured' | 'error'; message: string; externalId?: string }>;
  }>('/api/publish/direct', params);
  return res.results || [];
}

export async function fetchPlatformStatuses(): Promise<{
  platforms: PlatformApiStatus[];
  stripeConfigured: boolean;
}> {
  const res = await fetch('/api/platforms/status', { headers: await getAuthHeaders() });
  if (!res.ok) throw new Error('Could not check platform API status.');
  return res.json();
}

export async function fetchSchedulerStatus(): Promise<{
  startedAt: string;
  lastTickAt: string;
  intervalSec: number;
  tickCount: number;
  dispatchedCount: number;
  cronHint: string;
}> {
  const res = await fetch('/api/scheduler/status', { headers: await getAuthHeaders() });
  if (!res.ok) throw new Error('Could not read scheduler status.');
  return res.json();
}

export async function recordSchedulerDispatch(count: number): Promise<void> {
  await postJson('/api/scheduler/record-dispatch', { count });
}

export async function syncAnalyticsStatus(): Promise<{
  syncedAt: string;
  configuredCount: number;
  configuredPlatforms: string[];
  unconfiguredPlatforms: Array<{ id: string; name: string; missingEnv: string[] }>;
  message: string;
}> {
  return postJson('/api/analytics/sync', {});
}

export async function uploadMediaFile(file: File): Promise<{
  url: string;
  mimeType: string;
  sizeBytes: number;
  mediaType: MediaType;
}> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('File must be 15 MB or smaller.');
  }
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
  return postJson('/api/media/upload', {
    filename: file.name,
    mimeType: file.type,
    base64Data,
  });
}

export interface McpTokenMeta {
  jti: string;
  label: string;
  createdAt: string;
  expiresAt: string;
}

export interface McpDraft {
  id: string;
  title: string;
  content: string;
  platforms: PlatformId[];
  scheduledAt: string;
  status: 'draft' | 'scheduled';
  createdAt: string;
}

export async function listMcpTokens(): Promise<McpTokenMeta[]> {
  const res = await fetch('/api/mcp/tokens', { headers: await getAuthHeaders() });
  if (!res.ok) throw new Error('Could not load MCP tokens.');
  const data = (await res.json()) as { tokens?: McpTokenMeta[] };
  return data.tokens || [];
}

export async function createMcpToken(label: string): Promise<{ token: string; meta: McpTokenMeta }> {
  return postJson('/api/mcp/tokens', { label });
}

export async function revokeMcpToken(jti: string): Promise<void> {
  const res = await fetch(`/api/mcp/tokens/${encodeURIComponent(jti)}`, {
    method: 'DELETE',
    headers: await getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Could not revoke MCP token.');
}

export async function listMcpDrafts(): Promise<McpDraft[]> {
  const res = await fetch('/api/mcp/drafts', { headers: await getAuthHeaders() });
  if (!res.ok) throw new Error('Could not load drafts from Claude.');
  const data = (await res.json()) as { drafts?: McpDraft[] };
  return data.drafts || [];
}

export async function deleteMcpDraft(id: string): Promise<void> {
  const res = await fetch(`/api/mcp/drafts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: await getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Could not remove MCP draft.');
}
