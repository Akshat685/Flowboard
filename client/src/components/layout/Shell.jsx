import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  AlertCircle,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  RotateCw,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/AuthContext';
import { useBoards } from '@/features/boards/hooks/BoardContext';
import { useOrg } from '@/features/organizations/hooks/OrgContext';
import { OrgSwitcher } from '@/features/organizations/components/OrgSwitcher';
import { useTheme } from '@/hooks/useTheme';
import { errorMessage } from '@/utils/errors';
import { BrandMark } from '@/components/common/BrandMark';

function initialsFor(name) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function Shell() {
  const { user, signOut } = useAuth();
  const { error, clearError, live, loadList, loadBoard } = useBoards();
  const { activeOrg } = useOrg();
  const { theme, toggleTheme } = useTheme();
  const [logoutError, setLogoutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setLogoutError('');
    try {
      await signOut();
    } catch (err) {
      setLogoutError(errorMessage(err));
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="topbar">
        <div className="topbar-left">
          <Link className="brand" to="/boards" onClick={() => setMobileMenuOpen(false)}>
            <BrandMark size={26} />
            <span className="brand-name">Flowboard</span>
          </Link>

          <span className="topbar-divider" aria-hidden="true" />

          <div className="topbar-desktop-org">
            <OrgSwitcher />
          </div>

          <nav className="topbar-nav" aria-label="Workspace navigation">
            <NavLink
              to="/boards"
              className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              Boards
            </NavLink>
            {activeOrg && (
              <NavLink
                to="/organizations/settings"
                className={({ isActive }) => `nav-pill ${isActive ? 'active' : ''}`}
              >
                <Settings size={14} aria-hidden="true" />
                Team
              </NavLink>
            )}
          </nav>
        </div>

        <div className="topbar-right">
          <span
            className={`live-indicator ${live ? 'is-live' : 'is-offline'}`}
            aria-live="polite"
            title={
              live
                ? 'Live updates are connected. Other tabs refresh immediately.'
                : 'Live updates are unavailable. Boards still save over HTTP and this page refreshes on its own.'
            }
          >
            <span className={`live-dot${live ? '' : ' offline'}`} aria-hidden="true" />
            <span className="live-text">{live ? 'Live' : 'Realtime off'}</span>
          </span>

          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun size={16} aria-hidden="true" />
            ) : (
              <Moon size={16} aria-hidden="true" />
            )}
          </button>

          <div className="topbar-user" title={user?.email || user?.name}>
            <span className="avatar-chip" aria-hidden="true">
              {initialsFor(user?.name)}
            </span>
            <span className="topbar-user-name">{user?.name}</span>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm topbar-signout"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            <LogOut size={14} aria-hidden="true" />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-menu-toggle"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X size={18} aria-hidden="true" />
            ) : (
              <Menu size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="mobile-drawer" role="region" aria-label="Mobile workspace menu">
          <div className="mobile-drawer-section">
            <div className="mobile-drawer-user">
              <span className="avatar-chip" aria-hidden="true">
                {initialsFor(user?.name)}
              </span>
              <div>
                <div className="mobile-drawer-name">{user?.name}</div>
                {user?.email && <div className="mobile-drawer-email">{user.email}</div>}
              </div>
            </div>
          </div>

          <div className="mobile-drawer-section">
            <span className="mobile-drawer-label">Workspace</span>
            <OrgSwitcher onNavigate={() => setMobileMenuOpen(false)} />
          </div>

          <nav className="mobile-drawer-links" aria-label="Mobile navigation">
            <NavLink
              to="/boards"
              className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              Boards
            </NavLink>
            {activeOrg && (
              <NavLink
                to="/organizations/settings"
                className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <Settings size={16} aria-hidden="true" />
                Organization settings
              </NavLink>
            )}
          </nav>

          <div className="mobile-drawer-footer">
            <button type="button" className="btn btn-secondary btn-sm" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={signingOut}
              onClick={handleSignOut}
            >
              <LogOut size={14} aria-hidden="true" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      )}

      {(error || logoutError) && (
        <div className="error-banner" role="alert">
          <div className="error-banner-content">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error || logoutError}</span>
          </div>
          <div className="error-banner-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                clearError();
                setLogoutError('');
                void loadList();
                void loadBoard();
              }}
            >
              <RotateCw size={13} aria-hidden="true" />
              Reload
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              aria-label="Dismiss error"
              onClick={() => {
                clearError();
                setLogoutError('');
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <Outlet />
    </div>
  );
}
