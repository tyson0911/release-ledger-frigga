import 'dotenv/config';
import mongoose from 'mongoose';
import { existsSync } from 'node:fs';
import { createApp } from './app.js';
import { Release } from './models/Release.js';

if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in .env.');
await mongoose.connect(process.env.MONGODB_URI);
await Release.init();
const port = Number(process.env.PORT || 4000);
const server = createApp({ serveClient: existsSync('dist/index.html') }).listen(port, '127.0.0.1', () => {
  console.log(`ReleaseLedger API listening on port ${port}`);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => { await mongoose.disconnect(); process.exit(0); }));
}
