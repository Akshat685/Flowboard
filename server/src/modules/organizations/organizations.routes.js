import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { orgController } from './organizations.controller.js';

export function orgRoutes() {
  const router = Router();
  const controller = orgController();

  router.use(requireAuth);

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.post('/switch', controller.switch);

  router.get('/:orgId', controller.get);
  router.patch('/:orgId', controller.update);
  router.delete('/:orgId', controller.remove);

  // Members
  router.get('/:orgId/members', controller.listMembers);
  router.post('/:orgId/members', controller.inviteMember);
  router.patch('/:orgId/members/:memberId', controller.changeMember);
  router.delete('/:orgId/members/:memberId', controller.removeMember);

  return router;
}

