import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Clock,
  Kanban as KanbanIcon,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { boardsApi as api } from '@/features/boards/boards.api';
import { useBoards } from '@/features/boards/hooks/BoardContext';
import { useOrg } from '@/features/organizations/hooks/OrgContext';
import { boardTemplates } from '@shared/constants';
import { TitleForm } from '@/components/common/TitleForm';
import { CustomSelect } from '@/components/common/CustomSelect';
import { useToast } from '@/components/common/ToastContext';
import { useGsapEntrance } from '@/utils/motion';

function formatRelative(dateInput) {
  if (!dateInput) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000));
  if (diffSec < 60) return 'Updated just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `Updated ${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `Updated ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `Updated ${days}d ago`;
  return `Updated ${new Date(dateInput).toLocaleDateString()}`;
}

export default function BoardsPage() {
  const { boards, page, pages, total, changePage, loadingList, busy, run } = useBoards();
  const { activeOrg } = useOrg();
  const toast = useToast();
  const navigate = useNavigate();
  const [template, setTemplate] = useState('kanban');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const gridRef = useRef(null);

  const selectedTemplate = useMemo(
    () => boardTemplates.find((t) => t.id === template) || boardTemplates[0],
    [template],
  );

  const filteredBoards = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return boards;
    return boards.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        (b.description && b.description.toLowerCase().includes(q)),
    );
  }, [boards, query]);

  useGsapEntrance(gridRef, '.board-tile', `${loadingList}-${page}-${viewMode}`, {
    y: 12,
    stagger: 0.04,
    duration: 0.36,
  });

  const boardCount = total || boards.length;
  const canCreate = activeOrg?.role !== 'viewer';

  return (
    <main id="main-content" tabIndex={-1} className="page boards-page">
      <header className="workspace-hero">
        <div className="workspace-hero-copy">
          <div className="workspace-eyebrow-row">
            <span className="eyebrow">{activeOrg ? activeOrg.name : 'PERSONAL WORKSPACE'}</span>
            {activeOrg && (
              <span className="badge badge-label">
                <Building2 size={11} aria-hidden="true" />
                {activeOrg.role}
              </span>
            )}
          </div>
          <h1>{activeOrg ? `${activeOrg.name} boards` : 'Your project boards'}</h1>
          <p className="muted">
            Create structured Kanban boards, customize columns, and move work forward in real time.
          </p>
        </div>

        <div className="workspace-hero-meta">
          <div className="stat-pill">
            <span className="stat-pill-value">{loadingList ? '—' : boardCount}</span>
            <span className="stat-pill-label">{boardCount === 1 ? 'Board' : 'Boards'}</span>
          </div>
          {activeOrg && (
            <Link to="/organizations/settings" className="btn btn-secondary btn-sm">
              <Settings size={14} aria-hidden="true" />
              Manage team
            </Link>
          )}
        </div>
      </header>

      {canCreate ? (
        <section className="create-studio" aria-label="Create a new board">
          <div className="create-studio-header">
            <div className="create-studio-title">
              <Sparkles size={15} className="create-studio-icon" aria-hidden="true" />
              <span>Start a new board</span>
            </div>
            <div className="template-preview-pills" aria-label="Selected template columns">
              {selectedTemplate.columns.map((col, idx) => (
                <span key={col} className="template-col-pill">
                  <span className="template-col-step">{idx + 1}</span>
                  {col}
                </span>
              ))}
            </div>
          </div>

          <div className="board-create">
            <div className="template-select">
              <span className="template-select-label">Template</span>
              <CustomSelect
                disabled={busy}
                value={template}
                onChange={(val) => setTemplate(val)}
                options={boardTemplates}
                label="Board template"
              />
            </div>
            <TitleForm
              label="Create board"
              placeholder="Name your board (e.g., Q4 Product Launch)"
              busy={busy}
              onSubmit={async (title) => {
                const result = await run(() => api.createBoard({ title, template }));
                if (result) {
                  toast.success(`Created "${result.board.title}"`);
                  navigate(`/boards/${result.board._id}`);
                }
                return result;
              }}
            />
          </div>
          {activeOrg && (
            <p className="create-studio-note muted">
              Everyone in {activeOrg.name} can open boards you create here. For a private board,
              switch to Personal.
            </p>
          )}
        </section>
      ) : (
        <p className="create-studio muted">
          You are a viewer in {activeOrg.name}, so you cannot create boards here. Switch to Personal
          in the workspace menu to create your own.
        </p>
      )}

      {(boards.length > 0 || query) && !loadingList && (
        <div className="boards-toolbar">
          <div className="search-field">
            <Search size={15} className="search-field-icon" aria-hidden="true" />
            <input
              type="search"
              aria-label="Filter boards"
              placeholder="Filter boards by title or description…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="search-field-clear"
                aria-label="Clear filter"
                onClick={() => setQuery('')}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="boards-toolbar-right">
            <span className="boards-count-hint">
              Showing {filteredBoards.length} of {boards.length}
            </span>
            <div className="view-toggle" role="group" aria-label="Board layout">
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
              >
                <List size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {loadingList ? (
        <div className="board-grid" aria-busy="true" aria-label="Loading boards">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton skeleton-card" />
          ))}
        </div>
      ) : (
        <div ref={gridRef} className={viewMode === 'list' ? 'board-list' : 'board-grid'}>
          {filteredBoards.map((board) => (
            <Link className="board-tile" key={board._id} to={`/boards/${board._id}`}>
              <div className="board-tile-body">
                <div className="board-tile-top">
                  <span className="board-tile-kind">
                    <KanbanIcon size={13} aria-hidden="true" />
                    BOARD
                  </span>
                  {board.updatedAt && (
                    <span className="board-tile-time">
                      <Clock size={12} aria-hidden="true" />
                      {formatRelative(board.updatedAt)}
                    </span>
                  )}
                </div>
                <h2>{board.title}</h2>
                <p>
                  {board.description || 'Open board to organize columns, cards, and timelines.'}
                </p>
              </div>
              <span className="board-tile-cta">
                Open board
                <ArrowRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}

          {boards.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <div className="empty-state-icon" aria-hidden="true">
                <KanbanIcon size={28} />
              </div>
              <h3>No boards yet</h3>
              <p>
                {activeOrg
                  ? `${activeOrg.name} has no boards yet. Find your own boards under Personal in the workspace menu.`
                  : 'Choose a workflow template above and enter a board name to spin up your first Kanban workspace.'}
              </p>
            </div>
          )}

          {boards.length > 0 && filteredBoards.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <div className="empty-state-icon" aria-hidden="true">
                <Search size={26} />
              </div>
              <h3>No matching boards</h3>
              <p>No boards matched &ldquo;{query}&rdquo; on this page.</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setQuery('')}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Clear search</span>
              </button>
            </div>
          )}
        </div>
      )}

      {pages > 1 && (
        <nav className="pagination" aria-label="Board pages">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={loadingList || page <= 1}
            onClick={() => changePage(page - 1)}
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Previous
          </button>
          <span aria-live="polite" className="pagination-status">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={loadingList || page >= pages}
            onClick={() => changePage(page + 1)}
          >
            Next
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </nav>
      )}
    </main>
  );
}
