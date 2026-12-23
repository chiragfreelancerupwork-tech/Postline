import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_VERCEL = Boolean(process.env.VERCEL);
const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '25mb' }));

// Baseline security headers (no X-Frame-Options so embedded preview iframes continue to work)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Load Firebase project ID for cryptographic ID-token verification
let FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID?.trim() || '';
if (!FIREBASE_PROJECT_ID) {
  try {
    const candidates = [
      path.resolve(__dirname, 'firebase-applet-config.json'),
      path.resolve(__dirname, '..', 'firebase-applet-config.json'),
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
    ];
    for (const cfgPath of candidates) {
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
        FIREBASE_PROJECT_ID = cfg.projectId?.trim() || '';
        if (FIREBASE_PROJECT_ID) break;
      }
    }
  } catch {
    FIREBASE_PROJECT_ID = '';
  }
}

interface AuthedRequest extends Request {
  uid?: string;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let certCache: { certs: Record<string, string>; expiresAt: number } = { certs: {}, expiresAt: 0 };

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certCache.expiresAt && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase public signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  const ttlMs = match ? Math.min(Number(match[1]) * 1000, 6 * 60 * 60 * 1000) : 60 * 60 * 1000;
  certCache = { certs, expiresAt: now + ttlMs };
  return certs;
}

function decodeBase64Url(segment: string): Buffer {
  const norm = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<{ uid: string }> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase project ID is not configured on the server.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid token algorithm.');
  }

  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = decodeBase64Url(sigB64);
  if (!verifier.verify(cert, sigBuf)) {
    throw new Error('Invalid token signature.');
  }

  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
  };
  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.iss !== expectedIss) throw new Error('Invalid token issuer.');
  if (payload.aud !== FIREBASE_PROJECT_ID) throw new Error('Invalid token audience.');
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error('Invalid token subject.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) throw new Error('Token expired.');
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) throw new Error('Invalid token issued-at.');
  if (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 60) {
    throw new Error('Invalid token auth_time.');
  }

  return { uid: payload.sub };
}

async function requireAuth(req: AuthedRequest, res: Response, next: () => void) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Authentication required. Please sign in and retry.' });
  }
  try {
    const { uid } = await verifyFirebaseIdToken(match[1].trim());
    req.uid = uid;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
  }
}

function createRateLimiter(options: { windowMs: number; max: number; message: string }) {
  const buckets = new Map<string, number[]>();
  return (req: AuthedRequest, res: Response, next: () => void) => {
    const key = req.uid || req.ip || 'anon';
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const recent = (buckets.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= options.max) {
      return res.status(429).json({ error: options.message });
    }
    recent.push(now);
    buckets.set(key, recent);
    if (buckets.size > 2000) {
      for (const [k, list] of buckets.entries()) {
        if (list.every((ts) => ts <= cutoff)) buckets.delete(k);
      }
    }
    return next();
  };
}

const aiLimiter = createRateLimiter({ windowMs: 60_000, max: 20, message: 'Too many AI requests. Please wait a minute.' });
const uploadLimiter = createRateLimiter({ windowMs: 60_000, max: 15, message: 'Upload limit reached. Please wait a minute.' });
const publishLimiter = createRateLimiter({ windowMs: 60_000, max: 20, message: 'Publish rate limit reached. Please wait a minute.' });
const syncLimiter = createRateLimiter({ windowMs: 60_000, max: 30, message: 'Sync rate limit reached. Please wait a minute.' });

const UPLOADS_DIR = IS_VERCEL ? '/tmp/postline-uploads' : path.resolve(__dirname, 'uploads');
try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch {
  // Ignore mkdir failures in read-only environments
}

app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    next();
  },
  express.static(UPLOADS_DIR, { dotfiles: 'ignore', index: false }),
);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function handleAiError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'AI request failed.';
  if (message.includes('API_KEY') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    return res.status(503).json({
      error: 'Gemini API key is missing or invalid. Please check Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return res.status(429).json({
      error: 'AI quota limit reached. Please wait a moment and try again.',
    });
  }
  console.error('[AI Error]', message);
  return res.status(500).json({ error: message });
}

// PLATFORM CREDENTIAL STATUS (booleans only — never returns secret values)
const PLATFORM_ENV_SPEC: Array<{
  id: string;
  name: string;
  maxChars: number;
  requiredEnv: string[];
}> = [
  { id: 'instagram', name: 'Instagram', maxChars: 2200, requiredEnv: ['INSTAGRAM_ACCESS_TOKEN', 'IG_USER_ID'] },
  { id: 'x', name: 'X (Twitter)', maxChars: 280, requiredEnv: ['X_ACCESS_TOKEN'] },
  { id: 'linkedin', name: 'LinkedIn', maxChars: 3000, requiredEnv: ['LINKEDIN_ACCESS_TOKEN', 'LINKEDIN_AUTHOR_URN'] },
  { id: 'tiktok', name: 'TikTok', maxChars: 2200, requiredEnv: ['TIKTOK_ACCESS_TOKEN'] },
  { id: 'youtube', name: 'YouTube Shorts', maxChars: 5000, requiredEnv: ['YOUTUBE_ACCESS_TOKEN'] },
  { id: 'facebook', name: 'Facebook', maxChars: 5000, requiredEnv: ['META_PAGE_ACCESS_TOKEN', 'META_PAGE_ID'] },
  { id: 'threads', name: 'Threads', maxChars: 500, requiredEnv: ['THREADS_ACCESS_TOKEN', 'THREADS_USER_ID'] },
  { id: 'pinterest', name: 'Pinterest', maxChars: 500, requiredEnv: ['PINTEREST_ACCESS_TOKEN', 'PINTEREST_BOARD_ID'] },
  { id: 'bluesky', name: 'Bluesky', maxChars: 300, requiredEnv: ['BLUESKY_HANDLE', 'BLUESKY_APP_PASSWORD'] },
];

function getPlatformStatuses() {
  return PLATFORM_ENV_SPEC.map((spec) => ({
    id: spec.id,
    name: spec.name,
    maxChars: spec.maxChars,
    requiredEnv: spec.requiredEnv,
    configured: spec.requiredEnv.every((k) => Boolean(process.env[k]?.trim())),
    missingEnv: spec.requiredEnv.filter((k) => !process.env[k]?.trim()),
  }));
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  });
});

app.get('/api/platforms/status', requireAuth, (_req: AuthedRequest, res: Response) => {
  res.json({
    platforms: getPlatformStatuses(),
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  });
});

// FILE UPLOAD (Validated MIME + 15MB cap + safe random filename)
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
};

const uploadSchema = z.object({
  filename: z.string().min(1).max(200),
  mimeType: z.string().refine((m) => m in ALLOWED_MIME_EXT, 'Unsupported file type.'),
  base64Data: z.string().min(10),
});

function matchesMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  switch (mimeType) {
    case 'image/png':
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/gif': {
      const hdr = buffer.subarray(0, 6).toString('ascii');
      return hdr === 'GIF87a' || hdr === 'GIF89a';
    }
    case 'image/webp':
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'video/mp4':
      return buffer.subarray(4, 8).toString('ascii') === 'ftyp';
    case 'video/webm':
      return buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
    default:
      return false;
  }
}

app.post('/api/media/upload', requireAuth, uploadLimiter, (req: AuthedRequest, res: Response) => {
  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Only JPG, PNG, WebP, GIF, MP4, and WebM files are allowed.' });
  }
  const { mimeType, base64Data } = parsed.data;
  try {
    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(cleanBase64, 'base64');
    const MAX_BYTES = 15 * 1024 * 1024;
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      return res.status(413).json({ error: 'File must be between 1 byte and 15 MB.' });
    }
    if (!matchesMagicBytes(buffer, mimeType)) {
      return res.status(400).json({ error: 'Uploaded file contents do not match the declared media type.' });
    }
    const ext = ALLOWED_MIME_EXT[mimeType];
    const safeName = `${Date.now().toString(36)}_${crypto.randomBytes(8).toString('hex')}${ext}`;
    const targetPath = path.join(UPLOADS_DIR, safeName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload destination.' });
    }
    fs.writeFileSync(targetPath, buffer);
    return res.status(201).json({
      url: `/uploads/${safeName}`,
      mimeType,
      sizeBytes: buffer.length,
      mediaType: mimeType.startsWith('video/') ? 'video' : 'image',
    });
  } catch (err) {
    console.error('[Upload Error]', err);
    return res.status(500).json({ error: 'Failed to store uploaded file.' });
  }
});

// AI ENDPOINTS
const generateSchema = z.object({
  prompt: z.string().min(3).max(2000),
  tone: z.enum(['professional', 'casual', 'bold', 'educational', 'promotional', 'storytelling']).default('professional'),
  language: z.string().min(2).max(40).default('English'),
  platforms: z.array(z.string().max(32)).min(1).max(10).default(['instagram']),
  mode: z.enum(['caption', 'rewrite', 'shorten', 'expand', 'hook', 'thread']).default('caption'),
  includeEmojis: z.boolean().default(true),
  includeHashtags: z.boolean().default(true),
});

const repurposeSchema = z.object({
  sourceText: z.string().min(10).max(5000),
  tone: z.enum(['professional', 'casual', 'bold', 'educational', 'promotional', 'storytelling']).default('professional'),
  language: z.string().min(2).max(40).default('English'),
  platforms: z.array(z.enum(['instagram', 'x', 'linkedin', 'tiktok', 'youtube', 'facebook', 'threads', 'pinterest', 'bluesky'])).min(1).max(9),
});

const ideasSchema = z.object({
  niche: z.string().min(2).max(200),
  audience: z.string().max(200).optional(),
  goal: z.string().max(200).optional(),
  language: z.string().min(2).max(40).default('English'),
  count: z.number().int().min(3).max(7).default(5),
});

const hashtagsSchema = z.object({
  topic: z.string().min(3).max(1000),
  platform: z.string().max(32).default('instagram'),
  language: z.string().min(2).max(40).default('English'),
});

const replySchema = z.object({
  platform: z.string().max(32),
  senderName: z.string().max(120),
  incomingMessage: z.string().min(2).max(2000),
  tone: z.enum(['friendly', 'helpful', 'professional', 'concise', 'playful']).default('friendly'),
  language: z.string().min(2).max(40).default('English'),
});

app.post('/api/ai/generate', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid input parameters.', details: parsed.error.flatten() });
  }
  const { prompt, tone, language, platforms, mode, includeEmojis, includeHashtags } = parsed.data;
  try {
    const ai = getGeminiClient();
    const modeInstructions: Record<string, string> = {
      caption: 'Write a ready-to-publish social media caption with a compelling opening line, concise body, and clear call-to-action.',
      rewrite: 'Rewrite and polish the provided draft so it reads more naturally, clearly, and engagingly.',
      shorten: 'Tighten and shorten the provided draft into a punchy, high-impact post without losing the core message.',
      expand: 'Expand the provided draft into a richer, more insightful post with concrete takeaways and clear formatting.',
      hook: 'Write 1 irresistible scroll-stopping opening hook followed by the polished post body.',
      thread: 'Write a cohesive 4-part social media thread formatted as Slide 1 / Slide 2 / Slide 3 / Slide 4 separated by blank lines with "---" between slides.',
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are a senior social media strategist and copywriter. Write strictly in ${language}. Tone: ${tone}. Target platforms: ${platforms.join(', ')}. ${modeInstructions[mode]} ${includeEmojis ? 'Use restrained, tasteful emojis.' : 'Do NOT use any emojis.'} ${includeHashtags ? 'End with 3-5 focused hashtags on a new line.' : 'Do NOT include hashtags.'} Return only the final post copy with no meta commentary, quotes, or markdown headers.`,
      input: prompt,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    return res.json({ text: interaction.output_text?.trim() ?? '' });
  } catch (err) {
    return handleAiError(res, err);
  }
});

app.post('/api/ai/repurpose', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = repurposeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid repurpose input.', details: parsed.error.flatten() });
  }
  const { sourceText, tone, language, platforms } = parsed.data;
  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You adapt one master social post into native versions for specific platforms. Write strictly in ${language} with a ${tone} tone. Respect each platform's character limit and cultural voice (X max 260 chars, Threads max 450 chars, Bluesky max 280 chars, Pinterest max 450 chars, LinkedIn structured storytelling, Instagram visual hook + concise CTA, TikTok energetic short script hook, YouTube Shorts title + description). Return strictly valid JSON matching the schema.`,
      input: `Adapt this source content for these platforms (${platforms.join(', ')}):\n\n${sourceText}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            variants: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  platform: { type: 'string' },
                  content: { type: 'string' },
                  firstComment: { type: 'string' },
                  suggestedTime: { type: 'string' },
                },
                required: ['platform', 'content', 'firstComment', 'suggestedTime'],
              },
            },
          },
          required: ['variants'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{"variants":[]}';
    return res.json(JSON.parse(raw));
  } catch (err) {
    return handleAiError(res, err);
  }
});

app.post('/api/ai/ideas', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = ideasSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid ideas request.', details: parsed.error.flatten() });
  }
  const { niche, audience, goal, language, count } = parsed.data;
  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are an editorial social media planner. Generate exactly ${count} concrete, high-performing post ideas in ${language}. Return valid JSON matching the schema.`,
      input: `Niche/Brand: ${niche}\nTarget audience: ${audience || 'General engaged audience'}\nPrimary goal: ${goal || 'Brand awareness and engagement'}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            ideas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  hook: { type: 'string' },
                  content: { type: 'string' },
                  postType: { type: 'string' },
                  bestDay: { type: 'string' },
                  bestTime: { type: 'string' },
                  platforms: { type: 'array', items: { type: 'string' } },
                },
                required: ['title', 'hook', 'content', 'postType', 'bestDay', 'bestTime', 'platforms'],
              },
            },
          },
          required: ['ideas'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{"ideas":[]}';
    return res.json(JSON.parse(raw));
  } catch (err) {
    return handleAiError(res, err);
  }
});

app.post('/api/ai/hashtags', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = hashtagsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid hashtags request.' });
  }
  const { topic, platform, language } = parsed.data;
  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `Return focused, non-spammy hashtags for ${platform} in ${language}. Group them cleanly into niche, community, and broad.`,
      input: topic,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            niche: { type: 'array', items: { type: 'string' } },
            community: { type: 'array', items: { type: 'string' } },
            broad: { type: 'array', items: { type: 'string' } },
          },
          required: ['niche', 'community', 'broad'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{"niche":[],"community":[],"broad":[]}';
    return res.json(JSON.parse(raw));
  } catch (err) {
    return handleAiError(res, err);
  }
});

app.post('/api/ai/reply', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = replySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid reply request.' });
  }
  const { platform, senderName, incomingMessage, tone, language } = parsed.data;
  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are a brand community manager replying on ${platform}. Write one concise, natural, human reply in ${language} with a ${tone} tone. Keep it under 280 characters unless needed. Return only the reply text with no quotes or preamble.`,
      input: `From ${senderName}: "${incomingMessage}"`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });
    return res.json({ reply: interaction.output_text?.trim() ?? '' });
  } catch (err) {
    return handleAiError(res, err);
  }
});

// DIRECT LIVE PLATFORM ADAPTERS (execute real HTTP calls ONLY when env credentials exist)
async function publishToPlatformDirect(
  platform: string,
  text: string,
  mediaUrls: string[] = [],
  linkUrl?: string,
): Promise<{ platform: string; status: 'published' | 'unconfigured' | 'error'; message: string; externalId?: string }> {
  try {
    if (platform === 'bluesky') {
      const identifier = process.env.BLUESKY_HANDLE?.trim();
      const password = process.env.BLUESKY_APP_PASSWORD?.trim();
      if (!identifier || !password) {
        return { platform, status: 'unconfigured', message: 'Set BLUESKY_HANDLE and BLUESKY_APP_PASSWORD in server secrets.' };
      }
      const sessRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      if (!sessRes.ok) {
        return { platform, status: 'error', message: `Bluesky auth failed (${sessRes.status}).` };
      }
      const sess = (await sessRes.json()) as { accessJwt: string; did: string };
      const postRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess.accessJwt}` },
        body: JSON.stringify({
          repo: sess.did,
          collection: 'app.bsky.feed.post',
          record: {
            $type: 'app.bsky.feed.post',
            text: text.slice(0, 300),
            createdAt: new Date().toISOString(),
          },
        }),
      });
      if (!postRes.ok) {
        return { platform, status: 'error', message: `Bluesky publish failed (${postRes.status}).` };
      }
      const out = (await postRes.json()) as { uri?: string };
      return { platform, status: 'published', message: 'Published live to Bluesky.', externalId: out.uri };
    }

    if (platform === 'x') {
      const token = process.env.X_ACCESS_TOKEN?.trim();
      if (!token) {
        return { platform, status: 'unconfigured', message: 'Set X_ACCESS_TOKEN in server secrets for live posting.' };
      }
      const res = await fetch('https://api.twitter.com/2/tweets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text: text.slice(0, 280) }),
      });
      const body = (await res.json().catch(() => ({}))) as { data?: { id?: string }; detail?: string };
      if (!res.ok) {
        return { platform, status: 'error', message: body.detail || `X API returned HTTP ${res.status}.` };
      }
      return { platform, status: 'published', message: 'Published live to X.', externalId: body.data?.id };
    }

    if (platform === 'linkedin') {
      const token = process.env.LINKEDIN_ACCESS_TOKEN?.trim();
      const author = process.env.LINKEDIN_AUTHOR_URN?.trim();
      if (!token || !author) {
        return { platform, status: 'unconfigured', message: 'Set LINKEDIN_ACCESS_TOKEN and LINKEDIN_AUTHOR_URN in server secrets.' };
      }
      const res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Restli-Protocol-Version': '2.0.0',
        },
        body: JSON.stringify({
          author,
          lifecycleState: 'PUBLISHED',
          specificContent: {
            'com.linkedin.ugc.ShareContent': {
              shareCommentary: { text: text.slice(0, 3000) },
              shareMediaCategory: 'NONE',
            },
          },
          visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
        }),
      });
      if (!res.ok) {
        return { platform, status: 'error', message: `LinkedIn API returned HTTP ${res.status}.` };
      }
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      return { platform, status: 'published', message: 'Published live to LinkedIn.', externalId: data.id };
    }

    if (platform === 'facebook') {
      const token = process.env.META_PAGE_ACCESS_TOKEN?.trim();
      const pageId = process.env.META_PAGE_ID?.trim();
      if (!token || !pageId) {
        return { platform, status: 'unconfigured', message: 'Set META_PAGE_ACCESS_TOKEN and META_PAGE_ID in server secrets.' };
      }
      const params = new URLSearchParams({ message: text, access_token: token });
      if (linkUrl) params.set('link', linkUrl);
      const res = await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(pageId)}/feed`, {
        method: 'POST',
        body: params,
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!res.ok) {
        return { platform, status: 'error', message: data.error?.message || `Facebook API error ${res.status}.` };
      }
      return { platform, status: 'published', message: 'Published live to Facebook Page.', externalId: data.id };
    }

    if (platform === 'instagram') {
      const token = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
      const igUserId = process.env.IG_USER_ID?.trim();
      if (!token || !igUserId) {
        return { platform, status: 'unconfigured', message: 'Set INSTAGRAM_ACCESS_TOKEN and IG_USER_ID in server secrets.' };
      }
      const publicImg = mediaUrls.find((u) => u.startsWith('https://'));
      if (!publicImg) {
        return { platform, status: 'error', message: 'Instagram Graph API requires a publicly reachable HTTPS image URL.' };
      }
      const cParams = new URLSearchParams({ image_url: publicImg, caption: text.slice(0, 2200), access_token: token });
      const cRes = await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(igUserId)}/media`, {
        method: 'POST',
        body: cParams,
      });
      const cData = (await cRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!cRes.ok || !cData.id) {
        return { platform, status: 'error', message: cData.error?.message || `IG container error ${cRes.status}.` };
      }
      const pParams = new URLSearchParams({ creation_id: cData.id, access_token: token });
      const pRes = await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(igUserId)}/media_publish`, {
        method: 'POST',
        body: pParams,
      });
      const pData = (await pRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!pRes.ok) {
        return { platform, status: 'error', message: pData.error?.message || `IG publish error ${pRes.status}.` };
      }
      return { platform, status: 'published', message: 'Published live to Instagram.', externalId: pData.id };
    }

    if (platform === 'threads') {
      const token = process.env.THREADS_ACCESS_TOKEN?.trim();
      const userId = process.env.THREADS_USER_ID?.trim();
      if (!token || !userId) {
        return { platform, status: 'unconfigured', message: 'Set THREADS_ACCESS_TOKEN and THREADS_USER_ID in server secrets.' };
      }
      const cParams = new URLSearchParams({ media_type: 'TEXT', text: text.slice(0, 500), access_token: token });
      const cRes = await fetch(`https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads`, {
        method: 'POST',
        body: cParams,
      });
      const cData = (await cRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!cRes.ok || !cData.id) {
        return { platform, status: 'error', message: cData.error?.message || `Threads error ${cRes.status}.` };
      }
      const pParams = new URLSearchParams({ creation_id: cData.id, access_token: token });
      const pRes = await fetch(`https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads_publish`, {
        method: 'POST',
        body: pParams,
      });
      const pData = (await pRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!pRes.ok) {
        return { platform, status: 'error', message: pData.error?.message || `Threads publish error ${pRes.status}.` };
      }
      return { platform, status: 'published', message: 'Published live to Threads.', externalId: pData.id };
    }

    const spec = PLATFORM_ENV_SPEC.find((s) => s.id === platform);
    if (!spec || !spec.requiredEnv.every((k) => Boolean(process.env[k]?.trim()))) {
      return {
        platform,
        status: 'unconfigured',
        message: `Set ${spec?.requiredEnv.join(', ') || 'platform OAuth tokens'} in server secrets for direct ${platform} publishing.`,
      };
    }

    return {
      platform,
      status: 'unconfigured',
      message: `${spec.name} video/pin API upload requires OAuth callback + multipart media upload configured for your developer app.`,
    };
  } catch (err) {
    return {
      platform,
      status: 'error',
      message: err instanceof Error ? err.message : 'Network error calling platform API.',
    };
  }
}

const directPublishSchema = z.object({
  content: z.string().min(1).max(5000),
  platformOverrides: z.record(z.string(), z.string().max(5000)).optional(),
  platforms: z.array(z.string().max(32)).min(1).max(10),
  mediaUrls: z.array(z.string().max(1000)).max(10).optional(),
  linkUrl: z.string().max(1000).optional(),
});

app.post('/api/publish/direct', requireAuth, publishLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = directPublishSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid direct publish payload.' });
  }
  const { content, platformOverrides = {}, platforms, mediaUrls = [], linkUrl } = parsed.data;
  const results = await Promise.all(
    platforms.map((pl) => publishToPlatformDirect(pl, platformOverrides[pl] || content, mediaUrls, linkUrl)),
  );
  return res.json({ results });
});

// BACKGROUND SCHEDULER HEARTBEAT
const schedulerState = {
  startedAt: new Date().toISOString(),
  lastTickAt: new Date().toISOString(),
  intervalSec: 60,
  tickCount: 0,
  dispatchedCount: 0,
};

if (!IS_VERCEL) {
  setInterval(() => {
    schedulerState.lastTickAt = new Date().toISOString();
    schedulerState.tickCount += 1;
  }, 60_000);
}

app.get('/api/scheduler/status', requireAuth, (_req: AuthedRequest, res: Response) => {
  res.json({
    ...schedulerState,
    cronEndpoint: '/api/publish/direct',
    cronHint: 'Invoke via Cloud Scheduler or keep your Postline tab open for automatic due-post dispatch.',
  });
});

app.post('/api/scheduler/record-dispatch', requireAuth, syncLimiter, (req: AuthedRequest, res: Response) => {
  const count = Math.max(0, Math.min(50, Number(req.body?.count) || 0));
  schedulerState.dispatchedCount += count;
  schedulerState.lastTickAt = new Date().toISOString();
  res.json({ ok: true, ...schedulerState });
});

// ANALYTICS SYNC STATUS
app.post('/api/analytics/sync', requireAuth, syncLimiter, (_req: AuthedRequest, res: Response) => {
  const statuses = getPlatformStatuses();
  const configured = statuses.filter((s) => s.configured);
  const unconfigured = statuses.filter((s) => !s.configured);
  return res.json({
    syncedAt: new Date().toISOString(),
    configuredCount: configured.length,
    configuredPlatforms: configured.map((s) => s.id),
    unconfiguredPlatforms: unconfigured.map((s) => ({ id: s.id, name: s.name, missingEnv: s.missingEnv })),
    message:
      configured.length > 0
        ? `Connected APIs detected for ${configured.map((c) => c.name).join(', ')}. Live insight polling requires read-insights OAuth scope.`
        : 'No platform OAuth tokens configured yet. Use inline metric editing or CSV import, or add server secrets for live API sync.',
  });
});

// OUTBOUND HTTPS WEBHOOK (SSRF, DNS, and redirect guarded)
function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.toLowerCase();
  if (ip.startsWith('::ffff:')) {
    const v4 = ip.slice(7);
    if (net.isIPv4(v4)) return isPrivateOrReservedIp(v4);
    return true;
  }
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (family === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (/^f[cd][0-9a-f]{0,2}:/.test(ip)) return true;
    if (/^fe[89ab][0-9a-f]:/.test(ip)) return true;
    if (ip.startsWith('ff')) return true;
    return false;
  }
  return true;
}

function isSafeWebhookUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:') return false;
    const rawHost = parsed.hostname.toLowerCase().replace(/\.$/, '');
    const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
    if (!host) return false;
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.includes('metadata.google')
    ) {
      return false;
    }
    if (net.isIP(host) !== 0 && isPrivateOrReservedIp(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function isSafeWebhookDestination(urlString: string): Promise<boolean> {
  if (!isSafeWebhookUrl(urlString)) return false;
  const parsed = new URL(urlString);
  const rawHost = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
  if (net.isIP(host) !== 0) {
    return !isPrivateOrReservedIp(host);
  }
  try {
    const records = await dns.lookup(host, { all: true });
    if (records.length === 0) return false;
    return records.every((rec) => !isPrivateOrReservedIp(rec.address));
  } catch {
    return false;
  }
}

const webhookSchema = z.object({
  webhookUrl: z.string().url().max(500),
  payload: z.object({
    event: z.string().max(64),
    postId: z.string().max(128),
    title: z.string().max(200),
    content: z.string().max(6000),
    platforms: z.array(z.string().max(32)).max(10),
    mediaUrls: z.array(z.string().max(1000)).max(10).optional(),
    scheduledAt: z.string().max(64).optional(),
  }),
});

app.post('/api/publish/webhook', requireAuth, publishLimiter, async (req: AuthedRequest, res: Response) => {
  const parsed = webhookSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid webhook payload.' });
  }
  const { webhookUrl, payload } = parsed.data;
  if (!(await isSafeWebhookDestination(webhookUrl))) {
    return res.status(400).json({ error: 'Webhook URL must resolve to a public HTTPS endpoint.' });
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Postline-Dispatcher/1.0' },
      body: JSON.stringify({ ...payload, dispatchedAt: new Date().toISOString() }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (response.status >= 300 && response.status < 400) {
      return res.status(400).json({ error: 'Webhook redirects are blocked for security. Use the final HTTPS endpoint.' });
    }
    return res.json({
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Webhook delivery failed.';
    return res.status(502).json({ error: message });
  }
});

// POSTLINE MCP SERVER (Claude Desktop / Streamable HTTP JSON-RPC 2.0)
const MCP_TOKEN_SECRET =
  process.env.MCP_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const MCP_TOKEN_PREFIX = 'pl_mcp_';
const MCP_TOKEN_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

interface McpTokenMeta {
  jti: string;
  uid: string;
  label: string;
  createdAt: string;
  expiresAt: string;
}

interface McpDraftRecord {
  id: string;
  uid: string;
  title: string;
  content: string;
  platforms: string[];
  scheduledAt: string;
  status: 'draft' | 'scheduled';
  createdAt: string;
}

const mcpTokenMetaByJti = new Map<string, McpTokenMeta>();
const revokedMcpJtis = new Set<string>();

const DATA_DIR = IS_VERCEL ? '/tmp/postline-data' : path.resolve(__dirname, 'data');
const MCP_DRAFTS_FILE = path.join(DATA_DIR, 'mcp_drafts.json');
try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
} catch {
  // Ignore mkdir failures in read-only environments
}

function loadMcpDrafts(): Record<string, McpDraftRecord[]> {
  try {
    if (!fs.existsSync(MCP_DRAFTS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(MCP_DRAFTS_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, McpDraftRecord[]>;
    }
    return {};
  } catch {
    return {};
  }
}

function saveMcpDrafts(store: Record<string, McpDraftRecord[]>): void {
  fs.writeFileSync(MCP_DRAFTS_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function signMcpPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', MCP_TOKEN_SECRET).update(payloadB64).digest('base64url');
}

function mintMcpToken(uid: string, label: string): { token: string; meta: McpTokenMeta } {
  const jti = crypto.randomBytes(12).toString('hex');
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + MCP_TOKEN_TTL_SEC;
  const payload = Buffer.from(JSON.stringify({ uid, jti, iat: nowSec, exp: expSec })).toString('base64url');
  const sig = signMcpPayload(payload);
  const meta: McpTokenMeta = {
    jti,
    uid,
    label: label.trim().slice(0, 80) || 'Claude Desktop',
    createdAt: new Date(nowSec * 1000).toISOString(),
    expiresAt: new Date(expSec * 1000).toISOString(),
  };
  mcpTokenMetaByJti.set(jti, meta);
  return { token: `${MCP_TOKEN_PREFIX}${payload}.${sig}`, meta };
}

function verifyMcpToken(rawToken: string): { uid: string; jti: string } {
  if (!rawToken.startsWith(MCP_TOKEN_PREFIX)) {
    throw new Error('Invalid MCP token format.');
  }
  const body = rawToken.slice(MCP_TOKEN_PREFIX.length);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0) throw new Error('Malformed MCP token.');
  const payloadB64 = body.slice(0, dotIdx);
  const sigB64 = body.slice(dotIdx + 1);
  const expectedSig = signMcpPayload(payloadB64);
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error('Invalid MCP token signature.');
  }
  const decoded = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    uid?: string;
    jti?: string;
    exp?: number;
  };
  const nowSec = Math.floor(Date.now() / 1000);
  if (!decoded.uid || !decoded.jti || typeof decoded.exp !== 'number' || decoded.exp <= nowSec) {
    throw new Error('MCP token expired or invalid.');
  }
  if (revokedMcpJtis.has(decoded.jti)) {
    throw new Error('MCP token has been revoked.');
  }
  return { uid: decoded.uid, jti: decoded.jti };
}

async function requireMcpAuth(req: AuthedRequest, res: Response, next: () => void) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.setHeader('WWW-Authenticate', 'Bearer realm="postline-mcp"');
    return res.status(401).json({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32001, message: 'Authentication required. Provide Authorization: Bearer <token>.' },
    });
  }
  const token = match[1].trim();
  try {
    if (token.startsWith(MCP_TOKEN_PREFIX)) {
      const verified = verifyMcpToken(token);
      req.uid = verified.uid;
      return next();
    }
    const verified = await verifyFirebaseIdToken(token);
    req.uid = verified.uid;
    return next();
  } catch {
    res.setHeader('WWW-Authenticate', 'Bearer realm="postline-mcp", error="invalid_token"');
    return res.status(401).json({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32001, message: 'Invalid, expired, or revoked MCP token.' },
    });
  }
}

const mcpLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  message: 'MCP rate limit reached. Please wait a minute.',
});

const mcpDraftCreateSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1).max(5000),
  platforms: z
    .array(z.enum(['instagram', 'x', 'linkedin', 'tiktok', 'youtube', 'facebook', 'threads', 'pinterest', 'bluesky']))
    .min(1)
    .max(9)
    .default(['instagram']),
  scheduledAt: z.string().max(64).optional().default(''),
  status: z.enum(['draft', 'scheduled']).optional().default('draft'),
});

const MCP_TOOLS = [
  {
    name: 'postline_list_platforms',
    description: 'List all 9 supported social media platforms, character limits, and whether live publishing tokens are configured.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'postline_generate_caption',
    description: 'Generate a ready-to-publish social media caption, rewrite, hook, or 4-part thread using Gemini AI (supports English, Gujarati, Hindi, etc.).',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Topic or draft text to turn into a post.' },
        tone: { type: 'string', enum: ['professional', 'casual', 'bold', 'educational', 'promotional', 'storytelling'] },
        language: { type: 'string', description: 'Output language, e.g. English or Gujarati.' },
        platforms: { type: 'array', items: { type: 'string' } },
        mode: { type: 'string', enum: ['caption', 'rewrite', 'shorten', 'expand', 'hook', 'thread'] },
        includeEmojis: { type: 'boolean' },
        includeHashtags: { type: 'boolean' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'postline_repurpose_post',
    description: 'Adapt one master post into native platform-specific variants with suggested posting times.',
    inputSchema: {
      type: 'object',
      properties: {
        sourceText: { type: 'string' },
        tone: { type: 'string', enum: ['professional', 'casual', 'bold', 'educational', 'promotional', 'storytelling'] },
        language: { type: 'string' },
        platforms: { type: 'array', items: { type: 'string' } },
      },
      required: ['sourceText', 'platforms'],
    },
  },
  {
    name: 'postline_generate_ideas',
    description: 'Generate 3 to 7 editorial content ideas for a niche, target audience, and goal.',
    inputSchema: {
      type: 'object',
      properties: {
        niche: { type: 'string' },
        audience: { type: 'string' },
        goal: { type: 'string' },
        language: { type: 'string' },
        count: { type: 'number', minimum: 3, maximum: 7 },
      },
      required: ['niche'],
    },
  },
  {
    name: 'postline_generate_hashtags',
    description: 'Generate focused niche, community, and broad hashtags for a topic and platform.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: { type: 'string' },
        platform: { type: 'string' },
        language: { type: 'string' },
      },
      required: ['topic'],
    },
  },
  {
    name: 'postline_create_draft',
    description: 'Save a draft or scheduled post to the user Postline MCP Draft Inbox so they can review and import it into their Calendar.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        content: { type: 'string' },
        platforms: { type: 'array', items: { type: 'string' } },
        scheduledAt: { type: 'string', description: 'Optional ISO-8601 date-time string.' },
        status: { type: 'string', enum: ['draft', 'scheduled'] },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'postline_list_drafts',
    description: 'List all posts currently saved in this user Postline MCP Draft Inbox.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'postline_delete_draft',
    description: 'Delete a specific draft by ID from this user Postline MCP Draft Inbox.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
  },
  {
    name: 'postline_publish_direct',
    description: 'Attempt direct publishing to configured social platform APIs. Reports unconfigured honestly if server tokens are missing.',
    inputSchema: {
      type: 'object',
      properties: {
        content: { type: 'string' },
        platforms: { type: 'array', items: { type: 'string' } },
        linkUrl: { type: 'string' },
      },
      required: ['content', 'platforms'],
    },
  },
];

async function executeMcpTool(uid: string, name: string, rawArgs: unknown): Promise<unknown> {
  const args = rawArgs && typeof rawArgs === 'object' ? (rawArgs as Record<string, unknown>) : {};

  if (name === 'postline_list_platforms') {
    return { platforms: getPlatformStatuses() };
  }

  if (name === 'postline_generate_caption') {
    const parsed = generateSchema.safeParse(args);
    if (!parsed.success) throw new Error('Invalid arguments for postline_generate_caption.');
    const { prompt, tone, language, platforms, mode, includeEmojis, includeHashtags } = parsed.data;
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are a senior social media strategist. Write strictly in ${language}. Tone: ${tone}. Target platforms: ${platforms.join(', ')}. Mode: ${mode}. ${includeEmojis ? 'Use restrained, tasteful emojis.' : 'No emojis.'} ${includeHashtags ? 'End with 3-5 focused hashtags.' : 'No hashtags.'} Return only the final post copy.`,
      input: prompt,
      generation_config: { thinking_level: 'low' },
      store: false,
    });
    return { text: interaction.output_text?.trim() ?? '' };
  }

  if (name === 'postline_repurpose_post') {
    const parsed = repurposeSchema.safeParse(args);
    if (!parsed.success) throw new Error('Invalid arguments for postline_repurpose_post.');
    const { sourceText, tone, language, platforms } = parsed.data;
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `Adapt one master post into native versions for ${platforms.join(', ')} strictly in ${language} with a ${tone} tone. Return valid JSON matching the schema.`,
      input: sourceText,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            variants: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  platform: { type: 'string' },
                  content: { type: 'string' },
                  firstComment: { type: 'string' },
                  suggestedTime: { type: 'string' },
                },
                required: ['platform', 'content', 'firstComment', 'suggestedTime'],
              },
            },
          },
          required: ['variants'],
        },
      },
    });
    return JSON.parse(interaction.output_text?.trim() || '{"variants":[]}');
  }

  if (name === 'postline_generate_ideas') {
    const parsed = ideasSchema.safeParse(args);
    if (!parsed.success) throw new Error('Invalid arguments for postline_generate_ideas.');
    const { niche, audience, goal, language, count } = parsed.data;
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `Generate exactly ${count} concrete post ideas in ${language}. Return valid JSON matching the schema.`,
      input: `Niche: ${niche}\nAudience: ${audience || 'General'}\nGoal: ${goal || 'Engagement'}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            ideas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  hook: { type: 'string' },
                  content: { type: 'string' },
                  postType: { type: 'string' },
                  bestDay: { type: 'string' },
                  bestTime: { type: 'string' },
                  platforms: { type: 'array', items: { type: 'string' } },
                },
                required: ['title', 'hook', 'content', 'postType', 'bestDay', 'bestTime', 'platforms'],
              },
            },
          },
          required: ['ideas'],
        },
      },
    });
    return JSON.parse(interaction.output_text?.trim() || '{"ideas":[]}');
  }

  if (name === 'postline_generate_hashtags') {
    const parsed = hashtagsSchema.safeParse(args);
    if (!parsed.success) throw new Error('Invalid arguments for postline_generate_hashtags.');
    const { topic, platform, language } = parsed.data;
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `Return focused hashtags for ${platform} in ${language} grouped into niche, community, and broad.`,
      input: topic,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            niche: { type: 'array', items: { type: 'string' } },
            community: { type: 'array', items: { type: 'string' } },
            broad: { type: 'array', items: { type: 'string' } },
          },
          required: ['niche', 'community', 'broad'],
        },
      },
    });
    return JSON.parse(interaction.output_text?.trim() || '{"niche":[],"community":[],"broad":[]}');
  }

  if (name === 'postline_create_draft') {
    const parsed = mcpDraftCreateSchema.safeParse(args);
    if (!parsed.success) throw new Error('Invalid draft fields. Provide title, content, and valid platform IDs.');
    const store = loadMcpDrafts();
    const existing = store[uid] || [];
    if (existing.length >= 50) {
      throw new Error('MCP draft limit (50) reached. Import or delete older drafts in Postline Settings first.');
    }
    const record: McpDraftRecord = {
      id: `mcp_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
      uid,
      title: parsed.data.title.trim(),
      content: parsed.data.content.trim(),
      platforms: Array.from(new Set(parsed.data.platforms)),
      scheduledAt: parsed.data.scheduledAt.trim(),
      status: parsed.data.scheduledAt.trim() ? parsed.data.status : 'draft',
      createdAt: new Date().toISOString(),
    };
    store[uid] = [record, ...existing];
    saveMcpDrafts(store);
    return {
      created: true,
      draft: {
        id: record.id,
        title: record.title,
        content: record.content,
        platforms: record.platforms,
        scheduledAt: record.scheduledAt,
        status: record.status,
        createdAt: record.createdAt,
      },
      message: 'Saved to Postline MCP Draft Inbox. Open Settings → Claude / MCP to import into your Calendar.',
    };
  }

  if (name === 'postline_list_drafts') {
    const store = loadMcpDrafts();
    const drafts = (store[uid] || []).map(({ uid: _uid, ...rest }) => rest);
    return { count: drafts.length, drafts };
  }

  if (name === 'postline_delete_draft') {
    const id = typeof args.id === 'string' ? args.id.trim() : '';
    if (!id) throw new Error('Draft id is required.');
    const store = loadMcpDrafts();
    const list = store[uid] || [];
    const next = list.filter((d) => d.id !== id);
    if (next.length === list.length) {
      throw new Error('Draft not found.');
    }
    store[uid] = next;
    saveMcpDrafts(store);
    return { deleted: true, id };
  }

  if (name === 'postline_publish_direct') {
    const parsed = directPublishSchema.safeParse(args);
    if (!parsed.success) throw new Error('Invalid publish arguments.');
    const results = await Promise.all(
      parsed.data.platforms.map((pl) => publishToPlatformDirect(pl, parsed.data.content, parsed.data.mediaUrls, parsed.data.linkUrl)),
    );
    return { results };
  }

  throw new Error(`Unknown MCP tool: ${name}`);
}

async function handleJsonRpcMessage(uid: string, msg: unknown): Promise<{ status: number; body?: unknown }> {
  if (!msg || typeof msg !== 'object') {
    return { status: 400, body: { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid JSON-RPC request.' } } };
  }
  const rpc = msg as { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
  const id = rpc.id ?? null;

  if (rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
    return { status: 400, body: { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' } } };
  }

  if (rpc.method === 'notifications/initialized' || rpc.method.startsWith('notifications/')) {
    return { status: 202 };
  }

  if (rpc.method === 'initialize') {
    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          capabilities: { tools: {} },
          serverInfo: { name: 'postline-mcp', version: '1.0.0' },
        },
      },
    };
  }

  if (rpc.method === 'ping') {
    return { status: 200, body: { jsonrpc: '2.0', id, result: {} } };
  }

  if (rpc.method === 'tools/list') {
    return { status: 200, body: { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } } };
  }

  if (rpc.method === 'tools/call') {
    const toolName = typeof rpc.params?.name === 'string' ? rpc.params.name : '';
    if (!toolName) {
      return { status: 200, body: { jsonrpc: '2.0', id, error: { code: -32602, message: 'Missing tool name.' } } };
    }
    try {
      const result = await executeMcpTool(uid, toolName, rpc.params?.arguments);
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], isError: false },
        },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Tool execution failed.';
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: message }], isError: true },
        },
      };
    }
  }

  return {
    status: 200,
    body: { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${rpc.method}` } },
  };
}

app.post(['/mcp', '/api/mcp'], requireMcpAuth, mcpLimiter, async (req: AuthedRequest, res: Response) => {
  const uid = req.uid as string;
  if (Array.isArray(req.body)) {
    const responses: unknown[] = [];
    for (const item of req.body.slice(0, 10)) {
      const out = await handleJsonRpcMessage(uid, item);
      if (out.body !== undefined) responses.push(out.body);
    }
    if (responses.length === 0) return res.status(202).end();
    return res.json(responses);
  }
  const out = await handleJsonRpcMessage(uid, req.body);
  if (out.body === undefined) return res.status(out.status).end();
  return res.status(out.status).json(out.body);
});

app.get(['/mcp', '/api/mcp'], (_req: Request, res: Response) => {
  res.setHeader('Allow', 'POST, DELETE');
  return res.status(405).json({ error: 'Use POST with JSON-RPC 2.0 to invoke Postline MCP.' });
});

app.delete(['/mcp', '/api/mcp'], requireMcpAuth, (_req: AuthedRequest, res: Response) => {
  return res.status(204).end();
});

// MCP token management (Firebase-authenticated dashboard only)
app.get('/api/mcp/tokens', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.uid as string;
  const tokens = Array.from(mcpTokenMetaByJti.values())
    .filter((m) => m.uid === uid && !revokedMcpJtis.has(m.jti))
    .map(({ uid: _uid, ...rest }) => rest)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return res.json({ tokens });
});

app.post('/api/mcp/tokens', requireAuth, syncLimiter, (req: AuthedRequest, res: Response) => {
  const uid = req.uid as string;
  const label = typeof req.body?.label === 'string' ? req.body.label : 'Claude Desktop';
  const activeCount = Array.from(mcpTokenMetaByJti.values()).filter(
    (m) => m.uid === uid && !revokedMcpJtis.has(m.jti),
  ).length;
  if (activeCount >= 10) {
    return res.status(400).json({ error: 'Maximum 10 active MCP tokens allowed. Revoke an old token first.' });
  }
  const { token, meta } = mintMcpToken(uid, label);
  const { uid: _uid, ...publicMeta } = meta;
  return res.status(201).json({ token, meta: publicMeta });
});

app.delete('/api/mcp/tokens/:jti', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.uid as string;
  const jti = String(req.params.jti || '').trim();
  const meta = mcpTokenMetaByJti.get(jti);
  if (!meta || meta.uid !== uid) {
    return res.status(404).json({ error: 'Token not found.' });
  }
  revokedMcpJtis.add(jti);
  mcpTokenMetaByJti.delete(jti);
  return res.json({ ok: true, jti });
});

// MCP Draft Inbox sync for the signed-in dashboard
app.get('/api/mcp/drafts', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.uid as string;
  const store = loadMcpDrafts();
  const drafts = (store[uid] || []).map(({ uid: _uid, ...rest }) => rest);
  return res.json({ drafts });
});

app.delete('/api/mcp/drafts/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.uid as string;
  const id = String(req.params.id || '').trim();
  const store = loadMcpDrafts();
  const list = store[uid] || [];
  const next = list.filter((d) => d.id !== id);
  if (next.length === list.length) {
    return res.status(404).json({ error: 'Draft not found.' });
  }
  store[uid] = next;
  saveMcpDrafts(store);
  return res.json({ ok: true, id });
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist'));
  if (!isProduction) {
    // Prevent Vite dev middleware from exposing server source and config files over HTTP
    const blockedDevPaths = new Set([
      '/server.ts',
      '/api/index.ts',
      '/api/index.mjs',
      '/vercel.json',
      '/firestore.rules',
      '/firebase-blueprint.json',
      '/package.json',
      '/tsconfig.json',
      '/eslint.config.mjs',
      '/security_spec.md',
      '/bun.lock',
    ]);
    app.use((req, res, next) => {
      const normalized = path.posix.normalize(req.path);
      if (blockedDevPaths.has(normalized) || normalized.startsWith('/.env') || normalized.startsWith('/data/')) {
        return res.status(404).end();
      }
      return next();
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Postline server listening on http://localhost:${PORT}`);
  });
}

if (!IS_VERCEL && process.env.DISABLE_SERVER_LISTEN !== 'true') {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export { app };
export default app;
