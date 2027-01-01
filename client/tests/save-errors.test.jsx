import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { ConfirmDialog, PromptDialog } from '@/components/common/Modal';
import { ToastProvider } from '@/components/common/ToastContext';
import { boardsApi as api } from '@/features/boards/boards.api';
import { Kanban } from '@/features/boards/components/Kanban';
import { BoardProvider, useBoards } from '@/features/boards/hooks/BoardContext';
import { OrgSwitcher } from '@/features/organizations/components/OrgSwitcher';
import { OrgProvider } from '@/features/organizations/hooks/OrgContext';
import { orgApi } from '@/features/organizations/org.api';
const transport = vi.hoisted(() => ({ handlers: {} }));
vi.mock('socket.io-client', () => ({
  io: () => ({
    connected: true,
    connect: vi.fn(),
    disconnect: vi.fn(),
    on: (event, callback) => {
      transport.handlers[event] = callback;
    },
  }),
}));
const time = '2026-09-15T00:00:00.000Z';
const card = {
  _id: '507f1f77bcf86cd799439014',
  title: 'Write guide',
  description: '',
  priority: 'medium',
  labels: [],
  comments: [],
  dueDate: null,
  createdAt: time,
  updatedAt: time,
};
const board = {
  _id: '507f1f77bcf86cd799439012',
  title: 'Launch',
  description: '',
  createdAt: time,
  updatedAt: time,
  __v: 3,
  columns: [
    {
      _id: '507f1f77bcf86cd799439013',
      title: 'To do',
      createdAt: time,
      updatedAt: time,
      cards: [card],
    },
  ],
};
let boards;
function Workspace() {
  boards = useBoards();
  return (
    <>
      <p data-testid="error">{boards.error}</p>
      {boards.board && <Kanban board={boards.board} />}
    </>
  );
}
async function openBoard() {
  vi.spyOn(api, 'boards').mockResolvedValue({ boards: [] });
  const load = vi.spyOn(api, 'board').mockResolvedValue({ board, role: 'owner' });
  render(
    <BoardProvider>
      <Workspace />
    </BoardProvider>,
  );
  await act(async () => boards.selectBoard(board._id));
  return load;
}
const shownError = () => screen.getByTestId('error');

it('keeps a save error through reloads and live updates until the next save', async () => {
  const load = await openBoard();
  await act(async () => boards.run(() => Promise.reject(new Error('This board changed.'))));
  expect(load).toHaveBeenCalledTimes(2);
  expect(shownError()).toHaveTextContent('This board changed.');
  await act(async () =>
    transport.handlers['boards:changed']({ boardId: board._id, version: board.__v + 1 }),
  );
  expect(load).toHaveBeenCalledTimes(3);
  expect(shownError()).toHaveTextContent('This board changed.');
  await act(async () => boards.run(async () => ({ board })));
  expect(shownError()).toBeEmptyDOMElement();
});

it('clears a loading error once loading works again', async () => {
  const load = await openBoard();
  load.mockRejectedValueOnce(new Error('Cannot reach the server.'));
  await act(async () => window.dispatchEvent(new Event('focus')));
  expect(shownError()).toHaveTextContent('Cannot reach the server.');
  await act(async () => window.dispatchEvent(new Event('focus')));
  expect(shownError()).toBeEmptyDOMElement();
});

it('keeps comment text when saving fails and clears it after success', async () => {
  await openBoard();
  const add = vi
    .spyOn(api, 'addComment')
    .mockRejectedValueOnce(new Error('Cannot reach the server.'))
    .mockResolvedValueOnce({ board: { ...board, __v: 4 } });
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /^edit$/i }));
  const field = screen.getByLabelText('Add a comment');
  await user.type(field, 'Please review');
  await user.click(screen.getByRole('button', { name: 'Post' }));
  expect(shownError()).toHaveTextContent('Cannot reach the server.');
  expect(field).toHaveValue('Please review');
  await user.click(screen.getByRole('button', { name: 'Post' }));
  expect(add).toHaveBeenCalledTimes(2);
  expect(field).toHaveValue('');
  expect(shownError()).toBeEmptyDOMElement();
});

it('shows a failed rename inside the dialog and keeps the typed name', async () => {
  const onClose = vi.fn();
  const dialog = (props) => (
    <PromptDialog
      open
      title="Rename board"
      label="Board name"
      initialValue="Launch"
      onSubmit={async () => false}
      onClose={onClose}
      {...props}
    />
  );
  const user = userEvent.setup();
  const view = render(dialog({ error: 'An older problem' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.clear(screen.getByLabelText('Board name'));
  await user.type(screen.getByLabelText('Board name'), 'My name');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  view.rerender(dialog({ error: 'This board changed.', initialValue: 'Name from a teammate' }));
  expect(screen.getByRole('alert')).toHaveTextContent('This board changed.');
  expect(screen.getByLabelText('Board name')).toHaveValue('My name');
  expect(onClose).not.toHaveBeenCalled();
});

it('shows a failed delete inside the confirmation dialog', async () => {
  render(
    <ConfirmDialog
      open
      title="Delete board"
      message="Delete it?"
      confirmLabel="Delete board"
      error="This board changed."
      onConfirm={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Delete board' }));
  expect(screen.getByRole('alert')).toHaveTextContent('This board changed.');
});

it('reports failed organization changes instead of announcing success', async () => {
  const organizations = [
    { _id: '1', name: 'Northwind', role: 'owner' },
    { _id: '2', name: 'Contoso', role: 'member' },
  ];
  vi.spyOn(orgApi, 'list').mockResolvedValue({ organizations });
  vi.spyOn(orgApi, 'create').mockRejectedValue(new Error('Invalid document fields'));
  vi.spyOn(orgApi, 'switch').mockRejectedValue(new Error('Cannot reach the server.'));
  render(
    <MemoryRouter>
      <ToastProvider>
        <OrgProvider user={{ activeOrganization: '1' }}>
          <OrgSwitcher />
        </OrgProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  const trigger = await screen.findByRole('button', { name: 'Switch organization workspace' });
  await user.click(trigger);
  await user.click(screen.getByText('New organization'));
  await user.type(screen.getByLabelText('New organization name'), 'Design team');
  await user.click(screen.getByText('Create'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid document fields');
  expect(screen.getByLabelText('New organization name')).toHaveValue('Design team');
  expect(screen.queryByText(/created/)).not.toBeInTheDocument();
  await user.click(screen.getByText('Contoso'));
  expect(await screen.findByText(/Could not switch to Contoso/)).toBeInTheDocument();
  expect(screen.queryByText(/Switched to/)).not.toBeInTheDocument();
  expect(trigger).toHaveTextContent('Northwind');
});
