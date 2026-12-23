import { useState } from 'react';
import { Wand2, ArrowUpRight, Copy, Check, BookmarkPlus } from 'lucide-react';
import type { AiIdea, AiRepurposeVariant, PlatformId } from '../types';
import { PLATFORM_LIST, PLATFORMS } from '../lib/platforms';
import { generateContentIdeas, generateHashtags, repurposeContent } from '../services/aiService';
import { PlatformMark } from './PlatformIcon';

interface AiStudioViewProps {
  onSendToComposer: (text: string, title?: string) => void;
  onSaveTemplate: (name: string, category: 'caption' | 'hashtags', content: string, platforms: PlatformId[]) => Promise<void>;
}

const LANGUAGES = ['English', 'Gujarati', 'Hindi', 'Spanish', 'French', 'German', 'Arabic'];

export function AiStudioView({ onSendToComposer, onSaveTemplate }: AiStudioViewProps) {
  const [tab, setTab] = useState<'ideas' | 'repurpose' | 'hashtags'>('ideas');
  const [language, setLanguage] = useState('English');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Ideas
  const [niche, setNiche] = useState('');
  const [audience, setAudience] = useState('');
  const [goal, setGoal] = useState('Growth & Engagement');
  const [ideas, setIdeas] = useState<AiIdea[]>([]);

  // Repurpose
  const [sourceText, setSourceText] = useState('');
  const [repTone, setRepTone] = useState<'professional' | 'casual' | 'bold' | 'educational' | 'promotional' | 'storytelling'>('professional');
  const [repPlatforms, setRepPlatforms] = useState<PlatformId[]>(['instagram', 'x', 'linkedin', 'threads']);
  const [variants, setVariants] = useState<AiRepurposeVariant[]>([]);
  const [copiedKey, setCopiedKey] = useState('');

  // Hashtags
  const [hashTopic, setHashTopic] = useState('');
  const [hashPlatform, setHashPlatform] = useState<PlatformId>('instagram');
  const [hashResult, setHashResult] = useState<{ niche: string[]; community: string[]; broad: string[] } | null>(null);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  const runIdeas = async () => {
    if (!niche.trim()) {
      setError('Enter your brand niche or topic.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const list = await generateContentIdeas({ niche: niche.trim(), audience: audience.trim(), goal, language, count: 5 });
      setIdeas(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate ideas.');
    } finally {
      setBusy(false);
    }
  };

  const runRepurpose = async () => {
    if (sourceText.trim().length < 10) {
      setError('Paste at least a sentence or paragraph to repurpose.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const out = await repurposeContent({
        sourceText: sourceText.trim(),
        tone: repTone,
        language,
        platforms: repPlatforms,
      });
      setVariants(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to repurpose content.');
    } finally {
      setBusy(false);
    }
  };

  const runHashtags = async () => {
    if (hashTopic.trim().length < 3) {
      setError('Enter a post topic for hashtag research.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const out = await generateHashtags({ topic: hashTopic.trim(), platform: hashPlatform, language });
      setHashResult(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate hashtags.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {[
            { id: 'ideas', label: 'Weekly Ideas' },
            { id: 'repurpose', label: 'Repurpose Content' },
            { id: 'hashtags', label: 'Hashtag Research' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id as typeof tab);
                setError('');
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
        >
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>Output language: {l}</option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {tab === 'ideas' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Brand niche or topic</label>
              <input
                type="text"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="e.g. Boutique coffee roastery in Ahmedabad"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Audience</label>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="Young professionals"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={runIdeas}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" />
              {busy ? 'Generating...' : 'Generate 5 ideas'}
            </button>
          </div>

          {ideas.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ideas.map((idea, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                      {idea.bestDay} · {idea.bestTime} · <span className="capitalize">{idea.postType}</span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-2">
                      {idea.title}
                    </h3>
                    <p className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-2">
                      Hook: {idea.hook}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
                      {idea.content}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs text-slate-500 truncate">{idea.platforms.join(' · ')}</span>
                    <button
                      type="button"
                      onClick={() => onSendToComposer(idea.content, idea.title)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Open in Composer
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'repurpose' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {PLATFORM_LIST.map((p) => {
                  const active = repPlatforms.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setRepPlatforms((prev) =>
                          prev.includes(p.id) ? (prev.length > 1 ? prev.filter((x) => x !== p.id) : prev) : [...prev, p.id],
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      <PlatformMark platform={p.id} size="sm" />
                      {p.shortName}
                    </button>
                  );
                })}
              </div>
              <select
                value={repTone}
                onChange={(e) => setRepTone(e.target.value as typeof repTone)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs capitalize"
              >
                {['professional', 'casual', 'bold', 'educational', 'promotional', 'storytelling'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <textarea
              rows={5}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste a blog excerpt, newsletter, video script, or product announcement..."
              className="w-full px-3.5 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            <button
              type="button"
              onClick={runRepurpose}
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-60"
            >
              <Wand2 className="w-3.5 h-3.5" />
              {busy ? 'Repurposing...' : `Adapt for ${repPlatforms.length} platforms`}
            </button>
          </div>

          {variants.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {variants.map((v, idx) => (
                <div
                  key={`${v.platform}_${idx}`}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {PLATFORMS[v.platform] && <PlatformMark platform={v.platform} size="sm" />}
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {PLATFORMS[v.platform]?.name || v.platform}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-slate-500">{v.suggestedTime}</span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {v.content}
                  </p>
                  {v.firstComment && (
                    <p className="text-xs text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-2">
                      First comment: {v.firstComment}
                    </p>
                  )}
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(`${v.platform}_${idx}`, v.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                    >
                      {copiedKey === `${v.platform}_${idx}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendToComposer(v.content, `${PLATFORMS[v.platform]?.name || v.platform} Draft`)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
                    >
                      Use in Composer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'hashtags' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Topic or caption</label>
              <input
                type="text"
                value={hashTopic}
                onChange={(e) => setHashTopic(e.target.value)}
                placeholder="e.g. Minimalist home office desk setup"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <select
              value={hashPlatform}
              onChange={(e) => setHashPlatform(e.target.value as PlatformId)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              {PLATFORM_LIST.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={runHashtags}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              {busy ? 'Researching...' : 'Suggest hashtags'}
            </button>
          </div>

          {hashResult && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              {(['niche', 'community', 'broad'] as const).map((group) => {
                const tags = hashResult[group].map((t) => (t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`));
                const joined = tags.join(' ');
                return (
                  <div key={group} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold capitalize text-slate-800 dark:text-slate-200">{group}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(group, joined)}
                        className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {copiedKey === group ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        Copy group
                      </button>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 font-mono leading-relaxed">
                      {joined}
                    </p>
                  </div>
                );
              })}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    const all = [...hashResult.niche, ...hashResult.community, ...hashResult.broad]
                      .map((t) => (t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`))
                      .join(' ');
                    await onSaveTemplate(`${hashTopic.slice(0, 30)} tags`, 'hashtags', all, [hashPlatform]);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save as hashtag template
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
