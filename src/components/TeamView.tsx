import { useState } from 'react';
import { UserPlus, Trash2, Copy, Check } from 'lucide-react';
import type { TeamMember, TeamRole, UserProfile } from '../types';

interface TeamViewProps {
  profile: UserProfile;
  members: TeamMember[];
  onInviteMember: (m: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateMember: (id: string, patch: Partial<Pick<TeamMember, 'role' | 'inviteStatus'>>) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
}

const ROLE_LABELS: Record<TeamRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  editor: 'Editor',
  approver: 'Approver',
  viewer: 'Viewer',
};

export function TeamView({ profile, members, onInviteMember, onUpdateMember, onDeleteMember }: TeamViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<TeamRole>('editor');
  const [copiedId, setCopiedId] = useState('');

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    await onInviteMember({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      inviteStatus: 'invited',
    });
    setName('');
    setEmail('');
  };

  const copyInviteLink = (member: TeamMember) => {
    const url = `${window.location.origin}?invite=${encodeURIComponent(member.email)}&role=${member.role}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedId(member.id);
    setTimeout(() => setCopiedId(''), 1800);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Team & roles
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Invite editors, clients, and approvers to collaborate on {profile.workspaceName}.
        </p>
      </div>

      <form
        onSubmit={handleInvite}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Full name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Email address</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@agency.com"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as TeamRole)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
          >
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="approver">Approver</option>
            <option value="viewer">Viewer</option>
          </select>
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Add member
        </button>
      </form>

      {/* Members Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Member</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            <tr>
              <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{profile.displayName}</td>
              <td className="px-4 py-3 text-slate-500">{profile.email}</td>
              <td className="px-4 py-3 font-medium text-blue-700 dark:text-blue-400">Owner</td>
              <td className="px-4 py-3 text-emerald-700 dark:text-emerald-400">Active</td>
              <td className="px-4 py-3 text-right text-slate-400">—</td>
            </tr>
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{m.name}</td>
                <td className="px-4 py-3 text-slate-500">{m.email}</td>
                <td className="px-4 py-3">
                  <select
                    value={m.role}
                    onChange={(e) => onUpdateMember(m.id, { role: e.target.value as TeamRole })}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  >
                    {(['admin', 'editor', 'approver', 'viewer'] as TeamRole[]).map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMember(m.id, { inviteStatus: m.inviteStatus === 'active' ? 'invited' : 'active' })
                    }
                    className={`text-xs hover:underline ${
                      m.inviteStatus === 'active' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {m.inviteStatus === 'active' ? 'Active' : 'Invited'}
                  </button>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => copyInviteLink(m)}
                    title="Copy invite link"
                    className="p-1.5 text-slate-500 hover:text-blue-600"
                  >
                    {copiedId === m.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMember(m.id)}
                    title="Remove member"
                    className="p-1.5 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Role Permissions Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Permission levels</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-4 py-2.5 font-medium">Role</th>
              <th className="px-4 py-2.5 font-medium">Create & edit drafts</th>
              <th className="px-4 py-2.5 font-medium">Approve & schedule</th>
              <th className="px-4 py-2.5 font-medium">Manage channels & billing</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-400">
            <tr><td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">Owner / Admin</td><td className="px-4 py-2.5">Full access</td><td className="px-4 py-2.5">Full access</td><td className="px-4 py-2.5">Full access</td></tr>
            <tr><td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">Editor</td><td className="px-4 py-2.5">Yes</td><td className="px-4 py-2.5">Submit for review</td><td className="px-4 py-2.5">No</td></tr>
            <tr><td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">Approver</td><td className="px-4 py-2.5">Notes only</td><td className="px-4 py-2.5">Yes</td><td className="px-4 py-2.5">No</td></tr>
            <tr><td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white">Viewer</td><td className="px-4 py-2.5">Read only</td><td className="px-4 py-2.5">No</td><td className="px-4 py-2.5">No</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
