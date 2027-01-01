import { useCallback, useEffect, useState } from 'react';
import { Mail, Trash2, UserPlus, Users } from 'lucide-react';
import { boardsApi as api } from '../boards.api';
import { errorMessage } from '@/utils/errors';
import { ConfirmDialog, Modal } from '@/components/common/Modal';
import { CustomSelect } from '@/components/common/CustomSelect';
import { useToast } from '@/components/common/ToastContext';

const BOARD_ROLE_OPTIONS = [
  { id: 'editor', label: 'Editor', description: 'Can edit columns, cards & comments' },
  { id: 'viewer', label: 'Viewer', description: 'Read-only board access' },
];

function initialsFor(name) {
  if (!name) return 'M';
  const parts = name.trim().split(/\s+/);
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function ShareBoard({ board, boardRole, busy: parentBusy }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(null);

  const isOwner = boardRole === 'owner';

  const loadMembers = useCallback(async () => {
    if (!board?._id) return;
    setLoading(true);
    setError('');
    try {
      const { members: list } = await api.listMembers(board._id);
      setMembers(list);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [board?._id]);

  useEffect(() => {
    if (open) void loadMembers();
  }, [open, loadMembers]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await api.addMember(board._id, email.trim(), role);
      toast.success(`Shared board with ${email.trim()}`);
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
      await api.changeMemberRole(board._id, memberId, newRole);
      toast.success('Updated member permissions');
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
      await api.removeMember(board._id, confirmRemove._id);
      toast.info(`Removed ${confirmRemove.name} from board`);
      setConfirmRemove(null);
      await loadMembers();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        disabled={parentBusy}
        onClick={() => setOpen(true)}
      >
        <Users size={14} aria-hidden="true" />
        Share
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Share board"
        subtitle={`Collaborators with access to "${board.title}"`}
      >
        {error && (
          <p className="share-error" role="alert">
            {error}
          </p>
        )}

        {isOwner && (
          <form className="share-add-form" onSubmit={handleAdd}>
            <div className="input-shell">
              <Mail size={14} className="input-leading-icon" aria-hidden="true" />
              <input
                type="email"
                className="share-email-input"
                aria-label="Collaborator email"
                placeholder="teammate@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                required
              />
            </div>
            <CustomSelect
              size="sm"
              portal
              align="right"
              label="Collaborator role"
              value={role}
              onChange={setRole}
              options={BOARD_ROLE_OPTIONS}
              disabled={busy}
            />
            <button className="btn btn-primary btn-sm" disabled={busy || !email.trim()}>
              <UserPlus size={14} aria-hidden="true" />
              Add
            </button>
          </form>
        )}

        {board.organization && (
          <p className="share-org-note muted">
            Everyone in this board&rsquo;s organization can also open it, based on their role there.
          </p>
        )}

        {loading ? (
          <div className="member-skeletons" aria-busy="true">
            {[1, 2].map((n) => (
              <div key={n} className="skeleton" style={{ height: '48px', borderRadius: '8px' }} />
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
                        portal
                        align="right"
                        label={`Role for ${member.name}`}
                        value={member.role}
                        onChange={(nextRole) => handleChangeRole(member._id, nextRole)}
                        options={BOARD_ROLE_OPTIONS}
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
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmRemove)}
        title="Remove collaborator"
        message={
          confirmRemove
            ? `Remove ${confirmRemove.name} (${confirmRemove.email}) from this board?`
            : ''
        }
        confirmLabel="Remove"
        busy={busy}
        error={error}
        onConfirm={handleRemove}
        onClose={() => setConfirmRemove(null)}
      />
    </>
  );
}
