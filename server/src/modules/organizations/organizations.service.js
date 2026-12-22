import { Organization } from './organization.model.js';
import { OrgMember } from './orgMember.model.js';
import { User } from '../users/users.model.js';
import { AppError } from '../../errors/AppError.js';

/**
 * Generate a URL-safe slug from an organization name.
 * Appends a short random suffix to avoid collisions.
 */
function slugify(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}-${suffix}`;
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
 * Switch the user's active organization.
 */
export async function switchOrganization(userId, orgId) {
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
 * Remove a member from the organization. Only owners can remove.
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

  await membership.deleteOne();
}

/**
 * Delete an organization. Only the owner can do this.
 */
export async function deleteOrganization(orgId, callerRole) {
  if (callerRole !== 'owner') {
    throw new AppError(403, 'Only the org owner can delete the organization');
  }

  await OrgMember.deleteMany({ organization: orgId });
  // Clear activeOrganization for any user pointing to this org
  await User.updateMany({ activeOrganization: orgId }, { $unset: { activeOrganization: '' } });
  await Organization.deleteOne({ _id: orgId });
}

