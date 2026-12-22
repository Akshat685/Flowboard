import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { boardController } from './boards.controller.js';

export function boardRoutes(io) {
  const router = Router();
  const controller = boardController(io);

  router.use(requireAuth);
  router.get('/', controller.list);
  router.post('/', controller.create);

  // Every nested operation loads a board the user has access to (owner/editor/viewer).
  router.use('/:boardId', controller.loadAccessible);

  router.get('/:boardId', controller.get);
  router.patch('/:boardId', controller.update);
  router.delete('/:boardId', controller.remove);

  // --- Members ---
  router.get('/:boardId/members', controller.listMembers);
  router.post('/:boardId/members', controller.addMember);
  router.patch('/:boardId/members/:memberId', controller.changeMember);
  router.delete('/:boardId/members/:memberId', controller.removeMember);

  // --- Columns ---
  router.get('/:boardId/columns', controller.columns);
  router.get('/:boardId/columns/:columnId', controller.column);
  router.post('/:boardId/columns', controller.createColumn);
  router.patch('/:boardId/columns/:columnId', controller.updateColumn);
  router.delete('/:boardId/columns/:columnId', controller.deleteColumn);

  // --- Cards ---
  const cardsPath = '/:boardId/columns/:columnId/cards';
  router.get(cardsPath, controller.cards);
  router.get(`${cardsPath}/:cardId`, controller.card);
  router.post(cardsPath, controller.createCard);
  router.patch(`${cardsPath}/:cardId`, controller.updateCard);
  router.delete(`${cardsPath}/:cardId`, controller.deleteCard);

  router.post('/:boardId/cards/:cardId/move', controller.moveCard);

  // --- Comments ---
  const commentsPath = `${cardsPath}/:cardId/comments`;
  router.post(commentsPath, controller.addComment);
  router.delete(`${commentsPath}/:commentId`, controller.deleteComment);

  return router;
}
