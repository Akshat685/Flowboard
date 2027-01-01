import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/common/ToastContext';
import { boardsApi as api } from '@/features/boards/boards.api';
import { ShareBoard } from '@/features/boards/components/ShareBoard';
import { BoardProvider, useBoards } from '@/features/boards/hooks/BoardContext';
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
const boardId = '507f1f77bcf86cd799439012';
const version = (__v) => ({ _id: boardId, title: `Version ${__v}`, columns: [], __v });
let boards;
function Probe() {
  boards = useBoards();
  return <p>{boards.board?.title ?? 'No board'}</p>;
}
const notify = (notice) => act(async () => transport.handlers['boards:changed'](notice));
async function openBoard() {
  const list = vi.spyOn(api, 'boards').mockResolvedValue({ boards: [] });
  const load = vi.spyOn(api, 'board').mockResolvedValue({ board: version(3), role: 'owner' });
  render(
    <BoardProvider>
      <Probe />
    </BoardProvider>,
  );
  await act(async () => boards.selectBoard(boardId));
  expect(screen.getByText('Version 3')).toBeInTheDocument();
  list.mockClear();
  load.mockClear();
  return { list, load };
}

it('uses the board a save returns and ignores the live notice about that same save', async () => {
  const { list, load } = await openBoard();
  await act(async () => boards.run(async () => ({ board: version(4) })));
  await notify({ boardId, version: 4 });
  expect(screen.getByText('Version 4')).toBeInTheDocument();
  expect(boards.boardRole).toBe('owner');
  expect(load).not.toHaveBeenCalled();
  expect(list).toHaveBeenCalledOnce();
});

it('still loads changes from other people, including ones that arrive during a save', async () => {
  const { load } = await openBoard();
  load.mockResolvedValue({ board: version(5), role: 'owner' });
  let finish;
  let saving;
  await act(async () => {
    saving = boards.run(() => new Promise((resolve) => (finish = resolve)));
  });
  await notify({ boardId, version: 4 });
  await notify({ boardId, version: 5 });
  expect(load).not.toHaveBeenCalled();
  await act(async () => {
    finish({ board: version(4) });
    await saving;
  });
  expect(load).toHaveBeenCalledOnce();
  expect(screen.getByText('Version 5')).toBeInTheDocument();
  load.mockResolvedValue({ board: version(6), role: 'viewer' });
  await notify({ boardId, version: 6 });
  expect(screen.getByText('Version 6')).toBeInTheDocument();
  expect(boards.boardRole).toBe('viewer');
});

it('reloads the board after a failed save and when a deletion notice has no version', async () => {
  const { load } = await openBoard();
  await act(async () => boards.run(() => Promise.reject(new Error('This board changed.'))));
  expect(load).toHaveBeenCalledOnce();
  load.mockRejectedValue(Object.assign(new Error('Board not found'), { status: 404 }));
  await notify({ boardId });
  expect(load).toHaveBeenCalledTimes(2);
  expect(screen.getByText('No board')).toBeInTheDocument();
});

it('keeps focus in the share dialog while an email address is typed', async () => {
  vi.spyOn(api, 'listMembers').mockResolvedValue({ members: [] });
  render(
    <ToastProvider>
      <ShareBoard board={version(1)} boardRole="owner" busy={false} />
    </ToastProvider>,
  );
  const user = userEvent.setup();
  const share = screen.getByRole('button', { name: 'Share' });
  await user.click(share);
  const field = screen.getByLabelText('Collaborator email');
  await user.type(field, 'sam@example.com');
  expect(field).toHaveValue('sam@example.com');
  expect(field).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByLabelText('Collaborator email')).not.toBeInTheDocument();
  expect(share).toHaveFocus();
});
