import { Board } from './boards.model.js';
import { boardTemplates } from '@flowboard/shared/constants';
import { objectId } from './boards.validation.js';
import { AppError } from '../../errors/AppError.js';
import {
  createOwnerMembership,
  ensureOwnerMembership,
  getUserBoardIds,
  getUserBoardRole,
  removeAllMemberships,
} from './members.service.js';
export function findColumn(board, id) {
  const found = board.columns.id(objectId.parse(id));
  if (!found) throw new AppError(404, 'Column not found');
  return found;
}
export function findCard(column, id) {
  const found = column.cards.id(objectId.parse(id));
  if (!found) throw new AppError(404, 'Card not found');
  return found;
}
export function findComment(card, id) {
  const found = card.comments.id(objectId.parse(id));
  if (!found) throw new AppError(404, 'Comment not found');
  return found;
}
function checkVersion(board, version) {
  if (board.__v !== version)
    throw new AppError(409, 'This board changed. Reload it and retry your action.');
}
export function boardService(io) {
  const notify = async (board, { deleted = false } = {}) => {
    // The version lets a tab ignore notices about changes it already has.
    const notice = { boardId: board._id.toString(), ...(deleted ? {} : { version: board.__v }) };
    // Notify the owner
    io.to(`user:${board.owner}`).emit('boards:changed', notice);
    // Also notify all members (their user rooms)
    const { listBoardMembers } = await import('./members.service.js');
    try {
      const members = await listBoardMembers(board._id);
      for (const member of members) {
        if (member.userId !== board.owner.toString()) {
          io.to(`user:${member.userId}`).emit('boards:changed', notice);
        }
      }
    } catch {
      // Non-critical: members table might not be populated for legacy boards
    }
  };
  const save = async (board) => {
    await board.save();
    await notify(board);
    return board;
  };
  return {
    async list(userId, { page, limit }, organizationId) {
      // Boards the user is a member of, plus boards they own from before sharing existed
      const boardIds = await getUserBoardIds(userId);
      const filter = { $or: [{ _id: { $in: boardIds } }, { owner: userId }] };
      // If an active org is set, only show boards belonging to that org
      if (organizationId) {
        filter.organization = organizationId;
      }
      const total = await Board.countDocuments(filter);
      const pages = Math.max(1, Math.ceil(total / limit));
      const currentPage = Math.min(page, pages);
      const boards = await Board.find(filter)
        .select('-columns')
        .sort({ updatedAt: -1, _id: -1 })
        .skip((currentPage - 1) * limit)
        .limit(limit)
        .lean();
      return { boards, page: currentPage, pages, total };
    },
    async create(owner, input, organizationId) {
      const { template: templateId, ...fields } = input;
      const template = boardTemplates.find((t) => t.id === templateId) || boardTemplates[0];
      const board = await Board.create({
        ...fields,
        owner,
        organization: organizationId || null,
        columns: template.columns.map((title) => ({ title })),
      });
      // Automatically create an owner membership entry
      await createOwnerMembership(board._id, owner);
      await notify(board);
      return board;
    },
    /**
     * Find a board the user has access to (any role).
     * Returns { board, role } so the controller can enforce permission checks.
     */
    async findAccessible(userId, id) {
      const boardId = objectId.parse(id);
      let role = await getUserBoardRole(boardId, userId);
      if (!role) {
        // Owners of boards created before sharing existed have no membership entry yet.
        if (!(await Board.exists({ _id: boardId, owner: userId })))
          throw new AppError(404, 'Board not found');
        await ensureOwnerMembership(boardId, userId);
        role = 'owner';
      }
      const board = await Board.findById(boardId);
      if (!board) throw new AppError(404, 'Board not found');
      return { board, role };
    },
    async update(board, input, version) {
      checkVersion(board, version);
      Object.assign(board, input);
      return save(board);
    },
    async remove(board, version) {
      checkVersion(board, version);
      const result = await Board.deleteOne({ _id: board._id, __v: version });
      if (!result.deletedCount)
        throw new AppError(409, 'This board changed. Reload it and retry your action.');
      await removeAllMemberships(board._id);
      await notify(board, { deleted: true });
    },
    async createColumn(board, input, version) {
      checkVersion(board, version);
      board.columns.push(input);
      return save(board);
    },
    async updateColumn(board, id, input, version) {
      checkVersion(board, version);
      Object.assign(findColumn(board, id), input);
      return save(board);
    },
    async deleteColumn(board, id, version) {
      checkVersion(board, version);
      findColumn(board, id).deleteOne();
      return save(board);
    },
    async createCard(board, columnId, input, version) {
      checkVersion(board, version);
      findColumn(board, columnId).cards.push(input);
      return save(board);
    },
    async updateCard(board, columnId, cardId, input, version) {
      checkVersion(board, version);
      Object.assign(findCard(findColumn(board, columnId), cardId), input);
      return save(board);
    },
    async deleteCard(board, columnId, cardId, version) {
      checkVersion(board, version);
      findCard(findColumn(board, columnId), cardId).deleteOne();
      return save(board);
    },
    async moveCard(board, cardId, input) {
      checkVersion(board, input.version);
      const source = findColumn(board, input.sourceColumnId);
      const target = findColumn(board, input.targetColumnId);
      const moving = findCard(source, cardId);
      const data = moving.toObject(); // Preserve ID, metadata and creation timestamp.
      moving.deleteOne();
      if (input.targetIndex > target.cards.length)
        throw new AppError(400, 'Destination index is out of range');
      target.cards.splice(input.targetIndex, 0, data);
      // Removing and inserting the card commit atomically in one document save.
      return save(board);
    },
    async addComment(board, columnId, cardId, input, version) {
      checkVersion(board, version);
      findCard(findColumn(board, columnId), cardId).comments.push(input);
      return save(board);
    },
    async deleteComment(board, columnId, cardId, commentId, version) {
      checkVersion(board, version);
      findComment(findCard(findColumn(board, columnId), cardId), commentId).deleteOne();
      return save(board);
    },
  };
}
