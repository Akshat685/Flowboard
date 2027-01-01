import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { orgApi } from '../org.api';
import { errorMessage } from '@/utils/errors';

const OrgContext = createContext(null);

export function OrgProvider({ user, onOrgSwitch, children }) {
  const [organizations, setOrganizations] = useState([]);
  const [activeOrg, setActiveOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const mounted = useRef(true);

  const loadOrgs = useCallback(async () => {
    setError('');
    try {
      const { organizations: orgs } = await orgApi.list();
      if (mounted.current) {
        setOrganizations(orgs);
        // Show exactly what the server uses for new boards: no saved choice means personal.
        const active = orgs.find((o) => o._id === user?.activeOrganization) || null;
        setActiveOrg(active);
        setLoading(false);
      }
    } catch (err) {
      if (mounted.current) {
        setError(errorMessage(err));
        setLoading(false);
      }
    }
  }, [user?.activeOrganization]);

  useEffect(() => {
    mounted.current = true;
    void loadOrgs();
    return () => {
      mounted.current = false;
    };
  }, [loadOrgs]);

  // A null orgId switches to the personal workspace.
  const switchOrg = useCallback(
    async (orgId) => {
      setError('');
      try {
        await orgApi.switch(orgId);
        setActiveOrg(organizations.find((o) => o._id === orgId) || null);
        // Notify parent so auth context can refresh user and boards can reload
        onOrgSwitch?.();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },
    [organizations, onOrgSwitch],
  );

  const createOrg = useCallback(
    async (name) => {
      setError('');
      try {
        await orgApi.create(name);
        await loadOrgs();
        onOrgSwitch?.();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },
    [loadOrgs, onOrgSwitch],
  );

  return (
    <OrgContext.Provider
      value={{
        organizations,
        activeOrg,
        loading,
        error,
        switchOrg,
        createOrg,
        loadOrgs,
        clearError: () => setError(''),
      }}
    >
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg() {
  const context = useContext(OrgContext);
  if (!context) throw new Error('useOrg must be used within OrgProvider');
  return context;
}
