import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  activeOrg,
  createBoard,
  createOrg,
  invite,
  person,
  send,
  startServer,
  stopServer,
  switchTo,
  titles,
} from './organizationSupport.js';
const { User } = await import('../src/modules/users/users.model.js');
const { Board } = await import('../src/modules/boards/boards.model.js');
const { OrgMember } = await import('../src/modules/organizations/orgMember.model.js');
before(startServer);
after(stopServer);

test('switching back to personal shows every board again', async () => {
  const owner = await person('switcher');
  await createBoard(owner, 'Private plans');
  const orgId = await createOrg(owner, 'Northwind');
  const inOrg = await createBoard(owner, 'Team board');
  assert.equal(inOrg.body.board.organization, orgId);
  assert.deepEqual(await titles(owner), ['Team board']);
  const personal = await switchTo(owner, null);
  assert.equal(personal.status, 200);
  assert.equal(personal.body.organizationId, null);
  assert.equal(await activeOrg(owner), null);
  assert.deepEqual(await titles(owner), ['Private plans', 'Team board']);
  assert.equal((await createBoard(owner, 'Another')).body.board.organization, null);
  assert.equal((await switchTo(owner, undefined)).status, 400);
  assert.equal((await switchTo(owner, 'not-an-id')).status, 400);
  assert.equal((await switchTo(owner, { $ne: null })).status, 400);
  const outsider = await person('switch-outsider');
  assert.equal((await switchTo(outsider, orgId)).status, 404);
});

test('a removed member leaves the organization workspace at once', async () => {
  const owner = await person('remover');
  const orgId = await createOrg(owner, 'Contoso');
  const member = await invite(owner, orgId, await person('removed'), 'member');
  assert.equal(await activeOrg(member), null);
  assert.equal((await createBoard(member, 'Before switching')).body.board.organization, null);
  assert.equal((await switchTo(member, orgId)).status, 200);
  assert.equal((await createBoard(member, 'Inside')).body.board.organization, orgId);
  const { members } = (await owner.get(`/api/organizations/${orgId}/members`)).body;
  const { _id } = members.find((item) => item.email === 'removed@example.com');
  const path = `/organizations/${orgId}/members/${_id}`;
  assert.equal((await send(owner, 'delete', path, {})).status, 204);
  assert.equal(await activeOrg(member), null);
  assert.equal(await activeOrg(owner), orgId);
  assert.equal((await createBoard(member, 'Afterwards')).body.board.organization, null);
  // The board made inside the organization stays there, with its owner.
  assert.deepEqual(await titles(member), ['Afterwards', 'Before switching']);
  assert.deepEqual(await titles(owner), ['Inside']);
  assert.equal((await switchTo(member, orgId)).status, 404);
});

test('an outdated saved organization is ignored', async () => {
  const owner = await person('stale');
  await createBoard(owner, 'Still here');
  // Accounts removed before this rule existed can still point at an old organization.
  await User.updateOne(
    { email: 'stale@example.com' },
    { activeOrganization: new mongoose.Types.ObjectId() },
  );
  assert.deepEqual(await titles(owner), ['Still here']);
  assert.equal((await createBoard(owner, 'New')).body.board.organization, null);
});

test('deleting an organization keeps its boards for everyone who can open them', async () => {
  const owner = await person('deleter');
  const orgId = await createOrg(owner, 'Short lived');
  const member = await invite(owner, orgId, await person('survivor'), 'member');
  await switchTo(member, orgId);
  const { board } = (await createBoard(member, 'Member work')).body;
  await createBoard(owner, 'Owner work');
  const before = await Board.findById(board._id).lean();
  assert.equal((await send(member, 'delete', `/organizations/${orgId}`, {})).status, 403);
  assert.equal((await send(owner, 'delete', `/organizations/${orgId}`, {})).status, 204);
  const kept = await Board.findById(board._id).lean();
  assert.equal(kept.organization, null);
  assert.equal(kept.__v, before.__v);
  assert.deepEqual(kept.updatedAt, before.updatedAt);
  assert.equal(await Board.countDocuments({ organization: orgId }), 0);
  assert.equal(await OrgMember.countDocuments({ organization: orgId }), 0);
  assert.equal(await activeOrg(member), null);
  assert.deepEqual(await titles(owner), ['Owner work']);
  assert.deepEqual(await titles(member), ['Member work']);
});

test('organization viewers cannot create boards there but can in their own workspace', async () => {
  const owner = await person('viewer-owner');
  const orgId = await createOrg(owner, 'Read only');
  const viewer = await invite(owner, orgId, await person('org-viewer'), 'viewer');
  await switchTo(viewer, orgId);
  assert.equal((await createBoard(viewer, 'Not allowed')).status, 403);
  assert.equal(await Board.countDocuments({ title: 'Not allowed' }), 0);
  await switchTo(viewer, null);
  assert.equal((await createBoard(viewer, 'My own')).status, 201);
});

test('organization names work in any script, even when they are identical', async () => {
  const owner = await person('scripts');
  for (const name of ['हिन्दी टीम', '北京团队', '🚀', 'Same name', 'Same name'])
    await createOrg(owner, name);
  const { organizations } = (await owner.get('/api/organizations')).body;
  assert.equal(new Set(organizations.map((org) => org.slug)).size, 5);
  assert.equal(organizations[0].name, 'हिन्दी टीम');
});
