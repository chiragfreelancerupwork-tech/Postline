import { useState, useEffect, useCallback } from 'react';
import { Copy, Check, KeyRound, Trash2, RefreshCw, Plus, Plug, ArrowDownToLine } from 'lucide-react';
import {
  listMcpTokens,
  createMcpToken,
  revokeMcpToken,
  listMcpDrafts,
  deleteMcpDraft,
  type McpTokenMeta,
  type McpDraft,
} from '../services/aiService';
import { PlatformMark } from './PlatformIcon';

export function McpIntegrationPanel({
  onImportDraft,
}: {
  onImportDraft: (draft: McpDraft) => Promise<void>;
}) {
  const [tokens, setTokens] = useState<McpTokenMeta[]>([]);
  const [drafts, setDrafts] = useState<McpDraft[]>([]);
  const [label, setLabel] = useState('Claude Desktop');
  const [freshToken, setFreshToken] = useState('');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [importingId, setImportingId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const endpointUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/mcp` : '/mcp';

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [t, d] = await Promise.all([listMcpTokens(), listMcpDrafts()]);
      setTokens(t);
      setDrafts(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load MCP integration data.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      setError('Clipboard copy failed. Please copy the text manually.');
    }
  };

  const handleGenerate = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await createMcpToken(label.trim() || 'Claude Desktop');
      setFreshToken(res.token);
      setTokens((prev) => [res.meta, ...prev]);
      setMessage('New MCP token created. Copy it now — it will not be shown again.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create token.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (jti: string) => {
    setError('');
    try {
      await revokeMcpToken(jti);
      setTokens((prev) => prev.filter((t) => t.jti !== jti));
      setMessage('Token revoked immediately.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke token.');
    }
  };

  const handleImport = async (draft: McpDraft) => {
    setImportingId(draft.id);
    setError('');
    try {
      await onImportDraft(draft);
      await deleteMcpDraft(draft.id);
      setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
      setMessage(`Imported "${draft.title}" into your Posts & Calendar.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import draft.');
    } finally {
      setImportingId('');
    }
  };

  const handleDeleteDraft = async (id: string) => {
    setError('');
    try {
      await deleteMcpDraft(id);
      setDrafts((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete draft.');
    }
  };

  const claudeConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        postline: {
          command: 'npx',
          args: [
            '-y',
            'mcp-remote',
            endpointUrl,
            '--header',
            `Authorization: Bearer ${freshToken || 'YOUR_POSTLINE_MCP_TOKEN'}`,
          ],
        },
      },
    },
    null,
    2,
  );

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Plug className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Claude &amp; MCP integration
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Connect Claude Desktop or any MCP client to draft, repurpose, and queue Postline posts straight from chat.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Endpoint URL */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
          MCP Server Endpoint (Streamable HTTP · JSON-RPC 2.0)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            readOnly
            value={endpointUrl}
            className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-700 dark:text-slate-300"
          />
          <button
            type="button"
            onClick={() => copyText(endpointUrl, 'endpoint')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium whitespace-nowrap"
          >
            {copiedKey === 'endpoint' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedKey === 'endpoint' ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Generate token */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
        <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Access tokens (30-day expiry)</div>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={80}
            placeholder="e.g. Claude Desktop (Mac)"
            className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />
            {busy ? 'Creating...' : 'Generate MCP token'}
          </button>
        </div>

        {freshToken && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                Save this token now — it is shown only once.
              </span>
              <button
                type="button"
                onClick={() => copyText(freshToken, 'token')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-700 text-xs font-medium text-emerald-800 dark:text-emerald-200"
              >
                {copiedKey === 'token' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedKey === 'token' ? 'Copied' : 'Copy token'}
              </button>
            </div>
            <code className="block break-all text-[11px] font-mono text-emerald-900 dark:text-emerald-100 bg-white/70 dark:bg-slate-950/60 p-2 rounded">
              {freshToken}
            </code>
          </div>
        )}

        {tokens.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {tokens.map((t) => (
              <div key={t.jti} className="px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{t.label}</div>
                    <div className="text-[11px] text-slate-500">
                      Expires {new Date(t.expiresAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevoke(t.jti)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="w-3 h-3" />
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Claude Desktop config */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Claude Desktop config (<span className="font-mono">claude_desktop_config.json</span>)
          </span>
          <button
            type="button"
            onClick={() => copyText(claudeConfigSnippet, 'config')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium"
          >
            {copiedKey === 'config' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
            {copiedKey === 'config' ? 'Copied' : 'Copy JSON'}
          </button>
        </div>
        <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
          {claudeConfigSnippet}
        </pre>
        <p className="text-[11px] text-slate-500">
          Available tools: list platforms, generate captions (Gujarati/English), repurpose posts, generate ideas, generate hashtags, create/list/delete drafts, and direct publish.
        </p>
      </div>

      {/* Drafts Inbox from Claude */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Drafts created via Claude ({drafts.length})
          </span>
        </div>
        {drafts.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/50 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-4">
            No MCP drafts waiting. Ask Claude to create a Postline draft and click Refresh to import it into your Calendar.
          </p>
        ) : (
          <div className="space-y-2.5">
            {drafts.map((d) => (
              <div
                key={d.id}
                className="border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{d.title}</div>
                    <div className="flex items-center gap-1.5 mt-1">
                      {d.platforms.map((pl) => (
                        <PlatformMark key={pl} platform={pl} size="sm" />
                      ))}
                      {d.scheduledAt && (
                        <span className="text-[11px] font-mono text-slate-500 ml-1">{d.scheduledAt.slice(0, 16).replace('T', ' ')}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={importingId === d.id}
                      onClick={() => handleImport(d)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-60"
                    >
                      <ArrowDownToLine className="w-3.5 h-3.5" />
                      {importingId === d.id ? 'Importing...' : 'Import'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDraft(d.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Delete draft"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap line-clamp-3">
                  {d.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {message && <p className="text-xs text-emerald-600 dark:text-emerald-400">{message}</p>}
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
