import { authenticatedUser } from '../../middleware/auth.middleware.js';
import { AppError } from '../../errors/AppError.js';
import { objectId } from '@flowboard/shared/schemas';
import {
  createOrganization,
  listUserOrganizations,
  getOrganization,
  updateOrganization,
  switchOrganization,
  listOrgMembers,
  inviteToOrganization,
  changeOrgMemberRole,
  removeOrgMember,
  deleteOrganization,
} from './organizations.service.js';

export function orgController() {
  return {
    list: async (req, res) => {
      const orgs = await listUserOrganizations(authenticatedUser(req)._id);
      res.json({ organizations: orgs });
    },

    create: async (req, res) => {
      const { name } = req.body;
      if (!name?.trim()) throw new AppError(400, 'Organization name is required');
      const org = await createOrganization(authenticatedUser(req)._id, {
        name: name.trim(),
      });
      res.status(201).json({ organization: org });
    },

    get: async (req, res) => {
      const { organization, role } = await getOrganization(
        req.params.orgId,
        authenticatedUser(req)._id,
      );
      res.json({ organization, role });
    },

    update: async (req, res) => {
      const { organization: org, role } = await getOrganization(
        req.params.orgId,
        authenticatedUser(req)._id,
      );
      const updated = await updateOrganization(org._id, role, req.body);
      res.json({ organization: updated });
    },

    remove: async (req, res) => {
      const { organization: org, role } = await getOrganization(
        req.params.orgId,
        authenticatedUser(req)._id,
      );
      await deleteOrganization(org._id, role);
      res.status(204).end();
    },

    switch: async (req, res) => {
      const { orgId } = req.body;
      if (orgId === undefined) throw new AppError(400, 'orgId is required');
      const result = await switchOrganization(
        authenticatedUser(req)._id,
        objectId.nullable().parse(orgId),
      );
      res.json(result);
    },

    // --- Members ---
    listMembers: async (req, res) => {
      await getOrganization(req.params.orgId, authenticatedUser(req)._id);
      const members = await listOrgMembers(req.params.orgId);
      res.json({ members });
    },

    inviteMember: async (req, res) => {
      const { email, role } = req.body;
      if (!email || !role) throw new AppError(400, 'Email and role are required');
      const { role: callerRole } = await getOrganization(
        req.params.orgId,
        authenticatedUser(req)._id,
      );
      const member = await inviteToOrganization(req.params.orgId, callerRole, email, role);
      res.status(201).json({ member });
    },

    changeMember: async (req, res) => {
      const { role } = req.body;
      if (!role) throw new AppError(400, 'Role is required');
      const { role: callerRole } = await getOrganization(
        req.params.orgId,
        authenticatedUser(req)._id,
      );
      await changeOrgMemberRole(req.params.orgId, callerRole, req.params.memberId, role);
      res.json({ success: true });
    },

    removeMember: async (req, res) => {
      const { role: callerRole } = await getOrganization(
        req.params.orgId,
        authenticatedUser(req)._id,
      );
      await removeOrgMember(req.params.orgId, callerRole, req.params.memberId);
      res.status(204).end();
    },
  };
}
