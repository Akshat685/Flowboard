import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/common/ToastContext';
import { boardsApi } from '@/features/boards/boards.api';
import { BoardProvider } from '@/features/boards/hooks/BoardContext';
import { OrgSwitcher } from '@/features/organizations/components/OrgSwitcher';
import { OrgProvider } from '@/features/organizations/hooks/OrgContext';
import { orgApi } from '@/features/organizations/org.api';
import BoardsPage from '@/pages/BoardsPage';
import OrgSettingsPage from '@/pages/OrgSettingsPage';
vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), disconnect: vi.fn() }) }));
const organizations = [
  { _id: '1', name: 'Northwind', role: 'owner', slug: 'northwind-1', plan: 'free' },
  { _id: '2', name: 'Contoso', role: 'viewer', slug: 'contoso-2', plan: 'free' },
];
function show(activeOrganization, page = null) {
  const list = vi.spyOn(orgApi, 'list').mockResolvedValue({ organizations });
  vi.spyOn(boardsApi, 'boards').mockResolvedValue({ boards: [] });
  const onOrgSwitch = vi.fn();
  render(
    <MemoryRouter>
      <ToastProvider>
        <OrgProvider user={{ activeOrganization }} onOrgSwitch={onOrgSwitch}>
          <BoardProvider>
            <OrgSwitcher />
            {page}
          </BoardProvider>
        </OrgProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
  return { user: userEvent.setup(), onOrgSwitch, list };
}
const trigger = () => screen.findByRole('button', { name: 'Switch organization workspace' });

it('shows an invited user as personal until they choose the organization', async () => {
  const change = vi.spyOn(orgApi, 'switch').mockResolvedValue({ organizationId: '1' });
  const { user, onOrgSwitch } = show(null);
  expect(await trigger()).toHaveTextContent('Personal');
  await user.click(await trigger());
  expect(screen.getByRole('menuitemradio', { name: /Personal/ })).toBeChecked();
  await user.click(screen.getByRole('menuitemradio', { name: /Northwind/ }));
  expect(change).toHaveBeenCalledExactlyOnceWith('1');
  await waitFor(() => expect(onOrgSwitch).toHaveBeenCalledOnce());
  expect(await trigger()).toHaveTextContent('Northwind');
});

it('switches from an organization back to personal', async () => {
  const change = vi.spyOn(orgApi, 'switch').mockResolvedValue({ organizationId: null });
  const { user } = show('1');
  await user.click(await trigger());
  await user.click(screen.getByRole('menuitemradio', { name: /Personal/ }));
  expect(change).toHaveBeenCalledExactlyOnceWith(null);
  expect(await screen.findByText('Switched to Personal')).toBeInTheDocument();
  expect(await trigger()).toHaveTextContent('Personal');
});

it('hides board creation from organization viewers and explains why', async () => {
  show('2', <BoardsPage />);
  expect(await screen.findByText(/You are a viewer in Contoso/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Create board' })).not.toBeInTheDocument();
  expect(await screen.findByText(/Contoso has no boards yet/)).toBeInTheDocument();
});

it('tells people who can open boards created in an organization', async () => {
  show('1', <BoardsPage />);
  expect(await screen.findByText(/Everyone in Northwind can open boards/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Create board' })).toBeInTheDocument();
});

it('opens the personal workspace after an organization is deleted', async () => {
  vi.spyOn(orgApi, 'listMembers').mockResolvedValue({ members: [] });
  const remove = vi.spyOn(orgApi, 'remove').mockResolvedValue(null);
  const change = vi.spyOn(orgApi, 'switch').mockResolvedValue({ organizationId: null });
  const { user } = show('1', <OrgSettingsPage />);
  await user.click(await screen.findByRole('button', { name: 'Delete organization' }));
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveTextContent('Its boards stay with the people who created them');
  await user.click(dialog.querySelector('.btn-danger'));
  await waitFor(() => expect(change).toHaveBeenCalledExactlyOnceWith(null));
  expect(remove).toHaveBeenCalledExactlyOnceWith('1');
});
