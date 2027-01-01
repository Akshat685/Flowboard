import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Mail,
  Pencil,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { orgApi } from '@/features/organizations/org.api';
import { useOrg } from '@/features/organizations/hooks/OrgContext';
import { errorMessage } from '@/utils/errors';
import { ConfirmDialog, PromptDialog } from '@/components/common/Modal';
import { CustomSelect } from '@/components/common/CustomSelect';
import { useToast } from '@/components/common/ToastContext';

const ORG_ROLE_OPTIONS = [
  { id: 'admin', label: 'Admin', description: 'Can invite people and manage every board' },
  { id: 'member', label: 'Member', description: 'Can create boards and edit every board' },
  { id: 'viewer', label: 'Viewer', description: 'Can read every board' },
];

function initialsFor(name) {
  if (!name) return 'M';
  const parts = name.trim().split(/\s+/);
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export default function OrgSettingsPage() {
  const { activeOrg, loadOrgs, switchOrg } = useOrg();
  const toast = useToast();
  const navigate = useNavigate();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [busy, setBusy] = useState(false);

  const [renameOpen, setRenameOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(null);
  const [confirmDeleteOrg, setConfirmDeleteOrg] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!activeOrg?._id) return;
    setLoading(true);
    setError('');
    try {
      const { members: data } = await orgApi.listMembers(activeOrg._id);
      setMembers(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeOrg?._id]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await orgApi.inviteMember(activeOrg._id, email.trim(), role);
      toast.success(`Invited ${email.trim()} as ${role}`);
      setEmail('');
      await loadMembers();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleChangeRole = async (memberId, newRole) => {
    setBusy(true);
    setError('');
    try {
      await orgApi.changeMemberRole(activeOrg._id, memberId, newRole);
      toast.success('Member role updated');
      await loadMembers();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!confirmRemove) return;
    setBusy(true);
    setError('');
    try {
      await orgApi.removeMember(activeOrg._id, confirmRemove._id);
      toast.info(`Removed ${confirmRemove.name}`);
      setConfirmRemove(null);
      await loadMembers();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (newName) => {
    setBusy(true);
    setError('');
    try {
      await orgApi.update(activeOrg._id, { name: newName });
      await loadOrgs();
      toast.success('Organization renamed');
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOrg = async () => {
    if (!activeOrg?._id) return;
    setBusy(true);
    setError('');
    try {
      await orgApi.remove(activeOrg._id);
      await loadOrgs();
      // Its boards are personal now, so show the workspace where they can be found.
      await switchOrg(null);
      toast.info(`Deleted ${activeOrg.name}`);
      setConfirmDeleteOrg(false);
      navigate('/boards');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!activeOrg) {
    return (
      <main id="main-content" tabIndex={-1} className="page">
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <Building2 size={28} />
          </div>
          <h3>No organization selected</h3>
          <p>
            Create or switch to an organization from the workspace menu in the top bar to manage
            team members and permissions.
          </p>
          <Link to="/boards" className="btn btn-primary">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to boards
          </Link>
        </div>
      </main>
    );
  }

  const isOwner = activeOrg.role === 'owner';
  const isOwnerOrAdmin = activeOrg.role === 'owner' || activeOrg.role === 'admin';

  return (
    <main id="main-content" tabIndex={-1} className="page org-settings-page">
      <Link to="/boards" className="back-link">
        <ArrowLeft size={15} aria-hidden="true" />
        Back to boards
      </Link>

      <section className="settings-hero-card">
        <div className="settings-hero-main">
          <div className="org-emblem" aria-hidden="true">
            <Building2 size={24} />
          </div>
          <div>
            <p className="eyebrow">ORGANIZATION WORKSPACE</p>
            <div className="settings-title-row">
              <h1>{activeOrg.name}</h1>
              {isOwnerOrAdmin && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setRenameOpen(true)}
                  disabled={busy}
                >
                  <Pencil size={13} aria-hidden="true" />
                  Rename
                </button>
              )}
            </div>
            <div className="settings-meta-pills">
              <span className="badge badge-label">
                <ShieldCheck size={12} aria-hidden="true" />
                Role: {activeOrg.role}
              </span>
              <span className="meta-chip">Plan: {activeOrg.plan}</span>
              <code className="meta-chip mono">{activeOrg.slug}</code>
            </div>
          </div>
        </div>

        {isOwner && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={busy}
            onClick={() => setConfirmDeleteOrg(true)}
          >
            <Trash2 size={14} aria-hidden="true" />
            Delete organization
          </button>
        )}
      </section>

      {error && (
        <div className="error" role="alert" style={{ marginTop: 'var(--space-4)' }}>
          {error}
        </div>
      )}

      <section className="settings-card" aria-labelledby="org-members-heading">
        <div className="settings-card-header">
          <div className="settings-card-title">
            <Users size={18} aria-hidden="true" />
            <div>
              <h2 id="org-members-heading">Team members</h2>
              <p className="muted">
                Manage who belongs to {activeOrg.name} and their workspace access level.
              </p>
            </div>
          </div>
          <span className="badge badge-label">
            {members.length} {members.length === 1 ? 'member' : 'members'}
          </span>
        </div>

        {isOwnerOrAdmin && (
          <form className="share-add-form" onSubmit={handleInvite}>
            <div className="input-shell">
              <Mail size={14} className="input-leading-icon" aria-hidden="true" />
              <input
                type="email"
                className="share-email-input"
                aria-label="Invite member by email"
                placeholder="colleague@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                required
              />
            </div>
            <CustomSelect
              size="sm"
              align="right"
              label="Member role"
              value={role}
              onChange={setRole}
              options={ORG_ROLE_OPTIONS}
              disabled={busy}
            />
            <button className="btn btn-primary btn-sm" disabled={busy || !email.trim()}>
              <UserPlus size={14} aria-hidden="true" />
              Invite
            </button>
          </form>
        )}

        {loading ? (
          <div className="member-skeletons" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div key={n} className="skeleton" style={{ height: '54px', borderRadius: '10px' }} />
            ))}
          </div>
        ) : (
          <ul className="share-member-list">
            {members.map((member) => (
              <li key={member._id} className="share-member-item">
                <div className="share-member-left">
                  <span className="avatar-chip avatar-sm" aria-hidden="true">
                    {initialsFor(member.name)}
                  </span>
                  <div className="share-member-info">
                    <span className="share-member-name">{member.name}</span>
                    <span className="share-member-email">{member.email}</span>
                  </div>
                </div>
                <div className="share-member-actions">
                  {member.role === 'owner' ? (
                    <span className="badge badge-label">Owner</span>
                  ) : isOwner ? (
                    <>
                      <CustomSelect
                        size="sm"
                        align="right"
                        label={`Role for ${member.name}`}
                        value={member.role}
                        onChange={(nextRole) => handleChangeRole(member._id, nextRole)}
                        options={ORG_ROLE_OPTIONS}
                        disabled={busy}
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon btn-sm"
                        disabled={busy}
                        onClick={() => setConfirmRemove(member)}
                        aria-label={`Remove ${member.name}`}
                        title={`Remove ${member.name}`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </>
                  ) : (
                    <span className="badge badge-label">{member.role}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PromptDialog
        open={renameOpen}
        title="Rename organization"
        label="Organization name"
        initialValue={activeOrg.name}
        maxLength={100}
        submitLabel="Save name"
        busy={busy}
        error={error}
        onSubmit={handleRename}
        onClose={() => setRenameOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(confirmRemove)}
        title="Remove member"
        message={
          confirmRemove
            ? `Remove ${confirmRemove.name} (${confirmRemove.email}) from ${activeOrg.name}? Boards they created in this organization become yours.`
            : ''
        }
        confirmLabel="Remove member"
        busy={busy}
        error={error}
        onConfirm={handleRemove}
        onClose={() => setConfirmRemove(null)}
      />

      <ConfirmDialog
        open={confirmDeleteOrg}
        title="Delete organization"
        message={`Permanently delete ${activeOrg.name}? This action cannot be undone. Its boards stay with the people who created them or had them shared directly. Everyone else loses access.`}
        confirmLabel="Delete organization"
        busy={busy}
        error={error}
        onConfirm={handleDeleteOrg}
        onClose={() => setConfirmDeleteOrg(false)}
      />
    </main>
  );
}
