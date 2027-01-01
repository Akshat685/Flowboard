import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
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
