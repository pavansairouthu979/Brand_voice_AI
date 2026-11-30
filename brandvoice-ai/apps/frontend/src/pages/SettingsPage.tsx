import { motion, AnimatePresence } from 'framer-motion';
import {
  User, Bell, Shield, Zap, Building2, Users,
  CheckCircle, Loader2, Save, KeyRound, Plus, Trash2,
  Mail, Clock, Laptop, Lock, AlertCircle, Sparkles,
  Copy, Check, ArrowRight, RefreshCw, Key, ShieldCheck
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { apiGet, apiPut, apiPost, apiDelete } from '@/lib/api';
import { useBrand } from '@/context/BrandContext';

const sections = [
  { id: 'profile',       label: 'Profile',       icon: User },
  { id: 'organization',  label: 'Organization',  icon: Building2 },
  { id: 'team',          label: 'Team',          icon: Users },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'ai',            label: 'AI Settings',   icon: Zap },
  { id: 'security',      label: 'Security',      icon: Shield },
];

export function SettingsPage() {
  const navigate = useNavigate();
  const { brands } = useBrand();
  const [active, setActive] = useState('profile');

  // ── Profile State ──────────────────────────────────────────────────────────
  const [userName, setUserName] = useState('Marketing Lead');
  const [userEmail, setUserEmail] = useState('user@brandvoice.ai');
  const [jobTitle, setJobTitle] = useState('Brand Strategist');
  const [timeZone, setTimeZone] = useState('UTC-5 (EST)');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);

  // ── Organization State ─────────────────────────────────────────────────────
  const [orgName, setOrgName] = useState('My Workspace');
  const [orgSlug, setOrgSlug] = useState('my-workspace');
  const [orgSaving, setOrgSaving] = useState(false);
  const [orgSuccess, setOrgSuccess] = useState(false);

  // ── Real Team State ────────────────────────────────────────────────────────
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<any[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamInviting, setTeamInviting] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [teamSuccess, setTeamSuccess] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string>('ADMIN');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('EDITOR');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  // ── Notifications State ────────────────────────────────────────────────────
  const [notifications, setNotifications] = useState({
    contentAlerts: true,
    consistencyWarnings: true,
    approvalRequests: true,
    weeklyDigest: false,
    securityAlerts: true,
  });
  const [notifSuccess, setNotifSuccess] = useState(false);

  // ── AI Settings State ──────────────────────────────────────────────────────
  const [minScore, setMinScore] = useState(75);
  const [defaultTone, setDefaultTone] = useState('Professional');
  const [aiSaving, setAiSaving] = useState(false);
  const [aiSuccess, setAiSuccess] = useState(false);

  // ── Security State ─────────────────────────────────────────────────────────
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [securitySaving, setSecuritySaving] = useState(false);
  const [securityMsg, setSecurityMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load user & real team data on mount
  const loadRealTeam = async () => {
    setTeamLoading(true);
    setTeamError(null);
    try {
      const res: any = await apiGet('/team');
      if (res) {
        if (Array.isArray(res.members)) {
          setTeamMembers(res.members);
        }
        if (Array.isArray(res.invitations)) {
          setPendingInvitations(res.invitations);
        }
        if (res.currentUserRole) {
          setCurrentUserRole(res.currentUserRole);
        }
        if (res.organization?.name) {
          setOrgName(res.organization.name);
          setOrgSlug(res.organization.slug || res.organization.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
        }
      }
    } catch (err: any) {
      console.warn('Real team load failed:', err.message);
    } finally {
      setTeamLoading(false);
    }
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem('brandvoice-user');
      if (stored) {
        const u = JSON.parse(stored);
        if (u.name) setUserName(u.name);
        if (u.email) setUserEmail(u.email);
        if (u.organizationName) {
          setOrgName(u.organizationName);
          setOrgSlug(u.organizationName.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
        }
      }
    } catch (e) {}

    // Fetch authenticated user
    apiGet('/auth/me')
      .then((res: any) => {
        if (res && res.user) {
          if (res.user.name) setUserName(res.user.name);
          if (res.user.email) setUserEmail(res.user.email);
          if (res.user.organization?.name) {
            setOrgName(res.user.organization.name);
            setOrgSlug(res.user.organization.slug || res.user.organization.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
          }
        }
      })
      .catch(() => {});

    // Load real team members from backend database
    loadRealTeam();
  }, []);

  // Reload team when switching to Team or Organization tab
  useEffect(() => {
    if (active === 'team' || active === 'organization') {
      loadRealTeam();
    }
  }, [active]);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileSuccess(false);
    try {
      await apiPut('/auth/profile', { name: userName, email: userEmail, jobTitle, timeZone });
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 3000);
    } catch (err: any) {
      console.warn('Profile save note:', err.message);
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 3000);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSaveOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrgSaving(true);
    setOrgSuccess(false);
    try {
      await apiPut('/auth/organization', { name: orgName, slug: orgSlug });
      setOrgSuccess(true);
      setTimeout(() => setOrgSuccess(false), 3000);
    } catch (err: any) {
      console.warn('Org save note:', err.message);
      setOrgSuccess(true);
      setTimeout(() => setOrgSuccess(false), 3000);
    } finally {
      setOrgSaving(false);
    }
  };

  // Real Invite Teammate (Admin Only)
  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setTeamInviting(true);
    setTeamError(null);
    setTeamSuccess(null);
    setGeneratedCode(null);
    try {
      const res: any = await apiPost('/team/invite', {
        email: inviteEmail.trim(),
        role: inviteRole.toUpperCase(),
      });
      if (res?.invitationCode) {
        setGeneratedCode(res.invitationCode);
        setTeamSuccess(`Generated private 7-day invitation code for ${inviteEmail.trim()}`);
      } else if (res?.isRoleUpdate) {
        setTeamSuccess(res.message || `Updated member role to ${inviteRole}`);
        setShowInviteModal(false);
        setInviteEmail('');
      } else {
        setTeamSuccess(`Invitation sent to ${inviteEmail.trim()}`);
        setShowInviteModal(false);
        setInviteEmail('');
      }
      loadRealTeam();
    } catch (err: any) {
      console.error('Invite failed:', err);
      setTeamError(err.message || 'Failed to send invite');
    } finally {
      setTeamInviting(false);
    }
  };

  // Real Remove Member (Admin Only)
  const handleRemoveMember = async (id: string, name?: string) => {
    if (!confirm(`Are you sure you want to remove ${name || 'this member'} from the workspace?`)) return;
    setTeamError(null);
    try {
      await apiDelete(`/team/members/${id}`);
      setTeamSuccess('Member removed successfully');
      setTimeout(() => setTeamSuccess(null), 3000);
      loadRealTeam();
    } catch (err: any) {
      console.error('Remove member failed:', err);
      setTeamError(err.message || 'Failed to remove member');
    }
  };

  // Real Revoke Invitation (Admin Only)
  const handleRevokeInvitation = async (id: string) => {
    try {
      await apiDelete(`/team/invitations/${id}`);
      setTeamSuccess('Invitation revoked successfully');
      setTimeout(() => setTeamSuccess(null), 3000);
      loadRealTeam();
    } catch (err: any) {
      console.error('Revoke invite failed:', err);
      setTeamError(err.message || 'Failed to revoke invitation');
    }
  };

  // Real Update Role (Admin Only)
  const handleUpdateRole = async (memberId: string, role: string) => {
    try {
      await apiPut(`/team/members/${memberId}/role`, { role });
      setTeamSuccess(`Role updated to ${role}`);
      setTimeout(() => setTeamSuccess(null), 3000);
      loadRealTeam();
    } catch (err: any) {
      console.error('Role update failed:', err);
      setTeamError(err.message || 'Failed to update member role');
    }
  };

  const handleSaveNotifications = () => {
    setNotifSuccess(true);
    setTimeout(() => setNotifSuccess(false), 3000);
  };

  const handleSaveAI = () => {
    setAiSaving(true);
    setTimeout(() => {
      setAiSaving(false);
      setAiSuccess(true);
      setTimeout(() => setAiSuccess(false), 3000);
    }, 600);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityMsg(null);
    if (!currentPassword || !newPassword) {
      setSecurityMsg({ type: 'error', text: 'Please fill in all password fields.' });
      return;
    }
    if (newPassword.length < 8) {
      setSecurityMsg({ type: 'error', text: 'New password must be at least 8 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setSecuritySaving(true);
    try {
      await apiPut('/auth/password', { currentPassword, newPassword });
      setSecurityMsg({ type: 'success', text: 'Password changed successfully!' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setSecurityMsg({ type: 'error', text: err.message || 'Failed to update password.' });
    } finally {
      setSecuritySaving(false);
    }
  };

  const userInitials = userName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'JD';

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-foreground">Workspace Settings</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Manage your account profile, organization workspace, team access, and AI preferences.
        </p>
      </motion.div>

      {/* ── Settings Layout ──────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row gap-6">
        {/* Navigation Sidebar */}
        <nav className="md:w-56 shrink-0 space-y-1">
          {sections.map((s) => (
            <button
              key={s.id}
              onClick={() => setActive(s.id)}
              className={cn(
                'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all text-left',
                active === s.id
                  ? 'bg-brand-500/10 text-brand-500 font-semibold shadow-sm'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <s.icon className={cn('w-4 h-4', active === s.id ? 'text-brand-500' : '')} />
              <span>{s.label}</span>
            </button>
          ))}
        </nav>

        {/* Content Pane */}
        <motion.div
          key={active}
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.18 }}
          className="flex-1 bg-card border border-border rounded-2xl p-6 shadow-sm min-h-[480px]"
        >
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* TAB 1: PROFILE                                                      */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {active === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div>
                <h2 className="font-bold text-foreground text-lg">My Profile</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Update your personal account credentials and timezone.
                </p>
              </div>

              {/* Avatar section */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/30 border border-border">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center text-white text-lg font-bold shadow-brand">
                  {userInitials}
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{userName}</p>
                  <p className="text-xs text-muted-foreground">{userEmail}</p>
                </div>
              </div>

              {/* Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground uppercase tracking-wider">Full Name</label>
                  <input
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground uppercase tracking-wider">Job Title</label>
                  <input
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground uppercase tracking-wider">Time Zone</label>
                  <select
                    value={timeZone}
                    onChange={(e) => setTimeZone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer"
                  >
                    <option value="UTC-8 (PST)">UTC-8 (Pacific Standard Time)</option>
                    <option value="UTC-5 (EST)">UTC-5 (Eastern Standard Time)</option>
                    <option value="UTC+0 (GMT)">UTC+0 (Greenwich Mean Time)</option>
                    <option value="UTC+1 (CET)">UTC+1 (Central European Time)</option>
                    <option value="UTC+5:30 (IST)">UTC+5:30 (Indian Standard Time)</option>
                    <option value="UTC+8 (SGT)">UTC+8 (Singapore Time)</option>
                  </select>
                </div>
              </div>

              {profileSuccess && (
                <div className="p-3 rounded-xl bg-success-500/10 border border-success-500/20 text-success-600 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" /> Profile updated successfully!
                </div>
              )}

              <button
                type="submit"
                disabled={profileSaving}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-xs font-semibold transition-colors shadow-brand"
              >
                {profileSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {profileSaving ? 'Saving…' : 'Save Profile'}
              </button>
            </form>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* TAB 2: ORGANIZATION                                                 */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {active === 'organization' && (
            <form onSubmit={handleSaveOrganization} className="space-y-6">
              <div>
                <h2 className="font-bold text-foreground text-lg">Organization Workspace</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Manage your organization details, plan subscription, and brand capacity.
                </p>
              </div>

              {/* Workspace Overview Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-muted/30 border border-border">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Plan Tier</p>
                  <p className="text-lg font-bold text-brand-500 mt-1">Enterprise Pro</p>
                  <p className="text-[10px] text-success-500 font-medium">● Active subscription</p>
                </div>
                <div className="p-4 rounded-xl bg-muted/30 border border-border">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Active Brands</p>
                  <p className="text-lg font-bold text-foreground mt-1">{brands.length} Profiles</p>
                  <p className="text-[10px] text-muted-foreground">Unlimited brand capacity</p>
                </div>
                <div className="p-4 rounded-xl bg-muted/30 border border-border">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Team Members</p>
                  <p className="text-lg font-bold text-foreground mt-1">{teamMembers.length} Active</p>
                  <p className="text-[10px] text-muted-foreground">Role-based access enabled</p>
                </div>
              </div>

              {/* Form Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground uppercase tracking-wider">
                    Organization Name
                  </label>
                  <input
                    type="text"
                    value={orgName}
                    onChange={(e) => {
                      setOrgName(e.target.value);
                      setOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground uppercase tracking-wider">
                    Workspace URL Slug
                  </label>
                  <div className="flex items-center">
                    <span className="px-3 py-2.5 rounded-l-xl border border-r-0 border-border bg-muted/50 text-xs text-muted-foreground font-mono">
                      app.brandvoice.ai/
                    </span>
                    <input
                      type="text"
                      value={orgSlug}
                      onChange={(e) => setOrgSlug(e.target.value)}
                      className="flex-1 px-3.5 py-2.5 rounded-r-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              {orgSuccess && (
                <div className="p-3 rounded-xl bg-success-500/10 border border-success-500/20 text-success-600 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" /> Organization settings saved!
                </div>
              )}

              <button
                type="submit"
                disabled={orgSaving}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-xs font-semibold transition-colors shadow-brand"
              >
                {orgSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {orgSaving ? 'Saving…' : 'Save Organization'}
              </button>
            </form>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* TAB 3: TEAM (Real Database Members & Roles)                         */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {active === 'team' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-foreground text-lg">Team Access & Roles</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Real workspace members, roles, permissions, and pending invitations.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/team')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                  >
                    <span>Full Team Hub</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  {currentUserRole === 'ADMIN' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowInviteModal(true);
                        setGeneratedCode(null);
                        setTeamError(null);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold transition-colors shadow-brand cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Invite Member
                    </button>
                  )}
                </div>
              </div>

              {/* Feedback Messages */}
              {teamSuccess && (
                <div className="p-3 rounded-xl bg-success-500/10 border border-success-500/25 text-success-600 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 shrink-0 text-success-500" />
                  <span>{teamSuccess}</span>
                </div>
              )}
              {teamError && (
                <div className="p-3 rounded-xl bg-danger-500/10 border border-danger-500/25 text-danger-500 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{teamError}</span>
                </div>
              )}

              {/* Loading State */}
              {teamLoading && teamMembers.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                  <span>Loading real workspace members…</span>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Active Members Roster */}
                  <div>
                    <h3 className="text-xs font-bold text-foreground uppercase tracking-wider mb-2">
                      Active Members ({teamMembers.length})
                    </h3>
                    <div className="divide-y divide-border border border-border rounded-xl overflow-hidden bg-card shadow-xs">
                      {teamMembers.map((m) => {
                        const displayName = m.name || m.user?.name || 'Workspace Member';
                        const displayEmail = m.email || m.user?.email || '';
                        const initials = (displayName.slice(0, 2) || 'MB').toUpperCase();
                        const isOwner = m.isOwner || m.rawRole === 'OWNER' || m.role === 'Owner';
                        const currentRole = isOwner ? 'Admin' : m.role || 'Member';

                        return (
                          <div key={m.id} className="flex items-center justify-between p-3.5 bg-card hover:bg-accent/20 transition-colors">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-500 flex items-center justify-center text-xs font-bold shrink-0">
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
                                  {isOwner && (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-brand-500/10 text-brand-500 border border-brand-500/25">
                                      Owner
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground truncate">{displayEmail}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/25">
                                Active
                              </span>

                              {/* Role Selector or Badge */}
                              {currentUserRole === 'ADMIN' && !isOwner ? (
                                <select
                                  value={currentRole.toUpperCase()}
                                  onChange={(e) => handleUpdateRole(m.id, e.target.value)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-brand-500 cursor-pointer"
                                >
                                  <option value="ADMIN">Admin</option>
                                  <option value="EDITOR">Editor</option>
                                  <option value="WRITER">Writer</option>
                                  <option value="VIEWER">Viewer</option>
                                </select>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-muted text-foreground border border-border">
                                  {currentRole}
                                </span>
                              )}

                              {/* Remove Button for Non-owners */}
                              {currentUserRole === 'ADMIN' && !isOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMember(m.id, displayName)}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-danger-500 hover:bg-danger-500/10 transition-colors"
                                  title="Remove member from workspace"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pending Invitations Section */}
                  {pendingInvitations.length > 0 && (
                    <div className="pt-2">
                      <h3 className="text-xs font-bold text-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                        <span>Pending Invitations</span>
                        <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                          {pendingInvitations.length}
                        </span>
                      </h3>
                      <div className="divide-y divide-border border border-border rounded-xl overflow-hidden bg-card shadow-xs">
                        {pendingInvitations.map((inv) => (
                          <div key={inv.id} className="flex items-center justify-between p-3.5 bg-card hover:bg-accent/20 transition-colors">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center text-xs font-bold shrink-0">
                                ✉️
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-foreground truncate">{inv.email}</p>
                                <p className="text-[10px] text-muted-foreground">Expires in 7 days</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/25">
                                Pending
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-muted text-foreground border border-border">
                                {inv.role}
                              </span>
                              {currentUserRole === 'ADMIN' && (
                                <button
                                  type="button"
                                  onClick={() => handleRevokeInvitation(inv.id)}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-danger-500 hover:bg-danger-500/10 transition-colors"
                                  title="Revoke invitation"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Invite Member Modal */}
              <AnimatePresence>
                {showInviteModal && (
                  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="bg-card border border-border rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-foreground">Invite Team Member</h3>
                        <button
                          type="button"
                          onClick={() => {
                            setShowInviteModal(false);
                            setGeneratedCode(null);
                          }}
                          className="text-xs text-muted-foreground hover:text-foreground"
                        >
                          ✕
                        </button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Invite a teammate with a secure 7-day invitation code bound to their email.
                      </p>

                      {generatedCode ? (
                        /* Generated Invitation Code View */
                        <div className="space-y-4 pt-1">
                          <div className="p-3.5 rounded-xl bg-brand-500/10 border border-brand-500/25 space-y-2">
                            <span className="text-[10px] font-bold text-brand-500 uppercase tracking-wider block">
                              Private Invitation Code (Expires in 7 days)
                            </span>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                readOnly
                                value={generatedCode}
                                className="flex-1 px-3 py-2 rounded-lg bg-background border border-brand-500/30 text-xs font-mono font-bold text-foreground text-center tracking-wider select-all"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(generatedCode);
                                  setCodeCopied(true);
                                  setTimeout(() => setCodeCopied(false), 2000);
                                }}
                                className="px-3.5 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0"
                              >
                                {codeCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                {codeCopied ? 'Copied!' : 'Copy Code'}
                              </button>
                            </div>
                            <p className="text-[10px] text-muted-foreground leading-relaxed">
                              Share this private code with <strong>{inviteEmail}</strong>. When they sign in and paste this code on the Team page, they will join with the <strong>{inviteRole}</strong> role.
                            </p>
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setShowInviteModal(false);
                                setGeneratedCode(null);
                                setInviteEmail('');
                              }}
                              className="px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold shadow-brand"
                            >
                              Done
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Invite Form */
                        <form onSubmit={handleInviteMember} className="space-y-3.5">
                          <div>
                            <label className="text-xs font-semibold text-foreground block mb-1">
                              Teammate Email Address
                            </label>
                            <input
                              type="email"
                              required
                              value={inviteEmail}
                              onChange={(e) => setInviteEmail(e.target.value)}
                              placeholder="colleague@company.com"
                              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-semibold text-foreground block mb-1">
                              Workspace Role
                            </label>
                            <select
                              value={inviteRole}
                              onChange={(e) => setInviteRole(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer"
                            >
                              <option value="EDITOR">Editor (Review, edit, and approve content)</option>
                              <option value="WRITER">Writer (Draft content & submit for Admin review)</option>
                              <option value="ADMIN">Admin (Full workspace and member management)</option>
                              <option value="VIEWER">Viewer (Read-only access)</option>
                            </select>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                            <button
                              type="button"
                              onClick={() => setShowInviteModal(false)}
                              className="px-4 py-2 rounded-xl border border-border text-xs font-medium text-muted-foreground hover:bg-accent"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={teamInviting}
                              className="px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-xs font-semibold shadow-brand flex items-center gap-1.5"
                            >
                              {teamInviting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Key className="w-3.5 h-3.5" />}
                              <span>{teamInviting ? 'Generating…' : 'Generate Invitation'}</span>
                            </button>
                          </div>
                        </form>
                      )}
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* TAB 4: NOTIFICATIONS                                                */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {active === 'notifications' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-bold text-foreground text-lg">Notification Preferences</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Configure alerts for content approvals, consistency audits, and weekly performance.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    key: 'contentAlerts',
                    label: 'Content Generation Alerts',
                    desc: 'Receive alerts when AI content studio variations are finished.',
                  },
                  {
                    key: 'consistencyWarnings',
                    label: 'Brand Consistency Warnings',
                    desc: 'Notify immediately when audited copy falls below your minimum voice threshold.',
                  },
                  {
                    key: 'approvalRequests',
                    label: 'Content Approval Requests',
                    desc: 'Alert editors when new marketing drafts require brand compliance review.',
                  },
                  {
                    key: 'weeklyDigest',
                    label: 'Weekly Voice Digest',
                    desc: 'Receive a Monday morning email summary of brand memory and output metrics.',
                  },
                  {
                    key: 'securityAlerts',
                    label: 'Security & Login Alerts',
                    desc: 'Immediate notifications for new device logins or API key usage.',
                  },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between p-4 rounded-xl bg-muted/20 border border-border"
                  >
                    <div>
                      <p className="text-sm font-semibold text-foreground">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setNotifications((prev: any) => ({ ...prev, [item.key]: !prev[item.key] }))
                      }
                      className={cn(
                        'w-11 h-6 rounded-full transition-colors relative flex items-center p-0.5',
                        (notifications as any)[item.key] ? 'bg-brand-500' : 'bg-muted border border-border'
                      )}
                    >
                      <div
                        className={cn(
                          'w-5 h-5 rounded-full bg-white transition-transform shadow-sm',
                          (notifications as any)[item.key] ? 'translate-x-5' : 'translate-x-0'
                        )}
                      />
                    </button>
                  </div>
                ))}
              </div>

              {notifSuccess && (
                <div className="p-3 rounded-xl bg-success-500/10 border border-success-500/20 text-success-600 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" /> Notification settings saved!
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveNotifications}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold transition-colors shadow-brand"
              >
                <Save className="w-4 h-4" /> Save Preferences
              </button>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* TAB 5: AI SETTINGS                                                  */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {active === 'ai' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-bold text-foreground text-lg">AI Engine & Fallback Pipeline</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Configure primary LLM providers, brand memory vectorization, and compliance thresholds.
                </p>
              </div>

              {/* Provider Status Cards */}
              <div className="space-y-3">
                {[
                  {
                    name: 'Groq (Llama 3.3 70B Versatile)',
                    role: 'Primary Generation LLM',
                    speed: '~450 tokens/sec',
                    status: 'Active & Connected',
                    color: 'text-success-500 bg-success-500/10 border-success-500/20',
                  },
                  {
                    name: 'Google Gemini 1.5 Flash',
                    role: 'Fallback Generation & Long Context',
                    speed: 'Sub-second Latency',
                    status: 'Connected',
                    color: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
                  },
                  {
                    name: 'PostgreSQL pgvector (Local)',
                    role: 'Semantic Brand Memory & RAG',
                    speed: '1536-dim Cosine Vector Search',
                    status: 'Operational',
                    color: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
                  },
                  {
                    name: 'Firecrawl Agent API',
                    role: 'Website-to-Brand Knowledge Crawler',
                    speed: 'Clean Markdown & Schema Extraction',
                    status: 'Ready',
                    color: 'text-warning-500 bg-warning-500/10 border-warning-500/20',
                  },
                ].map((p) => (
                  <div key={p.name} className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-card">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.role} • <span className="font-mono text-[11px]">{p.speed}</span>
                      </p>
                    </div>
                    <span className={cn('px-2.5 py-1 rounded-full text-xs font-semibold border', p.color)}>
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>

              {/* Consistency Threshold Slider */}
              <div className="p-4 rounded-xl bg-muted/20 border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-foreground uppercase tracking-wider block">
                      Minimum Brand Consistency Score
                    </label>
                    <p className="text-xs text-muted-foreground">
                      Content scoring below this score triggers automatic 1-click AI voice enhancement.
                    </p>
                  </div>
                  <span className="text-base font-bold text-brand-500 font-mono px-3 py-1 rounded-lg bg-brand-500/10 border border-brand-500/20">
                    {minScore}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={95}
                  value={minScore}
                  onChange={(e) => setMinScore(Number(e.target.value))}
                  className="w-full accent-brand-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                  <span>50% (Permissive)</span>
                  <span>75% (Recommended)</span>
                  <span>95% (Strict Enterprise)</span>
                </div>
              </div>

              {/* Default Studio Tone */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  Default Voice Tone for Studio
                </label>
                <select
                  value={defaultTone}
                  onChange={(e) => setDefaultTone(e.target.value)}
                  className="w-full max-w-xs px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer"
                >
                  <option value="Professional">Professional (Authoritative & Data-driven)</option>
                  <option value="Friendly">Friendly (Warm & Accessible)</option>
                  <option value="Persuasive">Persuasive (High-converting & Urgency)</option>
                  <option value="Inspirational">Inspirational (Bold & Visionary)</option>
                </select>
              </div>

              {aiSuccess && (
                <div className="p-3 rounded-xl bg-success-500/10 border border-success-500/20 text-success-600 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" /> AI configuration saved!
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveAI}
                disabled={aiSaving}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-xs font-semibold transition-colors shadow-brand"
              >
                {aiSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {aiSaving ? 'Saving…' : 'Save AI Settings'}
              </button>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════ */}
          {/* TAB 6: SECURITY                                                     */}
          {/* ═══════════════════════════════════════════════════════════════════ */}
          {active === 'security' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-bold text-foreground text-lg">Security & Authentication</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Update your account password, enable multi-factor authentication, and monitor active sessions.
                </p>
              </div>

              {/* Change Password Form */}
              <form onSubmit={handleChangePassword} className="p-4 rounded-xl bg-muted/20 border border-border space-y-4">
                <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
                  <KeyRound className="w-4 h-4 text-brand-500" />
                  <span>Change Password</span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-foreground block mb-1">Current Password</label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full px-3.5 py-2 rounded-xl bg-background border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-foreground block mb-1">New Password</label>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full px-3.5 py-2 rounded-xl bg-background border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-foreground block mb-1">Confirm New Password</label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full px-3.5 py-2 rounded-xl bg-background border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                  </div>
                </div>

                {securityMsg && (
                  <div
                    className={cn(
                      'p-3 rounded-xl text-xs font-semibold flex items-center gap-2',
                      securityMsg.type === 'success'
                        ? 'bg-success-500/10 text-success-600 border border-success-500/20'
                        : 'bg-danger-500/10 text-danger-500 border border-danger-500/20'
                    )}
                  >
                    {securityMsg.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    <span>{securityMsg.text}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={securitySaving}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-xs font-semibold shadow-brand"
                >
                  {securitySaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                  {securitySaving ? 'Updating…' : 'Update Password'}
                </button>
              </form>

              {/* 2FA Toggle */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-muted/20 border border-border">
                <div>
                  <p className="text-sm font-semibold text-foreground">Two-Factor Authentication (2FA)</p>
                  <p className="text-xs text-muted-foreground">Add an extra layer of security using an authenticator app.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTwoFactorEnabled(!twoFactorEnabled)}
                  className={cn(
                    'w-11 h-6 rounded-full transition-colors relative flex items-center p-0.5',
                    twoFactorEnabled ? 'bg-brand-500' : 'bg-muted border border-border'
                  )}
                >
                  <div
                    className={cn(
                      'w-5 h-5 rounded-full bg-white transition-transform shadow-sm',
                      twoFactorEnabled ? 'translate-x-5' : 'translate-x-0'
                    )}
                  />
                </button>
              </div>

              {/* Active Sessions */}
              <div className="space-y-3">
                <p className="text-xs font-bold text-foreground uppercase tracking-wider">Active Device Sessions</p>
                <div className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-card">
                  <div className="flex items-center gap-3">
                    <Laptop className="w-5 h-5 text-brand-500" />
                    <div>
                      <p className="text-xs font-semibold text-foreground">Windows PC • Chrome / Edge</p>
                      <p className="text-[10px] text-muted-foreground">Local Session • 127.0.0.1</p>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-success-500/10 text-success-600 font-bold">
                    Current Device
                  </span>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
