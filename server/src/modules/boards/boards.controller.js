import { authenticatedUser } from '../../middleware/auth.middleware.js';
import { AppError } from '../../errors/AppError.js';
import {
  boardListInput,
  boardInput,
  columnInput,
  cardInput,
  commentInput,
  versionInput,
  withVersion,
  moveInput,
} from './boards.validation.js';
import { boardService, findColumn, findCard } from './boards.service.js';
import {
  listBoardMembers,
  addBoardMember,
  changeMemberRole,
  removeBoardMember,
} from './members.service.js';
import { getActiveMembership } from '../organizations/organizations.service.js';

function loadedBoard(req) {
  if (!req.board) throw new AppError(404, 'Board not found');
  return req.board;
}

/** Require at least editor role for write operations */
function requireEditor(req) {
  if (req.boardRole === 'viewer') {
    throw new AppError(403, 'Viewers cannot modify this board');
  }
}

/** Require owner role */
function requireOwner(req) {
  if (req.boardRole !== 'owner') {
    throw new AppError(403, 'Only the board owner can perform this action');
  }
}

export function boardController(io) {
  const service = boardService(io);
  return {
    list: async (req, res) => {
      const user = authenticatedUser(req);
      const query = boardListInput.parse(req.query);
      const active = await getActiveMembership(user);
      res.json(await service.list(user._id, query, active?.organization));
    },
    create: async (req, res) => {
      const user = authenticatedUser(req);
      const input = boardInput.parse(req.body);
      const active = await getActiveMembership(user);
      if (active?.role === 'viewer')
        throw new AppError(403, 'Viewers cannot create boards in this organization');
      const board = await service.create(user._id, input, active?.organization);
      res.status(201).json({ board });
    },

    /**
     * Load a board the user has access to (owner, editor, or viewer).
     * Sets req.board and req.boardRole for downstream handlers.
     */
    loadAccessible: async (req, _res, next) => {
      const { board, role } = await service.findAccessible(
        authenticatedUser(req)._id,
        req.params.boardId,
      );
      req.board = board;
      req.boardRole = role;
      next();
    },

    get: (req, res) => {
      const board = loadedBoard(req);
      res.json({ board, role: req.boardRole });
    },
    update: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(boardInput.partial()).parse(req.body);
      res.json({ board: await service.update(loadedBoard(req), input, version) });
    },
    remove: async (req, res) => {
      requireOwner(req);
      const { version } = versionInput.parse(req.body);
      await service.remove(loadedBoard(req), version);
      res.status(204).end();
    },

    // --- Columns ---
    columns: (req, res) => {
      res.json({ columns: loadedBoard(req).columns });
    },
    column: (req, res) => {
      res.json({ column: findColumn(loadedBoard(req), req.params.columnId) });
    },
    createColumn: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(columnInput).parse(req.body);
      res.status(201).json({ board: await service.createColumn(loadedBoard(req), input, version) });
    },
    updateColumn: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(columnInput).parse(req.body);
      res.json({
        board: await service.updateColumn(loadedBoard(req), req.params.columnId, input, version),
      });
    },
    deleteColumn: async (req, res) => {
      requireEditor(req);
      const { version } = versionInput.parse(req.body);
      res.json({
        board: await service.deleteColumn(loadedBoard(req), req.params.columnId, version),
      });
    },

    // --- Cards ---
    cards: (req, res) => {
      res.json({ cards: findColumn(loadedBoard(req), req.params.columnId).cards });
    },
    card: (req, res) => {
      res.json({
        card: findCard(findColumn(loadedBoard(req), req.params.columnId), req.params.cardId),
      });
    },
    createCard: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(cardInput).parse(req.body);
      res.status(201).json({
        board: await service.createCard(loadedBoard(req), req.params.columnId, input, version),
      });
    },
    updateCard: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(cardInput.partial()).parse(req.body);
      res.json({
        board: await service.updateCard(
          loadedBoard(req),
          req.params.columnId,
          req.params.cardId,
          input,
          version,
        ),
      });
    },
    deleteCard: async (req, res) => {
      requireEditor(req);
      const { version } = versionInput.parse(req.body);
      res.json({
        board: await service.deleteCard(
          loadedBoard(req),
          req.params.columnId,
          req.params.cardId,
          version,
        ),
      });
    },
    moveCard: async (req, res) => {
      requireEditor(req);
      const input = moveInput.parse(req.body);
      res.json({ board: await service.moveCard(loadedBoard(req), req.params.cardId, input) });
    },
    addComment: async (req, res) => {
      requireEditor(req);
      const { version, ...input } = withVersion(commentInput).parse(req.body);
      res.status(201).json({
        board: await service.addComment(
          loadedBoard(req),
          req.params.columnId,
          req.params.cardId,
          input,
          version,
        ),
      });
    },
    deleteComment: async (req, res) => {
      requireEditor(req);
      const { version } = versionInput.parse(req.body);
      res.json({
        board: await service.deleteComment(
          loadedBoard(req),
          req.params.columnId,
          req.params.cardId,
          req.params.commentId,
          version,
        ),
      });
    },

    // --- Members ---
    listMembers: async (req, res) => {
      const members = await listBoardMembers(loadedBoard(req)._id);
      res.json({ members });
    },
    addMember: async (req, res) => {
      const { email, role } = req.body;
      if (!email || !role) throw new AppError(400, 'Email and role are required');
      const member = await addBoardMember(loadedBoard(req)._id, req.boardRole, email, role);
      res.status(201).json({ member });
    },
    changeMember: async (req, res) => {
      const { role } = req.body;
      if (!role) throw new AppError(400, 'Role is required');
      await changeMemberRole(loadedBoard(req)._id, req.boardRole, req.params.memberId, role);
      res.json({ success: true });
    },
    removeMember: async (req, res) => {
      await removeBoardMember(loadedBoard(req)._id, req.boardRole, req.params.memberId);
      res.status(204).end();
    },
  };
}
