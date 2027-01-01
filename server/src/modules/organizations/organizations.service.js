import { randomBytes } from 'node:crypto';
import { Organization } from './organization.model.js';
import { OrgMember } from './orgMember.model.js';
import { User } from '../users/users.model.js';
import { Board } from '../boards/boards.model.js';
import { BoardMember } from '../boards/boardMember.model.js';
import { AppError } from '../../errors/AppError.js';

/**
 * Generate a URL-safe slug from an organization name.
 * Names without Latin letters or digits (for example in Hindi) fall back to "org".
 * Appends a short random suffix to avoid collisions.
 */
function slugify(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${base || 'org'}-${randomBytes(4).toString('hex')}`;
}

/**
 * Create a new organization and make the creator its owner.
 * Also sets it as the user's active organization.
 */
export async function createOrganization(userId, { name }) {
  const slug = slugify(name);
  const org = await Organization.create({ name, slug });

  await OrgMember.create({ user: userId, organization: org._id, role: 'owner' });

  // Set as active org for the user
  await User.updateOne({ _id: userId }, { activeOrganization: org._id });

  return org;
}

/**
 * List all organizations a user belongs to.
 */
export async function listUserOrganizations(userId) {
  const memberships = await OrgMember.find({ user: userId })
    .populate('organization', 'name slug plan')
    .sort({ createdAt: 1 })
    .lean();

  return memberships
    .filter((m) => m.organization) // guard against deleted orgs
    .map((m) => ({
      _id: m.organization._id.toString(),
      name: m.organization.name,
      slug: m.organization.slug,
      plan: m.organization.plan,
      role: m.role,
    }));
}

/**
 * Get an organization by ID, verifying the user is a member.
 */
export async function getOrganization(orgId, userId) {
  const membership = await OrgMember.findOne({ organization: orgId, user: userId });
  if (!membership) throw new AppError(404, 'Organization not found');

  const org = await Organization.findById(orgId).lean();
  if (!org) throw new AppError(404, 'Organization not found');

  return { organization: org, role: membership.role };
}

/**
 * Update organization settings. Only owners and admins can do this.
 */
export async function updateOrganization(orgId, callerRole, input) {
  if (!['owner', 'admin'].includes(callerRole)) {
    throw new AppError(403, 'Only org owners and admins can update settings');
  }
  const org = await Organization.findById(orgId);
  if (!org) throw new AppError(404, 'Organization not found');

  if (input.name) org.name = input.name;
  await org.save();
  return org;
}

/**
 * The user's active organization and role, or null for the personal workspace.
 * The saved choice is checked against current memberships, so a removed member or a
 * deleted organization never keeps anyone in that workspace.
 */
export async function getActiveMembership(user) {
  if (!user.activeOrganization) return null;
  return OrgMember.findOne({ organization: user.activeOrganization, user: user._id })
    .select('organization role')
    .lean();
}

/** What each organization role may do on the organization's boards. */
const boardRoleFor = { owner: 'owner', admin: 'owner', member: 'editor', viewer: 'viewer' };

/**
 * The board role a user gets from belonging to the board's organization, or null.
 */
export async function getOrgBoardRole(orgId, userId) {
  if (!orgId) return null;
  const membership = await OrgMember.findOne({ organization: orgId, user: userId })
    .select('role')
    .lean();
  return boardRoleFor[membership?.role] ?? null;
}

/**
 * User IDs of everyone in an organization.
 */
export async function getOrgUserIds(orgId) {
  return orgId ? OrgMember.distinct('user', { organization: orgId }) : [];
}

/**
 * Switch the user's active organization. A null orgId means the personal workspace.
 */
export async function switchOrganization(userId, orgId) {
  if (orgId === null) {
    await User.updateOne({ _id: userId }, { activeOrganization: null });
    return { organizationId: null };
  }
  const membership = await OrgMember.findOne({ organization: orgId, user: userId });
  if (!membership) throw new AppError(404, 'Organization not found');

  await User.updateOne({ _id: userId }, { activeOrganization: orgId });
  return { organizationId: orgId.toString() };
}

/**
 * List all members of an organization.
 */
export async function listOrgMembers(orgId) {
  const members = await OrgMember.find({ organization: orgId })
    .populate('user', 'name email')
    .sort({ role: 1, createdAt: 1 })
    .lean();

  return members.map((m) => ({
    _id: m._id.toString(),
    userId: m.user._id.toString(),
    name: m.user.name,
    email: m.user.email,
    role: m.role,
    joinedAt: m.createdAt,
  }));
}

/**
 * Invite a user to an organization by email. Only owners/admins can invite.
 */
export async function inviteToOrganization(orgId, callerRole, email, role) {
  if (!['owner', 'admin'].includes(callerRole)) {
    throw new AppError(403, 'Only org owners and admins can invite members');
  }
  if (role === 'owner') {
    throw new AppError(400, 'Cannot assign owner role. Use admin instead.');
  }

  const user = await User.findByEmail(email);
  if (!user) throw new AppError(404, 'No user found with that email');

  const existing = await OrgMember.findOne({ organization: orgId, user: user._id });
  if (existing) throw new AppError(409, 'User is already a member of this organization');

  await OrgMember.create({ user: user._id, organization: orgId, role });
  return {
    userId: user._id.toString(),
    name: user.name,
    email: user.email,
    role,
  };
}

/**
 * Change a member's role in the organization. Only owners can change roles.
 */
export async function changeOrgMemberRole(orgId, callerRole, memberId, newRole) {
  if (callerRole !== 'owner') {
    throw new AppError(403, 'Only the org owner can change roles');
  }
  if (newRole === 'owner') {
    throw new AppError(400, 'Cannot assign owner role');
  }

  const membership = await OrgMember.findOne({ _id: memberId, organization: orgId });
  if (!membership) throw new AppError(404, 'Member not found');
  if (membership.role === 'owner') {
    throw new AppError(400, "Cannot change the owner's role");
  }

  membership.role = newRole;
  await membership.save();
  return membership;
}

/**
 * Give every board a user owns in an organization to another user.
 * Safe to run again after a failure: boards whose old owner entry was not removed yet
 * are still found.
 */
async function transferBoards(orgId, fromUserId, toUserId) {
  const ownerEntries = await BoardMember.distinct('board', { user: fromUserId, role: 'owner' });
  const boardIds = await Board.distinct('_id', {
    organization: orgId,
    $or: [{ owner: fromUserId }, { _id: { $in: ownerEntries } }],
  });
  if (!boardIds.length) return;

  await BoardMember.bulkWrite(
    boardIds.map((board) => ({
      updateOne: {
        filter: { board, user: toUserId },
        update: { $set: { role: 'owner' } },
        upsert: true,
      },
    })),
  );
  await Board.updateMany(
    { _id: { $in: boardIds } },
    { owner: toUserId },
    // The owner is otherwise fixed. Keep the "last updated" order of the board list.
    { overwriteImmutable: true, timestamps: false },
  );
  await BoardMember.deleteMany({ board: { $in: boardIds }, user: fromUserId });
}

/**
 * Remove a member from the organization. Only owners can remove.
 * Boards the member created there go to the organization's owner.
 */
export async function removeOrgMember(orgId, callerRole, memberId) {
  if (callerRole !== 'owner') {
    throw new AppError(403, 'Only the org owner can remove members');
  }

  const membership = await OrgMember.findOne({ _id: memberId, organization: orgId });
  if (!membership) throw new AppError(404, 'Member not found');
  if (membership.role === 'owner') {
    throw new AppError(400, 'Cannot remove the org owner');
  }

  // The membership goes after the boards, so the owner can retry if the transfer fails.
  const owner = await OrgMember.findOne({ organization: orgId, role: 'owner' })
    .select('user')
    .lean();
  await transferBoards(orgId, membership.user, owner.user);
  await membership.deleteOne();
  await User.updateOne(
    { _id: membership.user, activeOrganization: orgId },
    { activeOrganization: null },
  );
}

/**
 * Delete an organization. Only the owner can do this.
 * Its boards are kept as personal boards of their owners and of anyone they were shared
 * with directly. Access that came only from the organization ends.
 */
export async function deleteOrganization(orgId, callerRole) {
  if (callerRole !== 'owner') {
    throw new AppError(403, 'Only the org owner can delete the organization');
  }

  // Memberships go last, so the owner can retry if an earlier step fails.
  await Board.updateMany(
    { organization: orgId },
    { organization: null },
    { timestamps: false }, // keep the "last updated" order of the board list
  );
  await User.updateMany({ activeOrganization: orgId }, { activeOrganization: null });
  await Organization.deleteOne({ _id: orgId });
  await OrgMember.deleteMany({ organization: orgId });
}
