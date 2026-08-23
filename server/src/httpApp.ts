import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

// Works out to <repo>/client/dist whether running unbundled from
// server/src (dev, via tsx) or bundled to server/dist/index.js (prod,
// via esbuild) — both are two directories below the repo root.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

export function createHttpApp() {
  const app = express();
  app.get('/healthz', (_req, res) => res.json({ ok: true }));

  if (existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    // SPA fallback so deep links like /join/ABCD load the client, which
    // then does its own path-based routing.
    app.get('*', (_req, res) => {
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  return app;
}
