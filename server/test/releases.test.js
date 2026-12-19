import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { Release } from '../models/Release.js';

let mongo, server, base;
before(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '8.0.12' } });
  await mongoose.connect(mongo.getUri());
  await Release.init();
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  base = `http://127.0.0.1:${server.address().port}/api`;
}, { timeout: 240000 });
beforeEach(async () => { await Release.deleteMany({}); });
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});
async function call(path, method = 'GET', body) {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}
async function create() {
  const result = await call('/releases', 'POST', { name: 'Checkout', version: 'v1.0.0' });
  assert.equal(result.status, 201);
  return result.body;
}
test('health and empty list', async () => {
  assert.equal((await call('/health')).status, 200);
  assert.deepEqual((await call('/releases')).body, []);
});
test('create persists defaults and normalizes version', async () => {
  const r = await create();
  assert.equal(r.readiness, 'in progress'); assert.equal(r.counts.pending, 3);
  assert.equal((await call(`/releases/${r._id}`)).body.version, 'v1.0.0');
});
test('duplicate version is rejected', async () => {
  await create();
  assert.equal((await call('/releases', 'POST', { name: 'Other', version: 'V1.0.0' })).status, 409);
});
test('invalid inputs and IDs return 400', async () => {
  assert.equal((await call('/releases', 'POST', { name: '', version: 'bad tag' })).status, 400);
  assert.equal((await call('/releases/not-an-id')).status, 400);
  const r = await create();
  assert.equal((await call(`/releases/${r._id}/checks/${r.checks[0]._id}`, 'PATCH', { status: 'unknown' })).status, 400);
});
test('check updates derive blocked and ready states', async () => {
  const r = await create();
  let result = await call(`/releases/${r._id}/checks/${r.checks[0]._id}`, 'PATCH', { status: 'failed', note: 'CI failure' });
  assert.equal(result.body.readiness, 'blocked');
  for (const check of r.checks) result = await call(`/releases/${r._id}/checks/${check._id}`, 'PATCH', { status: 'passed', note: 'Verified' });
  assert.equal(result.body.readiness, 'ready'); assert.equal(result.body.counts.passed, 3);
});
test('custom checks and deletion persist', async () => {
  const r = await create();
  const added = await call(`/releases/${r._id}/checks`, 'POST', { label: 'Smoke test' });
  assert.equal(added.status, 201); assert.equal(added.body.checks.length, 4);
  assert.equal((await call(`/releases/${r._id}`, 'DELETE')).status, 204);
  assert.equal((await call(`/releases/${r._id}`)).status, 404);
});
test('malformed JSON and unknown routes return structured errors', async () => {
  const response = await fetch(base + '/releases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(response.status, 400); assert.ok((await response.json()).error);
  assert.equal((await call('/missing')).status, 404);
});
