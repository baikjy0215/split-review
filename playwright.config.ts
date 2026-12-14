import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:4185/';
const apiUrl = 'http://127.0.0.1:4186/';

export default defineConfig({
  testDir: './tests/browser',
  use: { baseURL: url, channel: process.env.BROWSER_CHANNEL },
  projects: [
    { name: 'desktop', testIgnore: '**/shared.spec.ts', use: { viewport: { width: 1366, height: 850 } } },
    { name: 'phone', testIgnore: '**/shared.spec.ts', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'local-api', testMatch: '**/shared.spec.ts', use: { baseURL: apiUrl } },
  ],
  webServer: [
    { command: 'npm run preview -- --port 4185 --strictPort', url },
    {
      command: 'node node_modules/vite/bin/vite.js --config vite.api.config.ts --mode test --host 127.0.0.1 --port 4186 --strictPort',
      url: apiUrl + 'api/reviews/INV-2087',
    },
  ],
});
