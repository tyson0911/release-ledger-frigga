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
  const duplicate = await call('/releases', 'POST', { name: 'Other', version: 'V1.0.0' });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error, 'That version already exists. Enter a different version tag.');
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

test('release fields are validated independently at their boundaries', async () => {
  for (const body of [
    {}, { name: 42, version: 'v1' }, { name: '  ', version: 'v1' },
    { name: 'A'.repeat(81), version: 'v1' }, { name: 'Valid', version: ' ' },
    { name: 'Valid', version: 'v'.repeat(41) }, { name: 'Valid', version: '-bad' },
    { name: 'Valid', version: 'bad tag' }
  ]) assert.equal((await call('/releases', 'POST', body)).status, 400);
  const valid = await call('/releases', 'POST', { name: '  Valid  ', version: ' V1.0+build_2 ' });
  assert.equal(valid.status, 201); assert.equal(valid.body.name, 'Valid');
  assert.equal(valid.body.version, 'v1.0+build_2');
});
test('valid but unknown release and check IDs return 404', async () => {
  const unknown = new mongoose.Types.ObjectId().toString();
  const r = await create();
  assert.equal((await call(`/releases/${unknown}`)).status, 404);
  assert.equal((await call(`/releases/${unknown}`, 'DELETE')).status, 404);
  assert.equal((await call(`/releases/${unknown}/checks`, 'POST', { label: 'Smoke' })).status, 404);
  assert.equal((await call(`/releases/${r._id}/checks/${unknown}`, 'PATCH', { status: 'passed' })).status, 404);
  assert.equal((await call(`/releases/${r._id}/checks/bad`, 'PATCH', { status: 'passed' })).status, 400);
});
test('check notes are trimmed, persisted and limited', async () => {
  const r = await create();
  const path = `/releases/${r._id}/checks/${r.checks[0]._id}`;
  const updated = await call(path, 'PATCH', { status: 'passed', note: '  CI #42  ' });
  assert.equal(updated.body.checks[0].note, 'CI #42');
  assert.equal((await call(`/releases/${r._id}`)).body.checks[0].note, 'CI #42');
  assert.equal((await call(path, 'PATCH', { status: 'passed', note: 'x'.repeat(501) })).status, 400);
});
test('custom check labels and the 30-check limit are enforced', async () => {
  const r = await create();
  assert.equal((await call(`/releases/${r._id}/checks`, 'POST', { label: ' ' })).status, 400);
  await Release.updateOne({ _id: r._id }, { $push: { checks: { $each: Array.from({ length: 27 }, (_, i) => ({ label: `Check ${i}` })) } } });
  assert.equal((await call(`/releases/${r._id}/checks`, 'POST', { label: 'Extra check' })).status, 409);
});
test('release list is newest first', async () => {
  const first = await create();
  const second = await call('/releases', 'POST', { name: 'Second', version: 'v2' });
  await Release.updateOne({ _id: first._id }, { $set: { createdAt: new Date('2020-01-01') } }, { timestamps: false });
  const list = (await call('/releases')).body;
  assert.deepEqual(list.map(r => r._id), [second.body._id, first._id]);
});
