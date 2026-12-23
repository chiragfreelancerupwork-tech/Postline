import { useState } from 'react';
import { Wand2, Plus, Send, Archive, Trash2, CheckCircle2 } from 'lucide-react';
import type { InboxItemType, InboxMessage, InboxStatus, PlatformId } from '../types';
import { PLATFORM_LIST, PLATFORMS } from '../lib/platforms';
import { generateInboxReply } from '../services/aiService';
import { PlatformMark } from './PlatformIcon';

interface InboxViewProps {
  messages: InboxMessage[];
  onCreateMessage: (msg: Omit<InboxMessage, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onReplyMessage: (id: string, replyText: string, status: InboxStatus) => Promise<void>;
  onDeleteMessage: (id: string) => Promise<void>;
}

const LANGUAGES = ['English', 'Gujarati', 'Hindi', 'Spanish', 'French'];
const TONES = ['friendly', 'helpful', 'professional', 'concise', 'playful'] as const;

export function InboxView({ messages, onCreateMessage, onReplyMessage, onDeleteMessage }: InboxViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | InboxStatus>('open');
  const [platformFilter, setPlatformFilter] = useState<'all' | PlatformId>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [aiTone, setAiTone] = useState<(typeof TONES)[number]>('friendly');
  const [aiLanguage, setAiLanguage] = useState('English');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Quick-add incoming comment/DM form
  const [showAdd, setShowAdd] = useState(false);
  const [newPlatform, setNewPlatform] = useState<PlatformId>('instagram');
  const [newType, setNewType] = useState<InboxItemType>('comment');
  const [newSender, setNewSender] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newText, setNewText] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');

  const filtered = messages.filter((m) => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    if (platformFilter !== 'all' && m.platform !== platformFilter) return false;
    return true;
  });

  const handleAiReply = async (msg: InboxMessage) => {
    setErrorMsg('');
    setBusyId(msg.id);
    try {
      const reply = await generateInboxReply({
        platform: msg.platform,
        senderName: msg.senderName,
        incomingMessage: msg.message,
        tone: aiTone,
        language: aiLanguage,
      });
      setReplyDrafts((prev) => ({ ...prev, [msg.id]: reply }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI reply failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddSample = async () => {
    await onCreateMessage({
      platform: 'instagram',
      itemType: 'comment',
      senderName: 'Riya Patel',
      senderHandle: '@riyapatel',
      message: 'Is this available in Ahmedabad too? Looks super clean!',
      replyText: '',
      status: 'open',
      postTitle: 'Q1 Product Launch Teaser',
    });
    await onCreateMessage({
      platform: 'linkedin',
      itemType: 'dm',
      senderName: 'Daniel Meyer',
      senderHandle: 'daniel-meyer',
      message: 'Loved the color system breakdown. Do you share your Figma deck for teams?',
      replyText: '',
      status: 'open',
      postTitle: 'Editorial Color System Breakdown',
    });
  };

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSender.trim() || !newText.trim()) return;
    await onCreateMessage({
      platform: newPlatform,
      itemType: newType,
      senderName: newSender.trim(),
      senderHandle: newHandle.trim(),
      message: newText.trim(),
      replyText: '',
      status: 'open',
      postTitle: newPostTitle.trim(),
    });
    setNewSender('');
    setNewHandle('');
    setNewText('');
    setNewPostTitle('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Unified social inbox
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track comments, DMs, and mentions across networks and draft replies with AI assistance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log message
          </button>
          {messages.length === 0 && (
            <button
              type="button"
              onClick={handleAddSample}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-white dark:hover:bg-slate-900 whitespace-nowrap"
            >
              Add sample messages
            </button>
          )}
        </div>
      </div>

      {/* Filters & AI Reply Tone Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['open', 'replied', 'archived', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | PlatformId)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="all">All platforms</option>
            {PLATFORM_LIST.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500">AI reply:</span>
          <select
            value={aiTone}
            onChange={(e) => setAiTone(e.target.value as (typeof TONES)[number])}
            className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 capitalize"
          >
            {TONES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select
            value={aiLanguage}
            onChange={(e) => setAiLanguage(e.target.value)}
            className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleSubmitNew}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value as PlatformId)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              {PLATFORM_LIST.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as InboxItemType)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <option value="comment">Comment</option>
              <option value="dm">Direct Message</option>
              <option value="mention">Mention</option>
            </select>
            <input
              type="text"
              required
              value={newSender}
              onChange={(e) => setNewSender(e.target.value)}
              placeholder="Sender name"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <input
              type="text"
              value={newHandle}
              onChange={(e) => setNewHandle(e.target.value)}
              placeholder="@handle"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
          </div>
          <input
            type="text"
            value={newPostTitle}
            onChange={(e) => setNewPostTitle(e.target.value)}
            placeholder="Related post title (optional)"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <textarea
            rows={2}
            required
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Incoming comment or DM message..."
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              Save to inbox
            </button>
          </div>
        </form>
      )}

      {errorMsg && <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>}

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
          No inbox items in this view. Log incoming comments/DMs or connect platform webhook feeds.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((msg) => {
            const draft = replyDrafts[msg.id] ?? msg.replyText ?? '';
            return (
              <div
                key={msg.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlatformMark platform={msg.platform} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {msg.senderName}{' '}
                        {msg.senderHandle && (
                          <span className="font-normal text-xs text-slate-500">{msg.senderHandle}</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {PLATFORMS[msg.platform].name} · {msg.itemType}
                        {msg.postTitle ? ` · ${msg.postTitle}` : ''} ·{' '}
                        <span className={msg.status === 'replied' ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                          {msg.status}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {msg.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => onReplyMessage(msg.id, draft, 'archived')}
                        title="Archive"
                        className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteMessage(msg.id)}
                      title="Delete"
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 rounded-lg p-3 border border-slate-100 dark:border-slate-800">
                  {msg.message}
                </p>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))}
                    placeholder="Write your reply..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyId === msg.id}
                    onClick={() => handleAiReply(msg)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    {busyId === msg.id ? 'Drafting...' : 'AI reply'}
                  </button>
                  <button
                    type="button"
                    disabled={!draft.trim()}
                    onClick={() => onReplyMessage(msg.id, draft.trim(), 'replied')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    {msg.status === 'replied' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                    {msg.status === 'replied' ? 'Update reply' : 'Save & mark replied'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
