import { useState, useEffect } from 'react';
import { Plus, Trash2, ExternalLink, Send, CheckCircle2 } from 'lucide-react';
import type { Campaign, ConnectionMode, PlatformApiStatus, PlatformId, SocialChannel, UserProfile } from '../types';
import { PLATFORM_LIST, PLATFORMS, formatCompactNumber } from '../lib/platforms';
import { PlatformMark } from './PlatformIcon';
import { dispatchPublishWebhook, fetchPlatformStatuses, type McpDraft } from '../services/aiService';
import { McpIntegrationPanel } from './McpIntegrationPanel';

export function ChannelsView({
  channels,
  campaigns,
  onAddChannel,
  onToggleChannel,
  onDeleteChannel,
  onAddCampaign,
  onDeleteCampaign,
}: {
  channels: SocialChannel[];
  campaigns: Campaign[];
  onAddChannel: (ch: Omit<SocialChannel, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleChannel: (id: string, isActive: boolean) => Promise<void>;
  onDeleteChannel: (id: string) => Promise<void>;
  onAddCampaign: (c: Omit<Campaign, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteCampaign: (id: string) => Promise<void>;
}) {
  const [platform, setPlatform] = useState<PlatformId>('instagram');
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [followers, setFollowers] = useState(0);
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('sandbox');
  const [defaultHashtags, setDefaultHashtags] = useState('');
  const [showApiGuide, setShowApiGuide] = useState(false);

  const [campName, setCampName] = useState('');
  const [campColor, setCampColor] = useState('#2563EB');
  const [campDesc, setCampDesc] = useState('');
  const [apiStatuses, setApiStatuses] = useState<PlatformApiStatus[]>([]);

  useEffect(() => {
    fetchPlatformStatuses()
      .then((res) => setApiStatuses(res.platforms))
      .catch(() => {});
  }, []);

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handle.trim()) return;
    await onAddChannel({
      platform,
      handle: handle.trim().startsWith('@') || platform === 'linkedin' ? handle.trim() : `@${handle.trim()}`,
      displayName: displayName.trim() || handle.trim(),
      avatarUrl: '',
      followersCount: followers,
      connectionMode,
      defaultHashtags: defaultHashtags.trim(),
      isActive: true,
    });
    setHandle('');
    setDisplayName('');
    setFollowers(0);
    setDefaultHashtags('');
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) return;
    await onAddCampaign({
      name: campName.trim(),
      colorHex: campColor,
      description: campDesc.trim(),
      targetDate: '',
    });
    setCampName('');
    setCampDesc('');
  };

  return (
    <div className="space-y-8">
      {/* Channels Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Connected social channels
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage brand accounts, defaults, and publishing mode. Live auto-posting uses server OAuth tokens or HTTPS webhooks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowApiGuide((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          {showApiGuide ? 'Hide API setup guide' : 'Live API setup guide'}
        </button>
      </div>

      {showApiGuide && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Enabling live auto-publishing
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            In sandbox mode, Postline stores, previews, schedules, and logs every post safely inside your cloud workspace without pushing to public feeds. To auto-publish live, register developer apps with each social network and add their server-side OAuth tokens in your hosting environment — or configure an HTTPS webhook (Make / Zapier / n8n / Upload-Post) inside Settings.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2">
            {PLATFORM_LIST.map((p) => {
              const st = apiStatuses.find((s) => s.id === p.id);
              return (
                <div key={p.id} className="text-xs px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{p.name}</span>
                    <span className={st?.configured ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-400'}>
                      {st?.configured ? 'Live Ready' : 'Needs Env'}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 block break-words">
                    {st ? st.requiredEnv.join(', ') : p.apiEnvHint}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add channel form */}
      <form
        onSubmit={handleCreateChannel}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Platform</label>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as PlatformId)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            {PLATFORM_LIST.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Handle</label>
          <input
            type="text"
            required
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@yourbrand"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Display name</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your Brand"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Followers</label>
          <input
            type="number"
            min={0}
            value={followers}
            onChange={(e) => setFollowers(Math.max(0, parseInt(e.target.value, 10) || 0))}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Mode</label>
          <select
            value={connectionMode}
            onChange={(e) => setConnectionMode(e.target.value as ConnectionMode)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="sandbox">Sandbox Preview</option>
            <option value="webhook">HTTPS Webhook</option>
            <option value="oauth_pending">OAuth Pending</option>
          </select>
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          Add channel
        </button>
      </form>

      {/* Channels List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {channels.map((ch) => (
          <div
            key={ch.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <PlatformMark platform={ch.platform} size="lg" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{ch.displayName}</div>
                  <div className="text-xs text-slate-500 truncate">
                    {ch.handle} · {PLATFORMS[ch.platform].name}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={ch.isActive}
                onChange={(e) => onToggleChannel(ch.id, e.target.checked)}
                className="rounded mt-1"
                title="Toggle active"
              />
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-500 font-mono tabular-nums">
                {formatCompactNumber(ch.followersCount)} followers · {ch.connectionMode === 'webhook' ? 'Webhook' : ch.connectionMode === 'oauth_pending' ? 'OAuth pending' : 'Sandbox'}
              </span>
              <button
                type="button"
                onClick={() => onDeleteChannel(ch.id)}
                className="p-1 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Campaigns Manager */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Campaigns
        </h3>
        <form
          onSubmit={handleCreateCampaign}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap gap-3 items-end"
        >
          <input
            type="text"
            required
            value={campName}
            onChange={(e) => setCampName(e.target.value)}
            placeholder="Campaign name (e.g. Diwali Offer)"
            className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <input
            type="text"
            value={campDesc}
            onChange={(e) => setCampDesc(e.target.value)}
            placeholder="Short description"
            className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <input
            type="color"
            value={campColor}
            onChange={(e) => setCampColor(e.target.value)}
            className="w-10 h-9 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium whitespace-nowrap"
          >
            Add campaign
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {campaigns.map((c) => (
            <div
              key={c.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: c.colorHex }} />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{c.name}</div>
                  {c.description && <div className="text-xs text-slate-500 truncate">{c.description}</div>}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteCampaign(c.id)}
                className="p-1 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// WORKSPACE SETTINGS & WEBHOOK TESTER
export function SettingsView({
  profile,
  onSaveProfile,
  onImportMcpDraft,
  onSignOut,
}: {
  profile: UserProfile;
  onSaveProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'workspaceName' | 'timezone' | 'webhookUrl'>>) => Promise<void>;
  onImportMcpDraft: (draft: McpDraft) => Promise<void>;
  onSignOut: () => void;
}) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [workspaceName, setWorkspaceName] = useState(profile.workspaceName);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [webhookUrl, setWebhookUrl] = useState(profile.webhookUrl || '');
  const [savedMsg, setSavedMsg] = useState('');
  const [webhookMsg, setWebhookMsg] = useState('');
  const [testing, setTesting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile({ displayName, workspaceName, timezone, webhookUrl });
    setSavedMsg('Workspace settings saved.');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const handleTestWebhook = async () => {
    if (!webhookUrl.trim()) {
      setWebhookMsg('Enter an HTTPS webhook URL first.');
      return;
    }
    setTesting(true);
    setWebhookMsg('');
    try {
      const res = await dispatchPublishWebhook({
        webhookUrl: webhookUrl.trim(),
        payload: {
          event: 'postline.ping',
          postId: 'test_ping',
          title: 'Postline Webhook Test',
          content: 'Sample test payload dispatched from your Postline workspace settings.',
          platforms: ['instagram', 'x'],
        },
      });
      setWebhookMsg(res.ok ? `Delivered (${res.status} ${res.statusText})` : `Endpoint returned ${res.status}`);
    } catch (err) {
      setWebhookMsg(err instanceof Error ? err.message : 'Webhook test failed.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Workspace settings
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure your workspace identity, default timezone, and outbound HTTPS publishing webhook.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Display name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Workspace name</label>
            <input
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Default timezone</label>
          <input
            type="text"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono"
          />
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Outbound publishing webhook URL (optional, HTTPS only)
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://hook.example.com/postline"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
            />
            <button
              type="button"
              disabled={testing}
              onClick={handleTestWebhook}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              {testing ? 'Testing...' : 'Test ping'}
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Connect Zapier, Make, n8n, or your own social API relay to automatically forward published posts.
          </p>
          {webhookMsg && <p className="text-xs text-blue-600 dark:text-blue-400">{webhookMsg}</p>}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Save settings
          </button>
          {savedMsg && <span className="text-xs text-emerald-600 dark:text-emerald-400">{savedMsg}</span>}
        </div>
      </form>

      <McpIntegrationPanel onImportDraft={onImportMcpDraft} />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-medium text-slate-900 dark:text-white">Signed in as</div>
          <div className="text-xs text-slate-500">{profile.email}</div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
