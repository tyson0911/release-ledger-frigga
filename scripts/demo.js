import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../server/app.js';
import { Release } from '../server/models/Release.js';

// Isolated, temporary database for a local demonstration. No existing data is touched.
const mongo = await MongoMemoryServer.create({ binary: { version: '8.0.12' } });
await mongoose.connect(mongo.getUri());
await Release.init();
const checks = (statuses, notes) => ['Automated tests', 'Security review', 'Deployment plan']
  .map((label, i) => ({ label, status: statuses[i], note: notes[i] || '' }));
await Release.create([
  { name: 'Customer portal', version: 'v1.8.0', checks: checks(['passed', 'passed', 'passed'], ['CI run #184', 'Review complete', 'Runbook approved']) },
  { name: 'Billing service', version: 'v3.1.2', checks: checks(['failed', 'passed', 'pending'], ['Integration test needs a fix', 'Review complete', '']) },
  { name: 'Checkout API', version: 'v2.4.0', checks: checks(['passed', 'passed', 'pending'], ['CI run #201 passed', 'Review complete', '']) }
]);
const server = createApp({ serveClient: true }).listen(4000, '127.0.0.1', () => console.log('Demo at http://127.0.0.1:4000'));
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  server.close(async () => { await mongoose.disconnect(); await mongo.stop(); process.exit(0); });
}
process.on('SIGINT', stop); process.on('SIGTERM', stop);
