import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BoardProvider } from '@/features/boards/hooks/BoardContext';
import { ToastProvider, useToast } from '@/components/common/ToastContext';
import { Modal } from '@/components/common/Modal';
import { CustomSelect } from '@/components/common/CustomSelect';
import { Kanban } from '@/features/boards/components/Kanban';
import BoardPage from '@/pages/BoardPage';
import { boardsApi as api } from '@/features/boards/boards.api';

vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), disconnect: vi.fn() }) }));

const board = {
  _id: '507f1f77bcf86cd799439012',
  owner: '507f1f77bcf86cd799439011',
  title: 'Launch Roadmap',
  description: 'Core tasks',
  createdAt: '2026-09-15T00:00:00.000Z',
  updatedAt: '2026-09-15T00:00:00.000Z',
  __v: 2,
  columns: [
    {
      _id: '507f1f77bcf86cd799439013',
      title: 'To do',
      cards: [
        {
          _id: '507f1f77bcf86cd799439014',
          title: 'Audit accessibility',
          description: 'Verify contrast and keyboard focus',
          priority: 'urgent',
          labels: ['a11y'],
          dueDate: null,
          comments: [],
        },
        {
          _id: '507f1f77bcf86cd799439015',
          title: 'Polish icons',
          description: 'Replace raw emojis',
          priority: 'low',
          labels: ['ui'],
          dueDate: null,
          comments: [],
        },
      ],
    },
  ],
};

describe('Redesigned UI components and interactions', () => {
  it('renames and deletes a column via accessible dialogs instead of native prompts', async () => {
    vi.spyOn(api, 'boards').mockResolvedValue({ boards: [board] });
    const updateCol = vi.spyOn(api, 'updateColumn').mockResolvedValue({ board });
    const deleteCol = vi.spyOn(api, 'deleteColumn').mockResolvedValue({ board });
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <BoardProvider>
          <Kanban board={board} />
        </BoardProvider>
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Rename column To do' }));
    const input = screen.getByLabelText('Column name');
    await user.clear(input);
    await user.type(input, 'Backlog');
    await user.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() =>
      expect(updateCol).toHaveBeenCalledWith(
        board._id,
        board.columns[0]._id,
        { title: 'Backlog' },
        board.__v,
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Delete column To do' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Delete "To do"');
    await user.click(screen.getByRole('button', { name: 'Delete column' }));
    await waitFor(() =>
      expect(deleteCol).toHaveBeenCalledWith(board._id, board.columns[0]._id, board.__v),
    );
  });

  it('filters cards on BoardPage by query and priority', async () => {
    vi.spyOn(api, 'boards').mockResolvedValue({ boards: [board] });
    vi.spyOn(api, 'board').mockResolvedValue({ board, role: 'owner' });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={[`/boards/${board._id}`]}>
        <ToastProvider>
          <BoardProvider>
            <Routes>
              <Route path="/boards/:boardId" element={<BoardPage />} />
            </Routes>
          </BoardProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Launch Roadmap' });
    expect(screen.getByText('Audit accessibility')).toBeInTheDocument();
    expect(screen.getByText('Polish icons')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Filter cards'), 'a11y');
    expect(screen.getByText('Audit accessibility')).toBeInTheDocument();
    expect(screen.queryByText('Polish icons')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Polish icons')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Filter by priority' }));
    await user.click(screen.getByRole('option', { name: 'Low' }));
    expect(screen.queryByText('Audit accessibility')).not.toBeInTheDocument();
    expect(screen.getByText('Polish icons')).toBeInTheDocument();
  });

  it('supports keyboard navigation in CustomSelect', async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(
      <CustomSelect
        label="Template"
        value="a"
        onChange={handleChange}
        options={[
          { id: 'a', label: 'Alpha', columns: ['One'] },
          { id: 'b', label: 'Beta', columns: ['Two'] },
        ]}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Template' });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}');
    expect(handleChange).toHaveBeenCalledWith('b');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('Escape closes an open CustomSelect without closing its parent Modal', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <Modal open title="Share board" onClose={onClose}>
        <CustomSelect
          portal
          label="Role"
          value="editor"
          onChange={vi.fn()}
          options={[
            { id: 'editor', label: 'Editor' },
            { id: 'viewer', label: 'Viewer' },
          ]}
        />
      </Modal>,
    );

    await user.click(screen.getByRole('button', { name: 'Role' }));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('displays and dismisses toast notifications', async () => {
    const user = userEvent.setup();
    function Trigger() {
      const toast = useToast();
      return (
        <button type="button" onClick={() => toast.success('Board saved cleanly')}>
          Trigger
        </button>
      );
    }
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Trigger' }));
    expect(screen.getByRole('status')).toHaveTextContent('Board saved cleanly');
    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
