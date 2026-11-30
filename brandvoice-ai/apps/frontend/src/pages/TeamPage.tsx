import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users, UserPlus, Shield, ShieldCheck, Mail, Copy, CheckCircle,
  RotateCcw, Trash2, Key, Building2, ArrowRight, Loader2,
  AlertCircle, Sparkles, Check, ChevronDown, Clock, Search, Eye
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api';
import { useBrand } from '@/context/BrandContext';

interface Member {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: 'Admin' | 'Editor' | 'Writer' | 'Viewer';
  rawRole: string;
  isOwner: boolean;
  status: 'Active';
  joinedAt: string;
}

interface Invitation {
  id: string;
  email: string;
  role: 'Admin' | 'Editor' | 'Writer' | 'Viewer';
  rawRole: string;
  status: 'Pending' | 'Expired';
  expiresAt: string;
  createdAt: string;
}

interface Workspace {
  id: string;
  name: string;
  slug: string;
  role: string;
  isOwner: boolean;
  isCurrent: boolean;
  memberCount: number;
  brandCount: number;
  joinedAt: string;
}

const ROLES = [
  { id: 'ADMIN', label: 'Admin', desc: 'Full workspace management, billing, and member access' },
  { id: 'EDITOR', label: 'Editor', desc: 'Review, edit, and approve all content and guidelines' },
  { id: 'WRITER', label: 'Writer', desc: 'Draft and edit content; submit for Admin/Editor review' },
  { id: 'VIEWER', label: 'Viewer', desc: 'Read-only access to brand voice guidelines and memory' },
];

export function TeamPage() {
  const { refreshBrands } = useBrand();

  // State
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [workspace, setWorkspace] = useState<{ id: string; name: string; slug: string; plan: string } | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string>('ADMIN');
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');

  // Invite Form State
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('EDITOR');
  const [inviting, setInviting] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);

  // Join Workspace State
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  // Demo Mode Detection
  const isDemoMode = new URLSearchParams(window.location.search).get('demo') === 'true' ||
    localStorage.getItem('brandvoice-demo-mode') === 'true';

  const isAdmin = currentUserRole === 'ADMIN' || currentUserRole === 'OWNER';

  // Load Team Roster & Accessible Workspaces
  const loadTeamData = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);

      const [teamRes, wsRes]: [any, any] = await Promise.all([
        apiGet('/team'),
        apiGet('/team/workspaces'),
      ]);

      if (teamRes) {
        setWorkspace(teamRes.organization);
        setCurrentUserRole(teamRes.currentUserRole || 'VIEWER');
        setMembers(teamRes.members || []);
        setInvitations(teamRes.invitations || []);
      }

      if (wsRes) {
        setWorkspaces(wsRes.workspaces || []);
      }
    } catch (err: any) {
      console.error('Failed to load team data:', err);
      setErrorMsg(err.message || 'Failed to load team members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeamData();
  }, []);

  // Handle Invite Teammate Submission
  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    setInviting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setGeneratedCode(null);
    setInviteNotice(null);

    try {
      const res: any = await apiPost('/team/invite', {
        email: inviteEmail.trim(),
        role: inviteRole,
      });

      if (res?.isRoleUpdate) {
        setSuccessMsg(res.message || `Updated member role to ${inviteRole}`);
        setInviteEmail('');
      } else {
        setGeneratedCode(res.invitationCode);
        setInviteNotice(res.message || 'Invitation code generated successfully');
        setSuccessMsg(`Invitation ready for ${res.email}`);
      }

      // Refresh roster
      loadTeamData();
    } catch (err: any) {
      console.error('Invite failed:', err);
      setErrorMsg(err.message || 'Failed to invite teammate');
    } finally {
      setInviting(false);
    }
  };

  const handleCopyCode = () => {
    if (!generatedCode) return;
    navigator.clipboard.writeText(generatedCode);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2500);
  };

  // Handle Role Change on Member
  const handleRoleChange = async (memberId: string, newRole: string) => {
    try {
      setErrorMsg(null);
      await apiPut(`/team/members/${memberId}/role`, { role: newRole });
      setSuccessMsg(`Role updated to ${newRole}`);
      setTimeout(() => setSuccessMsg(null), 3000);
      loadTeamData();
    } catch (err: any) {
      console.error('Failed to update role:', err);
      setErrorMsg(err.message || 'Failed to update member role');
    }
  };

  // Handle Remove Member
  const handleRemoveMember = async (memberId: string, memberName: string) => {
    if (!confirm(`Are you sure you want to remove ${memberName} from this workspace?`)) return;
    try {
      setErrorMsg(null);
      await apiDelete(`/team/members/${memberId}`);
      setSuccessMsg(`Removed ${memberName} from workspace`);
      setTimeout(() => setSuccessMsg(null), 3000);
      loadTeamData();
    } catch (err: any) {
      console.error('Failed to remove member:', err);
      setErrorMsg(err.message || 'Failed to remove member');
    }
  };

  // Handle Revoke Invitation
  const handleRevokeInvitation = async (invitationId: string) => {
    try {
      setErrorMsg(null);
      await apiDelete(`/team/invitations/${invitationId}`);
      setSuccessMsg('Invitation revoked successfully');
      setTimeout(() => setSuccessMsg(null), 3000);
      loadTeamData();
    } catch (err: any) {
      console.error('Failed to revoke invitation:', err);
      setErrorMsg(err.message || 'Failed to revoke invitation');
    }
  };

  // Handle Switch Workspace
  const handleSwitchWorkspace = async (targetOrgId: string) => {
    try {
      setSwitchingId(targetOrgId);
      setErrorMsg(null);
      const res: any = await apiPost('/team/switch-workspace', { organizationId: targetOrgId });

      if (res?.token) {
        localStorage.setItem('brandvoice-token', res.token);
        if (res.role) {
          localStorage.setItem('brandvoice-role', res.role);
          window.dispatchEvent(new CustomEvent('role-change', { detail: { role: res.role } }));
        }
      }

      setSuccessMsg(res?.message || 'Switched workspace successfully');
      refreshBrands();
      loadTeamData();
    } catch (err: any) {
      console.error('Failed to switch workspace:', err);
      setErrorMsg(err.message || 'Failed to switch workspace');
    } finally {
      setSwitchingId(null);
    }
  };

  // Handle Join Workspace using Code
  const handleJoinWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;

    try {
      setJoining(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const res: any = await apiPost('/team/join', { code: joinCode.trim() });

      if (res?.token) {
        localStorage.setItem('brandvoice-token', res.token);
        if (res.role) {
          localStorage.setItem('brandvoice-role', res.role);
          window.dispatchEvent(new CustomEvent('role-change', { detail: { role: res.role } }));
        }
      }

      setSuccessMsg(res?.message || 'Joined workspace successfully!');
      setJoinCode('');
      refreshBrands();
      loadTeamData();
    } catch (err: any) {
      console.error('Join failed:', err);
      setErrorMsg(err.message || 'Failed to join workspace. Verify code and your email.');
    } finally {
      setJoining(false);
    }
  };

  // Filtered Roster
  const filteredMembers = members.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || m.role.toUpperCase() === roleFilter;
    return matchesSearch && matchesRole;
  });

  const filteredInvitations = invitations.filter((inv) => {
    const matchesSearch = inv.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || roleFilter === 'PENDING' || inv.role.toUpperCase() === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-foreground">Team & Workspaces</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-500/10 text-brand-500 border border-brand-500/20">
                {workspace?.name || 'Workspace'}
              </span>
            </div>
            <p className="text-muted-foreground text-sm mt-0.5">
              Manage your workspace members, assign editorial roles, invite teammates, and switch workspaces.
            </p>
          </div>

          {/* Current User Role Badge */}
          <div className="flex items-center gap-2 bg-card border border-border px-3.5 py-2 rounded-xl shadow-xs self-start sm:self-auto">
            <ShieldCheck className="w-4 h-4 text-brand-500" />
            <div className="flex flex-col">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                Your Access Level
              </span>
              <span className="text-xs font-bold text-foreground">
                {currentUserRole} Permissions
              </span>
            </div>
          </div>
        </div>

        {/* Global Feedback Banners */}
        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-danger-500/10 border border-danger-500/20 text-danger-500 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg(null)} className="text-xs opacity-70 hover:opacity-100">✕</button>
          </div>
        )}

        {successMsg && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="text-xs opacity-70 hover:opacity-100">✕</button>
          </div>
        )}

        {isDemoMode && (
          <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2">
            <span>🛡️</span>
            <span>Demo Mode Active: Member roster is visible. Invitation generation and workspace switching are hidden.</span>
          </div>
        )}
      </motion.div>

      {/* ── Main Layout Grid ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Left 2 Columns: Section 1 (Members Roster) ────────────────────── */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-brand-500" />
                <h3 className="font-bold text-foreground text-sm">Workspace Members & Invitations</h3>
                <span className="text-xs text-muted-foreground">
                  ({members.length} Active • {invitations.length} Pending)
                </span>
              </div>

              {/* Refresh Button */}
              <button
                type="button"
                onClick={loadTeamData}
                disabled={loading}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg border border-border text-muted-foreground hover:text-foreground transition-colors self-start sm:self-auto"
              >
                <RotateCcw className={cn('w-3 h-3', loading && 'animate-spin')} />
                <span>Refresh</span>
              </button>
            </div>

            {/* Search & Role Filters Bar */}
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <div className="relative flex-1 w-full">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search members by name or email..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>

              <div className="flex items-center gap-1 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
                {['ALL', 'ADMIN', 'EDITOR', 'WRITER', 'VIEWER', 'PENDING'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wider transition-colors',
                      roleFilter === r
                        ? 'bg-brand-500 text-white shadow-xs'
                        : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Roster Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-[10px] uppercase tracking-wider">
                    <th className="py-2.5 px-3 font-semibold">Member</th>
                    <th className="py-2.5 px-3 font-semibold">Role</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    {isAdmin && <th className="py-2.5 px-3 font-semibold text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {/* Loading State */}
                  {loading && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-muted-foreground">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-500" />
                        Loading workspace roster...
                      </td>
                    </tr>
                  )}

                  {/* Empty State */}
                  {!loading && filteredMembers.length === 0 && filteredInvitations.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-muted-foreground">
                        No team members or invitations matching your criteria.
                      </td>
                    </tr>
                  )}

                  {/* 1. Active Members */}
                  {filteredMembers.map((member) => (
                    <tr key={member.id} className="hover:bg-muted/20 transition-colors">
                      {/* Member Name & Email */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-brand-500/15 border border-brand-500/30 text-brand-500 font-bold flex items-center justify-center text-xs shrink-0">
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              <span>{member.name}</span>
                              {member.isOwner && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold uppercase">
                                  Owner
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-muted-foreground">{member.email}</span>
                          </div>
                        </div>
                      </td>

                      {/* Role Column */}
                      <td className="py-3 px-3">
                        {isAdmin && !member.isOwner ? (
                          <select
                            value={member.rawRole.toUpperCase()}
                            onChange={(e) => handleRoleChange(member.id, e.target.value)}
                            className="bg-background border border-border text-xs rounded-md px-2 py-1 text-foreground focus:outline-none focus:ring-1 focus:ring-brand-500 cursor-pointer"
                          >
                            <option value="ADMIN">Admin</option>
                            <option value="EDITOR">Editor</option>
                            <option value="WRITER">Writer</option>
                            <option value="VIEWER">Viewer</option>
                          </select>
                        ) : (
                          <span
                            className={cn(
                              'inline-block px-2 py-0.5 rounded text-[11px] font-semibold',
                              member.isOwner
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : member.role === 'Admin'
                                ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                : member.role === 'Editor'
                                ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                                : member.role === 'Writer'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : 'bg-muted text-muted-foreground'
                            )}
                          >
                            {member.role}
                          </span>
                        )}
                      </td>

                      {/* Status Column (Green Badge for Active) */}
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          Active
                        </span>
                      </td>

                      {/* Actions Column */}
                      {isAdmin && (
                        <td className="py-3 px-3 text-right">
                          {!member.isOwner && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(member.id, member.name)}
                              title="Remove member"
                              className="text-muted-foreground hover:text-danger-400 p-1 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}

                  {/* 2. Pending Invitations (Amber Badge) */}
                  {filteredInvitations.map((inv) => (
                    <tr key={inv.id} className="bg-amber-500/5 hover:bg-amber-500/10 transition-colors">
                      {/* Email */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center text-xs shrink-0">
                            <Mail className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <span className="font-semibold text-foreground text-xs">{inv.email}</span>
                            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              Expires {new Date(inv.expiresAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-3 px-3">
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-muted text-muted-foreground border border-border">
                          {inv.role}
                        </span>
                      </td>

                      {/* Status (Amber Badge for Pending) */}
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                          {inv.status}
                        </span>
                      </td>

                      {/* Actions */}
                      {isAdmin && (
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRevokeInvitation(inv.id)}
                            title="Revoke invitation"
                            className="text-xs text-muted-foreground hover:text-danger-400 transition-colors px-2 py-0.5 rounded border border-border hover:border-danger-500/30"
                          >
                            Revoke
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ── Right Column: Section 2 (Invite) & Section 3 (Switch/Join) ────── */}
        <div className="space-y-6">
          {/* ── Section 2: Invite a Teammate ─────────────────────────────────── */}
          {!isDemoMode ? (
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-border">
                <UserPlus className="w-4 h-4 text-brand-500" />
                <h3 className="font-bold text-foreground text-sm">Invite a Teammate</h3>
              </div>

              {isAdmin ? (
                <form onSubmit={handleInviteSubmit} className="space-y-3.5">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Generate a private, 7-day invitation code bound to your teammate's email.
                  </p>

                  {/* Email Input */}
                  <div>
                    <label htmlFor="invite-email" className="text-xs font-semibold text-foreground uppercase tracking-wider block mb-1">
                      Teammate Email Address <span className="text-brand-500">*</span>
                    </label>
                    <input
                      id="invite-email"
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="e.g. colleague@company.com"
                      className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                  </div>

                  {/* Role Dropdown (Defaults to Editor) */}
                  <div>
                    <label htmlFor="invite-role" className="text-xs font-semibold text-foreground uppercase tracking-wider block mb-1">
                      Assigned Workspace Role
                    </label>
                    <select
                      id="invite-role"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-brand-500 cursor-pointer"
                    >
                      {ROLES.map((r) => (
                        <option key={r.id} value={r.id} className="bg-card text-foreground">
                          {r.label} — {r.desc.split(',')[0]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={inviting || !inviteEmail.trim()}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-medium text-xs transition-colors shadow-brand cursor-pointer"
                  >
                    {inviting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Key className="w-3.5 h-3.5" />}
                    <span>{inviting ? 'Generating Code…' : 'Generate Invitation Code'}</span>
                  </button>

                  {/* Display Generated Invitation Code */}
                  {generatedCode && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3.5 rounded-xl bg-brand-500/10 border border-brand-500/30 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-brand-400 uppercase tracking-wider flex items-center gap-1">
                          <Key className="w-3 h-3 text-brand-400" /> Private Invitation Code
                        </span>
                        <span className="text-[10px] text-muted-foreground">Expires in 7 days</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          readOnly
                          value={generatedCode}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-mono font-bold text-foreground select-all focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-500 text-white text-xs font-semibold hover:bg-brand-600 transition-colors shrink-0 shadow-xs"
                        >
                          {codeCopied ? <CheckCircle className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{codeCopied ? 'Copied!' : 'Copy'}</span>
                        </button>
                      </div>

                      <p className="text-[10px] text-muted-foreground leading-normal">
                        Share this private code directly with your teammate. Only their email address can redeem it.
                      </p>
                    </motion.div>
                  )}
                </form>
              ) : (
                <div className="p-3.5 rounded-xl bg-muted/30 border border-border text-center space-y-2">
                  <Eye className="w-5 h-5 text-muted-foreground mx-auto" />
                  <p className="text-xs text-foreground font-semibold">Workspace Admins Only</p>
                  <p className="text-[11px] text-muted-foreground">
                    You are signed in as an {currentUserRole}. Only workspace Admins can invite new members or change team roles.
                  </p>
                </div>
              )}
            </div>
          ) : null}

          {/* ── Section 3: Switch or Join a Workspace ────────────────────────── */}
          {!isDemoMode && (
            <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-border">
                <Building2 className="w-4 h-4 text-brand-500" />
                <h3 className="font-bold text-foreground text-sm">Switch or Join a Workspace</h3>
              </div>

              {/* Accessible Workspaces List */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                  Your Accessible Workspaces
                </span>

                {workspaces.map((ws) => (
                  <div
                    key={ws.id}
                    className={cn(
                      'p-3 rounded-xl border flex items-center justify-between transition-all',
                      ws.isCurrent
                        ? 'border-brand-500/40 bg-brand-500/5 shadow-xs'
                        : 'border-border bg-background hover:border-brand-500/30'
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-muted text-foreground font-bold text-xs flex items-center justify-center shrink-0">
                        {ws.name.charAt(0)}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                          <span>{ws.name}</span>
                          {ws.isCurrent && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-brand-500 text-white font-bold">
                              Current
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          Role: {ws.role} • {ws.memberCount} member{ws.memberCount === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>

                    {!ws.isCurrent && (
                      <button
                        type="button"
                        disabled={switchingId === ws.id}
                        onClick={() => handleSwitchWorkspace(ws.id)}
                        className="px-2.5 py-1 rounded-lg border border-border text-xs font-semibold text-foreground hover:bg-brand-500 hover:text-white hover:border-brand-500 transition-colors flex items-center gap-1"
                      >
                        {switchingId === ws.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ArrowRight className="w-3 h-3" />
                        )}
                        <span>Switch</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Join Workspace via Code Form */}
              <form onSubmit={handleJoinWorkspace} className="pt-3 border-t border-border space-y-2">
                <label htmlFor="join-code" className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                  Join via Invitation Code
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="join-code"
                    type="text"
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="Paste code (INV-XXXX-XXXX-XXXX)"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                  <button
                    type="submit"
                    disabled={joining || !joinCode.trim()}
                    className="px-3.5 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-semibold text-xs transition-colors shrink-0 flex items-center gap-1"
                  >
                    {joining && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>Join</span>
                  </button>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Your signed-in email must match the email the invitation was issued to.
                </p>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
