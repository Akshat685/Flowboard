import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Check, ChevronDown, Plus, Settings, User } from 'lucide-react';
import { useOrg } from '../hooks/OrgContext';
import { useToast } from '@/components/common/ToastContext';

export function OrgSwitcher({ onNavigate }) {
  const { organizations, activeOrg, switchOrg, createOrg, loading } = useOrg();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [createError, setCreateError] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    function handleOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleEscape(event) {
      if (open && event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape, { capture: true });
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape, { capture: true });
    };
  }, [open]);

  if (loading) return null;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setCreateError('');
    const result = await createOrg(name.trim());
    setBusy(false);
    if (!result.ok) {
      setCreateError(result.error);
      return;
    }
    toast.success(`Workspace "${name.trim()}" created`);
    setName('');
    setShowCreate(false);
    setOpen(false);
  };

  // Personal comes first and is always there, so nobody gets stuck in an organization.
  const workspaces = [{ _id: null, name: 'Personal', role: 'yours & shared' }, ...organizations];

  const handleSwitch = async (org) => {
    const result = await switchOrg(org._id);
    if (result.ok) toast.info(`Switched to ${org.name}`);
    else toast.error(`Could not switch to ${org.name}. ${result.error}`);
  };

  return (
    <div className="org-switcher" ref={containerRef}>
      <button
        type="button"
        className={`org-trigger ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Switch organization workspace"
      >
        <span className="org-trigger-icon" aria-hidden="true">
          {activeOrg ? <Building2 size={14} /> : <User size={14} />}
        </span>
        <span className="org-trigger-name">{activeOrg ? activeOrg.name : 'Personal'}</span>
        <ChevronDown size={13} className="org-trigger-chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="org-menu" role="menu" aria-label="Workspaces">
          <div className="org-menu-label">Workspaces</div>
          <ul className="org-menu-list">
            {workspaces.map((org) => {
              const isSelected = (activeOrg?._id ?? null) === org._id;
              const Icon = org._id ? Building2 : User;
              return (
                <li key={org._id ?? 'personal'}>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    className={`org-menu-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      setOpen(false);
                      if (!isSelected) void handleSwitch(org);
                      onNavigate?.();
                    }}
                  >
                    <span className="org-menu-item-left">
                      <Icon size={14} aria-hidden="true" />
                      <span className="org-menu-item-name">{org.name}</span>
                    </span>
                    <span className="org-menu-item-right">
                      <span className="org-role-tag">{org.role}</span>
                      {isSelected && <Check size={14} aria-hidden="true" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {organizations.length === 0 && (
            <div className="org-menu-empty">
              Create an organization to group boards with your team.
            </div>
          )}

          <div className="org-menu-divider" />

          {activeOrg && (
            <Link
              to="/organizations/settings"
              className="org-menu-action"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onNavigate?.();
              }}
            >
              <Settings size={14} aria-hidden="true" />
              Organization settings
            </Link>
          )}

          {!showCreate ? (
            <button
              type="button"
              className="org-menu-action"
              role="menuitem"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={14} aria-hidden="true" />
              New organization
            </button>
          ) : (
            <form className="org-create-form" onSubmit={handleCreate}>
              <input
                className="org-create-input"
                placeholder="Organization name"
                aria-label="New organization name"
                maxLength={100}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setCreateError('');
                }}
                disabled={busy}
                autoFocus
              />
              {createError && (
                <p className="field-error" role="alert">
                  {createError}
                </p>
              )}
              <div className="org-create-actions">
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={busy || !name.trim()}
                >
                  {busy ? 'Creating…' : 'Create'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setShowCreate(false);
                    setName('');
                    setCreateError('');
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
