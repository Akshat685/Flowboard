import { BoardMember, boardRoles } from './boardMember.model.js';
import { User } from '../users/users.model.js';
import { AppError } from '../../errors/AppError.js';

/**
 * Create the owner membership when a board is first created.
 */
export async function createOwnerMembership(boardId, userId) {
  return BoardMember.create({ board: boardId, user: userId, role: 'owner' });
}

/**
 * Boards created before sharing existed have an owner but no membership entry.
 * Add the missing entry (safe to repeat and safe under simultaneous requests).
 */
export async function ensureOwnerMembership(boardId, userId) {
  try {
    await BoardMember.updateOne(
      { board: boardId, user: userId },
      { $setOnInsert: { role: 'owner' } },
      { upsert: true },
    );
  } catch (error) {
    // Another request added the same entry first.
    if (error.code !== 11000) throw error;
  }
}

/**
 * Remove all memberships for a board (used when deleting a board).
 */
export async function removeAllMemberships(boardId) {
  return BoardMember.deleteMany({ board: boardId });
}

/**
 * Get the role of a user on a specific board. Returns null if not a member.
 */
export async function getUserBoardRole(boardId, userId) {
  const membership = await BoardMember.findOne({ board: boardId, user: userId }).lean();
  return membership?.role ?? null;
}

/**
 * List all board IDs a user has access to (any role).
 */
export async function getUserBoardIds(userId) {
  const memberships = await BoardMember.find({ user: userId }).select('board').lean();
  return memberships.map((m) => m.board);
}

/**
 * User IDs of everyone a board is shared with directly.
 */
export async function getBoardUserIds(boardId) {
  return BoardMember.distinct('user', { board: boardId });
}

/**
 * List all members of a board, populated with user name and email.
 */
export async function listBoardMembers(boardId) {
  const members = await BoardMember.find({ board: boardId })
    .populate('user', 'name email')
    .sort({ role: 1, createdAt: 1 })
    .lean();

  return members.map((m) => ({
    _id: m._id.toString(),
    userId: m.user._id.toString(),
    name: m.user.name,
    email: m.user.email,
    role: m.role,
    addedAt: m.createdAt,
  }));
}

/**
 * Add a member to a board by email. Only owners can add members.
 */
export async function addBoardMember(boardId, callerRole, email, role) {
  if (callerRole !== 'owner') {
    throw new AppError(403, 'Only the board owner can add members');
  }
  if (role === 'owner') {
    throw new AppError(400, 'There can only be one owner. Use editor or viewer.');
  }
  if (!boardRoles.includes(role)) {
    throw new AppError(400, `Invalid role. Must be one of: ${boardRoles.join(', ')}`);
  }

  const user = await User.findByEmail(email);
  if (!user) {
    throw new AppError(404, 'No user found with that email');
  }

  const existing = await BoardMember.findOne({ board: boardId, user: user._id });
  if (existing) {
    throw new AppError(409, 'User is already a member of this board');
  }

  await BoardMember.create({ board: boardId, user: user._id, role });
  return {
    userId: user._id.toString(),
    name: user.name,
    email: user.email,
    role,
  };
}

/**
 * Change a member's role. Only owners can change roles.
 */
export async function changeMemberRole(boardId, callerRole, memberId, newRole) {
  if (callerRole !== 'owner') {
    throw new AppError(403, 'Only the board owner can change roles');
  }
  if (newRole === 'owner') {
    throw new AppError(400, 'Cannot assign owner role');
  }
  if (!boardRoles.includes(newRole)) {
    throw new AppError(400, `Invalid role. Must be one of: ${boardRoles.join(', ')}`);
  }

  const membership = await BoardMember.findOne({ _id: memberId, board: boardId });
  if (!membership) throw new AppError(404, 'Member not found');
  if (membership.role === 'owner') {
    throw new AppError(400, "Cannot change the owner's role");
  }

  membership.role = newRole;
  await membership.save();
  return membership;
}

/**
 * Remove a member from a board. Only owners can remove members.
 */
export async function removeBoardMember(boardId, callerRole, memberId) {
  if (callerRole !== 'owner') {
    throw new AppError(403, 'Only the board owner can remove members');
  }

  const membership = await BoardMember.findOne({ _id: memberId, board: boardId });
  if (!membership) throw new AppError(404, 'Member not found');
  if (membership.role === 'owner') {
    throw new AppError(400, 'Cannot remove the board owner');
  }

  await membership.deleteOne();
}
