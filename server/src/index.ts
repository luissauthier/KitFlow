import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { ensureSeeded } from './seed.js';

const port = Number(process.env.KITFLOW_API_PORT ?? 8787);
ensureSeeded();

const app = createApp();

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`KitFlow API listening on http://localhost:${info.port}`);
});
