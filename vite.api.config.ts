import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import { createStore, reviewApi } from './server/api.ts';

// Opt-in, loopback-only API. The database lives outside the served project.
export default defineConfig({
  define: { 'import.meta.env.REVIEW_API': 'true' },
  server: { cors: false },
  plugins: [{
    name: 'local-review-api',
    configureServer(server) {
      const testing = server.config.mode === 'test';
      const folder = join(homedir(), '.split-review');
      if (!testing) mkdirSync(folder, { recursive: true });
      const store = createStore(testing ? ':memory:' : join(folder, 'reviews.sqlite'));
      const handle = reviewApi(store);
      server.httpServer?.once('close', store.close);
      server.middlewares.use((req, res, next) => {
        if (req.url?.startsWith('/api/')) return handle(req, res);
        next();
      });
    },
  }],
});
