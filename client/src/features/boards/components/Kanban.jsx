import { useEffect, useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import {
  Calendar,
  ChevronDown,
  GripVertical,
  MessageSquare,
  Pencil,
  Send,
  Tag,
  Trash2,
} from 'lucide-react';
import { boardsApi as api } from '../boards.api';
import { useBoards } from '../hooks/BoardContext';
import { CardComposer } from './CardComposer';
import { CardForm } from './CardForm';
import { TitleForm } from '@/components/common/TitleForm';
import { ConfirmDialog, PromptDialog } from '@/components/common/Modal';
import { useToast } from '@/components/common/ToastContext';
import { dueDateStatus, formatDueDate } from '@/utils/dates';

const priorityBadge = (priority) => {
  const map = {
    low: 'badge-low',
    medium: 'badge-medium',
    high: 'badge-high',
    urgent: 'badge-urgent',
  };
  return `badge ${map[priority] || 'badge-medium'}`;
};

const dueDateBadge = (status) => {
  const map = {
    overdue: 'badge-overdue',
    'due-soon': 'badge-due-soon',
    upcoming: 'badge-upcoming',
  };
  return `badge ${map[status] || ''}`;
};

function relativeTime(dateString) {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function CardComments({ board, columnId, cardId, comments, run, busy, onRequestDelete }) {
  const [text, setText] = useState('');
  return (
    <div className="card-comments">
      <h4 className="card-comments-title">
        <MessageSquare size={13} aria-hidden="true" />
        Comments ({comments.length})
      </h4>
      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((comment) => (
            <li key={comment._id} className="comment-item">
              <p className="comment-text">{comment.text}</p>
              <div className="comment-meta">
                <time className="comment-time" dateTime={comment.createdAt}>
                  {relativeTime(comment.createdAt)}
                </time>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm comment-delete"
                  disabled={busy}
                  aria-label="Delete comment"
                  onClick={() => onRequestDelete(columnId, cardId, comment._id)}
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form
        className="comment-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!text.trim() || busy) return;
          const saved = await run(() =>
            api.addComment(board._id, columnId, cardId, { text: text.trim() }, board.__v),
          );
          if (saved) setText('');
        }}
      >
        <input
          className="comment-input"
          aria-label="Add a comment"
          placeholder="Add a comment…"
          maxLength={1000}
          value={text}
          disabled={busy}
          onChange={(event) => setText(event.target.value)}
        />
        <button className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>
          <Send size={12} aria-hidden="true" />
          Post
        </button>
      </form>
    </div>
  );
}

const DEFAULT_FILTER = { query: '', priority: 'all', due: 'all' };

function matchesFilter(card, filter) {
  const q = filter.query?.trim().toLowerCase();
  if (q) {
    const inTitle = card.title.toLowerCase().includes(q);
    const inDesc = card.description?.toLowerCase().includes(q);
    const inLabels = card.labels?.some((l) => l.toLowerCase().includes(q));
    if (!inTitle && !inDesc && !inLabels) return false;
  }
  if (filter.priority && filter.priority !== 'all' && card.priority !== filter.priority) {
    return false;
  }
  if (filter.due && filter.due !== 'all') {
    if (dueDateStatus(card.dueDate) !== filter.due) return false;
  }
  return true;
}

export function Kanban({ board: currentBoard, readOnly = false, filter = DEFAULT_FILTER }) {
  const { run, busy, error } = useBoards();
  const toast = useToast();
  const [editing, setEditing] = useState(null);
  const [dragBoard, setDragBoard] = useState(null);
  const [renameColumn, setRenameColumn] = useState(null);
  const [confirmDeleteCol, setConfirmDeleteCol] = useState(null);
  const [confirmDeleteCard, setConfirmDeleteCard] = useState(null);
  const [confirmDeleteComment, setConfirmDeleteComment] = useState(null);

  const isFiltered =
    Boolean(filter.query?.trim()) ||
    (filter.priority && filter.priority !== 'all') ||
    (filter.due && filter.due !== 'all');

  useEffect(() => {
    if (
      editing &&
      !currentBoard.columns.some((column) => column.cards.some((card) => card._id === editing.id))
    ) {
      setEditing(null);
    }
  }, [currentBoard, editing]);

  // Auto-sync the editing version when only comments changed — not card content.
  useEffect(() => {
    if (!editing || editing.version === currentBoard.__v) return;
    const card = currentBoard.columns.flatMap((col) => col.cards).find((c) => c._id === editing.id);
    if (!card) return;
    const prev = editing.card;
    if (
      card.title === prev.title &&
      card.description === prev.description &&
      card.priority === prev.priority &&
      card.dueDate === prev.dueDate &&
      JSON.stringify(card.labels) === JSON.stringify(prev.labels)
    ) {
      setEditing({ id: editing.id, card: prev, version: currentBoard.__v });
    }
  }, [currentBoard, editing]);

  // Keep the drag layout and expected version stable until drop/cancel.
  const board = dragBoard || currentBoard;
  const move = (cardId, sourceColumnId, targetColumnId, targetIndex) =>
    run(() =>
      api.moveCard(board._id, cardId, { sourceColumnId, targetColumnId, targetIndex }, board.__v),
    );

  return (
    <>
      <DragDropContext
        onBeforeCapture={() => setDragBoard(currentBoard)}
        onDragEnd={({ draggableId, source, destination }) => {
          setDragBoard(null);
          if (
            !destination ||
            busy ||
            (source.droppableId === destination.droppableId && source.index === destination.index)
          )
            return;
          void move(draggableId, source.droppableId, destination.droppableId, destination.index);
        }}
      >
        <div className="kanban" aria-label="Board columns">
          {board.columns.map((column) => {
            const visibleCards = isFiltered
              ? column.cards.filter((card) => matchesFilter(card, filter))
              : column.cards;

            return (
              <section className="column" key={column._id}>
                <header className="column-header">
                  <h2>
                    <span className="column-accent-dot" aria-hidden="true" />
                    <span className="column-title-text">{column.title}</span>
                    <span className="column-count">{column.cards.length}</span>
                  </h2>
                  <div className="actions">
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm"
                          disabled={busy}
                          aria-label={`Rename column ${column.title}`}
                          title="Rename column"
                          onClick={() => setRenameColumn(column)}
                        >
                          <Pencil size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm"
                          disabled={busy}
                          aria-label={`Delete column ${column.title}`}
                          title="Delete column"
                          onClick={() => setConfirmDeleteCol(column)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </header>

                <Droppable droppableId={column._id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`card-list ${snapshot.isDraggingOver ? 'drag-over' : ''}`}
                    >
                      {visibleCards.length === 0 && !snapshot.isDraggingOver && (
                        <div className="column-empty">
                          {isFiltered ? 'No matching cards' : 'No cards yet'}
                        </div>
                      )}

                      {visibleCards.map((card, index) => {
                        const isEditingCard = editing?.id === card._id;
                        const dueStatus = dueDateStatus(card.dueDate);

                        return (
                          <Draggable
                            key={card._id}
                            draggableId={card._id}
                            index={index}
                            isDragDisabled={editing !== null || readOnly || isFiltered}
                            disableInteractiveElementBlocking
                          >
                            {(drag, dragSnapshot) => (
                              <article
                                className={`task-card ${isEditingCard ? 'is-editing' : ''} ${dragSnapshot.isDragging ? 'is-dragging' : ''}`}
                                data-priority={card.priority}
                                ref={drag.innerRef}
                                {...drag.draggableProps}
                              >
                                <div className="task-card-top">
                                  {/* Keep handle attributes during save so the drag library can restore focus. */}
                                  <button
                                    type="button"
                                    className="drag-handle"
                                    disabled={busy || isFiltered}
                                    {...drag.dragHandleProps}
                                    aria-label={`Drag ${card.title}`}
                                  >
                                    <GripVertical size={13} aria-hidden="true" />
                                    <span>Drag</span>
                                  </button>

                                  {!isEditingCard && !readOnly && (
                                    <div className="task-card-quick-actions">
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        disabled={busy}
                                        onClick={() =>
                                          setEditing({ id: card._id, card, version: board.__v })
                                        }
                                      >
                                        <Pencil size={12} aria-hidden="true" />
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm task-delete-btn"
                                        disabled={busy}
                                        onClick={() =>
                                          setConfirmDeleteCard({
                                            columnId: column._id,
                                            cardId: card._id,
                                            title: card.title,
                                          })
                                        }
                                      >
                                        <Trash2 size={12} aria-hidden="true" />
                                        Delete
                                      </button>
                                    </div>
                                  )}
                                </div>

                                {isEditingCard ? (
                                  <>
                                    <CardForm
                                      card={editing.card}
                                      stale={editing.version !== currentBoard.__v}
                                      busy={busy}
                                      onCancel={() => setEditing(null)}
                                      onSubmit={(input) =>
                                        run(() =>
                                          api.updateCard(
                                            board._id,
                                            column._id,
                                            card._id,
                                            input,
                                            editing.version,
                                          ),
                                        )
                                      }
                                    />
                                    <CardComments
                                      board={currentBoard}
                                      columnId={column._id}
                                      cardId={card._id}
                                      comments={card.comments || []}
                                      run={run}
                                      busy={busy}
                                      onRequestDelete={(colId, cId, commentId) =>
                                        setConfirmDeleteComment({ colId, cardId: cId, commentId })
                                      }
                                    />
                                  </>
                                ) : (
                                  <>
                                    <h3>{card.title}</h3>
                                    {card.description && (
                                      <p className="description">{card.description}</p>
                                    )}
                                    <div className="metadata">
                                      <span className={priorityBadge(card.priority)}>
                                        {card.priority}
                                      </span>
                                      {dueStatus && (
                                        <time
                                          className={dueDateBadge(dueStatus)}
                                          dateTime={card.dueDate}
                                          data-due-status={dueStatus}
                                        >
                                          <Calendar size={11} aria-hidden="true" />
                                          {formatDueDate(card.dueDate)}
                                        </time>
                                      )}
                                      {card.labels.map((label, i) => (
                                        <span className="badge badge-label" key={`${label}-${i}`}>
                                          <Tag size={10} aria-hidden="true" />
                                          {label}
                                        </span>
                                      ))}
                                      {card.comments?.length > 0 && (
                                        <span className="badge badge-comment">
                                          <MessageSquare size={11} aria-hidden="true" />
                                          {card.comments.length}
                                        </span>
                                      )}
                                    </div>
                                    {!readOnly && (
                                      <label className="move-select">
                                        <span>Move to</span>
                                        <div className="native-select-wrap native-select-compact">
                                          <select
                                            aria-label={`Move ${card.title} to column`}
                                            disabled={busy}
                                            value={column._id}
                                            onChange={(event) => {
                                              const target = board.columns.find(
                                                (value) => value._id === event.target.value,
                                              );
                                              if (target)
                                                void move(
                                                  card._id,
                                                  column._id,
                                                  target._id,
                                                  target.cards.length,
                                                );
                                            }}
                                          >
                                            {board.columns.map((value) => (
                                              <option key={value._id} value={value._id}>
                                                {value.title}
                                              </option>
                                            ))}
                                          </select>
                                          <ChevronDown
                                            size={13}
                                            className="native-select-chevron"
                                            aria-hidden="true"
                                          />
                                        </div>
                                      </label>
                                    )}
                                  </>
                                )}
                              </article>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
                {!readOnly && (
                  <CardComposer
                    columnTitle={column.title}
                    busy={busy}
                    onSubmit={(input) =>
                      run(() => api.createCard(board._id, column._id, input, board.__v))
                    }
                  />
                )}
              </section>
            );
          })}
          {!readOnly && (
            <section className="column new-column">
              <h2>New column</h2>
              <TitleForm
                label="Add column"
                maxLength={80}
                busy={busy}
                onSubmit={(title) => run(() => api.createColumn(board._id, { title }, board.__v))}
              />
            </section>
          )}
        </div>
      </DragDropContext>

      <PromptDialog
        open={Boolean(renameColumn)}
        title="Rename column"
        label="Column name"
        initialValue={renameColumn?.title || ''}
        maxLength={80}
        submitLabel="Save name"
        busy={busy}
        error={error}
        onSubmit={async (title) => {
          const ok = await run(() =>
            api.updateColumn(board._id, renameColumn._id, { title }, board.__v),
          );
          if (ok) toast.success('Column renamed');
          return Boolean(ok);
        }}
        onClose={() => setRenameColumn(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteCol)}
        title="Delete column"
        message={
          confirmDeleteCol
            ? `Delete "${confirmDeleteCol.title}" and all ${confirmDeleteCol.cards.length} cards inside it?`
            : ''
        }
        confirmLabel="Delete column"
        busy={busy}
        onConfirm={async () => {
          const col = confirmDeleteCol;
          setConfirmDeleteCol(null);
          const ok = await run(() => api.deleteColumn(board._id, col._id, board.__v));
          if (ok) toast.info(`Deleted column "${col.title}"`);
        }}
        onClose={() => setConfirmDeleteCol(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteCard)}
        title="Delete card"
        message={confirmDeleteCard ? `Delete "${confirmDeleteCard.title}" from this column?` : ''}
        confirmLabel="Delete card"
        busy={busy}
        onConfirm={async () => {
          const target = confirmDeleteCard;
          setConfirmDeleteCard(null);
          const ok = await run(() =>
            api.deleteCard(board._id, target.columnId, target.cardId, board.__v),
          );
          if (ok) toast.info(`Deleted "${target.title}"`);
        }}
        onClose={() => setConfirmDeleteCard(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteComment)}
        title="Delete comment"
        message="Delete this comment permanently?"
        confirmLabel="Delete comment"
        busy={busy}
        onConfirm={async () => {
          const target = confirmDeleteComment;
          setConfirmDeleteComment(null);
          await run(() =>
            api.deleteComment(board._id, target.colId, target.cardId, target.commentId, board.__v),
          );
        }}
        onClose={() => setConfirmDeleteComment(null)}
      />
    </>
  );
}
