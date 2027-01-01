import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  createBoard,
  createOrg,
  invite,
  listen,
  person,
  send,
  startServer,
  stopServer,
  switchTo,
  titles,
} from './organizationSupport.js';
const { Board } = await import('../src/modules/boards/boards.model.js');
const { BoardMember } = await import('../src/modules/boards/boardMember.model.js');
// One set of accounts for the whole file: the sign-in limit allows only 30 requests.
const people = {};
before(async () => {
  await startServer();
  for (const name of ['owner', 'admin', 'member', 'viewer', 'author', 'stranger'])
    people[name] = await person(name);
});
after(stopServer);
/** A new organization with one person per role, and a board made by an ordinary member. */
async function team(name) {
  const orgId = await createOrg(people.owner, name);
  for (const role of ['admin', 'member', 'viewer'])
    await invite(people.owner, orgId, people[role], role);
  await invite(people.owner, orgId, people.author, 'member');
  await switchTo(people.author, orgId);
  const { board } = (await createBoard(people.author, `${name} board`)).body;
  await switchTo(people.author, null);
  return { orgId, board };
}

test('organization roles decide what people can do on its boards', async () => {
  const { orgId, board } = await team('matrix');
  const path = `/boards/${board._id}`;
  const column = board.columns[0]._id;
  // Wrong versions make allowed changes stop at 409, so every role sees the same board.
  const version = 99;
  const actions = {
    read: (agent) => agent.get(`/api${path}`),
    members: (agent) => agent.get(`/api${path}/members`),
    rename: (agent) => send(agent, 'patch', path, { title: 'New', version }),
    card: (agent) =>
      send(agent, 'post', `${path}/columns/${column}/cards`, { title: 'C', version }),
    share: (agent) =>
      send(agent, 'post', `${path}/members`, { email: 'no@example.com', role: 'viewer' }),
    remove: (agent) => send(agent, 'delete', path, { version }),
  };
  const expected = {
    owner: {
      role: 'owner',
      read: 200,
      members: 200,
      rename: 409,
      card: 409,
      share: 404,
      remove: 409,
    },
    admin: {
      role: 'owner',
      read: 200,
      members: 200,
      rename: 409,
      card: 409,
      share: 404,
      remove: 409,
    },
    member: {
      role: 'editor',
      read: 200,
      members: 200,
      rename: 409,
      card: 409,
      share: 403,
      remove: 403,
    },
    viewer: {
      role: 'viewer',
      read: 200,
      members: 200,
      rename: 403,
      card: 403,
      share: 403,
      remove: 403,
    },
    stranger: {
      role: undefined,
      read: 404,
      members: 404,
      rename: 404,
      card: 404,
      share: 404,
      remove: 404,
    },
  };
  for (const [name, { role, ...statuses }] of Object.entries(expected)) {
    const agent = people[name];
    for (const [action, status] of Object.entries(statuses))
      assert.equal((await actions[action](agent)).status, status, `${name} ${action}`);
    assert.equal((await actions.read(agent)).body.role, role, `${name} role`);
    if (name === 'stranger') continue;
    await switchTo(agent, orgId);
    assert.deepEqual(await titles(agent), ['matrix board'], `${name} organization list`);
    await switchTo(agent, null);
    assert.deepEqual(await titles(agent), [], `${name} personal list`);
  }
  assert.deepEqual(await titles(people.stranger), []);
});

test('the stronger of the direct role and the organization role counts', async () => {
  const { board } = await team('stronger');
  const path = `/boards/${board._id}`;
  const share = (name, role) =>
    send(people.author, 'post', `${path}/members`, { email: people[name].email, role });
  assert.equal((await share('viewer', 'editor')).status, 201);
  assert.equal((await share('member', 'viewer')).status, 201);
  assert.equal((await people.viewer.get(`/api${path}`)).body.role, 'editor');
  assert.equal((await people.member.get(`/api${path}`)).body.role, 'editor');
});

test('access ends with the membership and never covers personal boards', async () => {
  const { orgId, board } = await team('ending');
  await switchTo(people.author, null);
  const personal = (await createBoard(people.author, 'Private')).body.board;
  assert.equal((await people.owner.get(`/api/boards/${personal._id}`)).status, 404);
  const path = `/api/boards/${board._id}`;
  assert.equal((await people.member.get(path)).status, 200);
  const { members } = (await people.owner.get(`/api/organizations/${orgId}/members`)).body;
  const idOf = (name) => members.find((item) => item.email === people[name].email)._id;
  const membership = (name) => `/organizations/${orgId}/members/${idOf(name)}`;
  await send(people.owner, 'patch', membership('member'), { role: 'viewer' });
  assert.equal((await people.member.get(path)).body.role, 'viewer');
  await send(people.owner, 'delete', membership('member'), {});
  assert.equal((await people.member.get(path)).status, 404);
  assert.equal((await send(people.owner, 'delete', `/organizations/${orgId}`, {})).status, 204);
  assert.equal((await people.admin.get(path)).status, 404);
  assert.equal((await people.author.get(path)).body.role, 'owner');
});

test('organization members get live notices, including deletions, and strangers do not', async () => {
  const { board } = await team('live');
  const viewer = await listen(people.viewer);
  const stranger = await listen(people.stranger);
  const path = `/boards/${board._id}`;
  const renamed = await send(people.member, 'patch', path, { title: 'Renamed', version: 0 });
  assert.equal(renamed.status, 200);
  const { __v: version } = renamed.body.board;
  assert.equal((await send(people.admin, 'delete', path, { version })).status, 204);
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.deepEqual(viewer, [{ boardId: board._id, version }, { boardId: board._id }]);
  assert.deepEqual(stranger, []);
});

test('boards of a removed member go to the organization owner', async (t) => {
  const { orgId, board } = await team('handover');
  const { author, owner, member } = people;
  const path = `/boards/${board._id}`;
  await switchTo(author, null);
  const personal = (await createBoard(author, 'Author private')).body.board;
  const shared = { email: member.email, role: 'editor' };
  assert.equal((await send(author, 'post', `${path}/members`, shared)).status, 201);
  // The new owner may already have a weaker direct role.
  const weaker = { email: owner.email, role: 'viewer' };
  assert.equal((await send(author, 'post', `${path}/members`, weaker)).status, 201);
  const original = await Board.findById(board._id).lean();

  const { members } = (await owner.get(`/api/organizations/${orgId}/members`)).body;
  const { _id } = members.find((item) => item.email === author.email);
  const removal = `/organizations/${orgId}/members/${_id}`;
  // A failure halfway must leave a state that a second attempt can finish.
  const broken = t.mock.method(BoardMember, 'deleteMany', async () => {
    throw new Error('Connection lost');
  });
  assert.equal((await send(owner, 'delete', removal, {})).status, 500);
  broken.mock.restore();
  assert.equal((await send(owner, 'delete', removal, {})).status, 204);

  assert.equal((await author.get(`/api${path}`)).status, 404);
  assert.equal((await send(author, 'delete', path, { version: original.__v })).status, 404);
  assert.equal((await author.get(`/api/boards/${personal._id}`)).body.role, 'owner');
  assert.equal((await owner.get(`/api/boards/${personal._id}`)).status, 404);

  const moved = await Board.findById(board._id).lean();
  const ownerId = (await owner.get('/api/auth/me')).body.user._id;
  assert.equal(moved.owner.toString(), ownerId);
  assert.equal(moved.organization.toString(), orgId);
  assert.equal(moved.__v, original.__v);
  assert.deepEqual(moved.updatedAt, original.updatedAt);
  const entries = await BoardMember.find({ board: new mongoose.Types.ObjectId(board._id) }).lean();
  assert.deepEqual(entries.map((entry) => entry.role).sort(), ['editor', 'owner']);
  assert.equal((await send(owner, 'delete', path, { version: moved.__v })).status, 204);
});

test('removing someone who only edited boards changes no ownership', async () => {
  const { orgId, board } = await team('editor-leaves');
  const { members } = (await people.owner.get(`/api/organizations/${orgId}/members`)).body;
  const { _id } = members.find((item) => item.email === people.member.email);
  const removal = `/organizations/${orgId}/members/${_id}`;
  assert.equal((await send(people.owner, 'delete', removal, {})).status, 204);
  assert.equal((await people.author.get(`/api/boards/${board._id}`)).body.role, 'owner');
  assert.equal((await Board.findById(board._id).lean()).owner.toString(), board.owner);
});
