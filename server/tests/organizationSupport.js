import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { io as clientIo } from 'socket.io-client';
const testOrigin = 'http://localhost:5173';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(48).toString('hex');
process.env.CLIENT_ORIGIN = testOrigin;
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/unused_test_placeholder';
const { createApplication } = await import('../src/app.js');
let mongo;
let app;
let io;
let server;
const sockets = [];
export const send = (agent, method, path, body) =>
  agent[method](`/api${path}`).set('X-Flowboard-Request', '1').set('Origin', testOrigin).send(body);
export async function person(name) {
  const agent = request.agent(app);
  const login = { email: `${name}@example.com`, password: 'Testing123!safe' };
  assert.equal((await send(agent, 'post', '/auth/register', { name, ...login })).status, 201);
  const response = await send(agent, 'post', '/auth/login', login);
  assert.equal(response.status, 200);
  agent.email = login.email;
  agent.cookie = response.headers['set-cookie'][0].split(';')[0];
  return agent;
}
export async function createOrg(agent, name) {
  const response = await send(agent, 'post', '/organizations', { name });
  assert.equal(response.status, 201);
  return response.body.organization._id;
}
export const switchTo = (agent, orgId) => send(agent, 'post', '/organizations/switch', { orgId });
export const createBoard = (agent, title) => send(agent, 'post', '/boards', { title });
export const titles = async (agent) =>
  (await agent.get('/api/boards')).body.boards.map((board) => board.title).sort();
export const activeOrg = async (agent) =>
  (await agent.get('/api/auth/me')).body.user.activeOrganization;
export async function invite(owner, orgId, agent, role) {
  const body = { email: agent.email, role };
  const invited = await send(owner, 'post', `/organizations/${orgId}/members`, body);
  assert.equal(invited.status, 201);
  return agent;
}
/** Connect a live socket and collect its board notices. */
export async function listen(agent) {
  const socket = clientIo(`http://127.0.0.1:${server.address().port}`, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { Cookie: agent.cookie, Origin: testOrigin },
  });
  sockets.push(socket);
  const notices = [];
  socket.on('boards:changed', (notice) => notices.push(notice));
  await new Promise((resolve, reject) => {
    socket.once('session:ready', resolve);
    socket.once('connect_error', reject);
  });
  return notices;
}
export async function startServer() {
  mongo = await MongoMemoryServer.create();
  const { config } = await import('../src/config/env.js');
  config.MONGODB_URI = mongo.getUri('flowboard_org_test');
  const { connectDatabase } = await import('../src/config/db.js');
  await connectDatabase();
  ({ app, io, server } = createApplication());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
}
export async function stopServer() {
  for (const socket of sockets) socket.disconnect();
  if (io) await new Promise((resolve) => io.close(() => resolve()));
  await mongoose.disconnect();
  await mongo?.stop();
}
