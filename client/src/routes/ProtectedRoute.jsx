import { useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/AuthContext';
import { BoardProvider } from '@/features/boards/hooks/BoardContext';
import { OrgProvider } from '@/features/organizations/hooks/OrgContext';
import { Shell } from '@/components/layout/Shell';

export function ProtectedRoute() {
  const { user, restore } = useAuth();

  // When the org switches, refresh the user (which updates activeOrganization)
  // and the board list will reload via BoardProvider's key change.
  const handleOrgSwitch = useCallback(() => {
    void restore();
  }, [restore]);

  return user ? (
    <OrgProvider user={user} onOrgSwitch={handleOrgSwitch}>
      <BoardProvider key={`${user._id}-${user.activeOrganization || 'personal'}`}>
        <Shell />
      </BoardProvider>
    </OrgProvider>
  ) : (
    <Navigate to="/login" replace />
  );
}
