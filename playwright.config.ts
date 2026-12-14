import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:4185/';

export default defineConfig({
  testDir: './tests/browser',
  use: { baseURL: url, channel: process.env.BROWSER_CHANNEL },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 850 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: { command: 'npm run preview -- --port 4185 --strictPort', url },
});
