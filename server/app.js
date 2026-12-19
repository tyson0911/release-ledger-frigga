import express from 'express';
import path from 'node:path';
import { releases } from './routes/releases.js';
import { HttpError } from './validation.js';

export function createApp({ serveClient = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/releases', releases);
  app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));
  if (serveClient) {
    const dist = path.resolve('dist');
    app.use(express.static(dist));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large.' });
    if (err.code === 11000) return res.status(409).json({ error: 'That version already exists. Enter a different version tag.' });
    if (err.name === 'ValidationError') return res.status(400).json({ error: 'Invalid release data.' });
    console.error('Request failed:', err.message);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });
  return app;
}
