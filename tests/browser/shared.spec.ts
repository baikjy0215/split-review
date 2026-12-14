import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

test('two tabs reconcile a stale document and a lost response without recording twice', async ({ page, context, request }) => {
  const other = await context.newPage();
  const path = './?invoice=INV-2087#workspace';
  await page.goto(path);
  await other.goto(path);
  for (const tab of [page, other]) {
    await tab.getByRole('button', { name: 'Review supplier breakdown' }).click();
  }
  await page.getByRole('button', { name: 'Compare breakdown' }).click();
  await expect(page.getByRole('button', { name: 'Accept split' })).toBeEnabled();
  await other.getByRole('button', { name: 'Compare breakdown' }).click();
  await expect(other.getByRole('alert')).toContainText('Another tab changed this invoice');

  const keys: string[] = [];
  await page.route('**/api/reviews/INV-2087', async route => {
    const key = await route.request().headerValue('idempotency-key');
    if (key) keys.push(key);
    if (keys.length === 1) {
      // Let SQLite commit, then lose only the response to the browser.
      const original = await route.fetch();
      expect(original.ok()).toBe(true);
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.getByRole('button', { name: 'Accept split' }).click();
  await expect(page.getByRole('heading', { name: 'Split recorded' })).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);

  await other.getByRole('button', { name: 'Accept split' }).click();
  await expect(other.getByRole('heading', { name: 'Split recorded' })).toBeVisible();
  const saved = await (await request.get('./api/reviews/INV-2087')).json();
  expect(saved.revision).toBe(2);
  await other.getByRole('button', { name: 'View record' }).click();
  const downloading = other.waitForEvent('download');
  await other.getByRole('link', { name: 'Download JSON' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('INV-2087-split.json');
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(exported).toEqual(saved.draft.record);
  expect(exported.lines[0]).toMatchObject({ service: 'Account setup', appliedCents: 70000, openAfterCents: 10000 });
});
