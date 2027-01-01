import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Edit3,
  Eye,
  FileText,
  Filter,
  FilterX,
  Pencil,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { boardsApi as api } from '@/features/boards/boards.api';
import { useBoards } from '@/features/boards/hooks/BoardContext';
import { Kanban } from '@/features/boards/components/Kanban';
import { ShareBoard } from '@/features/boards/components/ShareBoard';
import { ConfirmDialog, PromptDialog } from '@/components/common/Modal';
import { CustomSelect } from '@/components/common/CustomSelect';
import { useToast } from '@/components/common/ToastContext';
import { priorities } from '@shared/constants';

const PRIORITY_OPTIONS = [
  { id: 'all', label: 'All priorities' },
  ...priorities.map((p) => ({
    id: p,
    label: p[0].toUpperCase() + p.slice(1),
    dot: p,
  })),
];

const DUE_OPTIONS = [
  { id: 'all', label: 'Any due date' },
  { id: 'overdue', label: 'Overdue', dot: 'urgent' },
  { id: 'due-soon', label: 'Due soon', dot: 'medium' },
];

function RoleBadge({ role }) {
  if (!role) return null;
  const Icon = role === 'owner' ? Shield : role === 'editor' ? Edit3 : Eye;
  const label = role === 'owner' ? 'Owner' : role === 'editor' ? 'Editor' : 'Viewer';
  return (
    <span className="badge badge-role">
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  );
}

export default function BoardPage() {
  const { boardId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { board, boardRole, loadingBoard, busy, error, run, selectBoard } = useBoards();

  const [renameOpen, setRenameOpen] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [dueFilter, setDueFilter] = useState('all');

  const canEdit = boardRole === 'owner' || boardRole === 'editor';
  const isOwner = boardRole === 'owner';

  useEffect(() => {
    selectBoard(boardId ?? null);
    setSearch('');
    setPriorityFilter('all');
    setDueFilter('all');
    return () => selectBoard(null);
  }, [boardId, selectBoard]);

  const cardTotals = useMemo(() => {
    if (!board?.columns) return { total: 0, columns: 0 };
    return {
      columns: board.columns.length,
      total: board.columns.reduce((sum, col) => sum + (col.cards?.length || 0), 0),
    };
  }, [board]);

  const hasActiveFilter = Boolean(search.trim()) || priorityFilter !== 'all' || dueFilter !== 'all';

  if (loadingBoard)
    return (
      <main id="main-content" tabIndex={-1} className="board-page" role="status" aria-busy="true">
        <div className="skeleton skeleton-title" style={{ width: '110px', height: '16px' }} />
        <div style={{ marginTop: '20px' }}>
          <div className="skeleton skeleton-title" style={{ width: '280px' }} />
          <div className="skeleton skeleton-text" style={{ width: '36%', marginTop: '8px' }} />
        </div>
        <div className="board-skeleton-lanes">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton board-skeleton-lane" />
          ))}
        </div>
      </main>
    );

  if (!board || board._id !== boardId)
    return (
      <main id="main-content" tabIndex={-1} className="page">
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">
            <AlertCircle size={28} />
          </div>
          <h3>Board unavailable</h3>
          <p>
            The board could not be opened. It may have been deleted or belong to another account.
          </p>
          <Link to="/boards" className="btn btn-primary">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to boards
          </Link>
        </div>
      </main>
    );

  return (
    <main id="main-content" tabIndex={-1} className="board-page">
      <div className="board-header-shell">
        <div className="board-breadcrumb-row">
          <Link to="/boards" className="back-link">
            <ArrowLeft size={14} aria-hidden="true" />
            All boards
          </Link>
          <div className="board-meta-strip">
            <RoleBadge role={boardRole} />
            <span className="meta-chip mono">
              {cardTotals.columns} {cardTotals.columns === 1 ? 'col' : 'cols'} · {cardTotals.total}{' '}
              {cardTotals.total === 1 ? 'card' : 'cards'}
            </span>
          </div>
        </div>

        <div className="board-heading">
          <div className="board-heading-copy">
            <h1>{board.title}</h1>
            {board.description && <p className="board-description">{board.description}</p>}
          </div>

          <div className="actions">
            <ShareBoard board={board} boardRole={boardRole} busy={busy} />
            {canEdit && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy}
                  onClick={() => setRenameOpen(true)}
                >
                  <Pencil size={13} aria-hidden="true" />
                  Rename
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy}
                  onClick={() => setDescOpen(true)}
                >
                  <FileText size={13} aria-hidden="true" />
                  Description
                </button>
              </>
            )}
            {isOwner && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busy}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={13} aria-hidden="true" />
                Delete
              </button>
            )}
          </div>
        </div>

        <div className="board-toolbar">
          <div className="board-filter-controls">
            <div className="search-field search-field-sm">
              <Search size={14} className="search-field-icon" aria-hidden="true" />
              <input
                type="search"
                aria-label="Filter cards"
                placeholder="Filter cards or labels…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="search-field-clear"
                  aria-label="Clear card filter"
                  onClick={() => setSearch('')}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>

            <CustomSelect
              size="sm"
              label="Filter by priority"
              value={priorityFilter}
              onChange={setPriorityFilter}
              options={PRIORITY_OPTIONS}
              icon={<Filter size={13} />}
            />

            <CustomSelect
              size="sm"
              label="Filter by due status"
              value={dueFilter}
              onChange={setDueFilter}
              options={DUE_OPTIONS}
              icon={<Calendar size={13} />}
            />

            {hasActiveFilter && (
              <button
                type="button"
                className="btn filter-reset-btn"
                onClick={() => {
                  setSearch('');
                  setPriorityFilter('all');
                  setDueFilter('all');
                }}
              >
                <FilterX size={14} aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          <div className="board-toolbar-status">
            {busy ? (
              <span className="saving-pill" role="status">
                <span className="spinner spinner-sm" aria-hidden="true" />
                Saving changes…
              </span>
            ) : (
              <p className="board-hint">
                {!canEdit
                  ? 'View-only access enabled.'
                  : hasActiveFilter
                    ? 'Clear filters to reorder cards by drag-and-drop.'
                    : 'Drag handle or Move menu · Space + arrows for keyboard.'}
              </p>
            )}
          </div>
        </div>
      </div>

      <Kanban
        key={board._id}
        board={board}
        readOnly={!canEdit}
        filter={{ query: search, priority: priorityFilter, due: dueFilter }}
      />

      <PromptDialog
        open={renameOpen}
        title="Rename board"
        label="Board name"
        initialValue={board.title}
        maxLength={120}
        submitLabel="Save name"
        busy={busy}
        error={error}
        onSubmit={async (title) => {
          const ok = await run(() => api.updateBoard(board._id, { title }, board.__v));
          if (ok) toast.success('Board renamed');
          return Boolean(ok);
        }}
        onClose={() => setRenameOpen(false)}
      />

      <PromptDialog
        open={descOpen}
        title="Board description"
        label="Description"
        initialValue={board.description || ''}
        placeholder="Describe goals, sprint scope, or team conventions…"
        multiline
        allowEmpty
        maxLength={2000}
        submitLabel="Save description"
        busy={busy}
        error={error}
        onSubmit={async (description) => {
          const ok = await run(() => api.updateBoard(board._id, { description }, board.__v));
          if (ok) toast.success('Board description updated');
          return Boolean(ok);
        }}
        onClose={() => setDescOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete board"
        message={`Delete "${board.title}" along with all columns, cards, and comments? This cannot be undone.`}
        confirmLabel="Delete board"
        busy={busy}
        error={error}
        onConfirm={async () => {
          const result = await run(async () => {
            await api.deleteBoard(board._id, board.__v);
            selectBoard(null);
            return true;
          });
          if (result) {
            setDeleteOpen(false);
            toast.info(`Deleted "${board.title}"`);
            navigate('/boards');
          }
        }}
        onClose={() => setDeleteOpen(false)}
      />
    </main>
  );
}
