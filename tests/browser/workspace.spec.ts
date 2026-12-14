import { test, expect } from '@playwright/test';

test('correct a shortfall, inspect the evidence and accept once', async ({ page }, info) => {
  await page.goto('./?invoice=INV-2086#workspace');
  const accept = page.getByRole('button', { name: 'Accept split' });
  const edit = page.getByRole('button', { name: 'Edit invoice' });
  const result = page.getByRole('region', { name: 'Review decision' });
  const order = page.getByRole('table', { name: 'Purchase order' });
  const amount = page.getByLabel('Invoice total (USD)');
  await expect(result.getByRole('heading', { name: '$300 shortfall' })).toBeVisible();
  await expect(accept).toBeDisabled();
  if (info.project.name === 'phone') {
    await page.getByRole('button', { name: /See details/ }).click();
    await expect(accept).toBeInViewport();
  }
  await edit.click();
  await amount.fill('1,700.009');
  await page.getByRole('button', { name: 'Compare changes' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await amount.fill('1,700');
  await amount.press('Enter');
  await expect(result.getByRole('heading', { name: 'Suggested split' })).toBeFocused();
  const rows = result.getByRole('listitem');
  await expect(rows.filter({ hasText: 'Data migration' })).toContainText('$900');
  await expect(rows.filter({ hasText: 'Account setup' })).toContainText('$800');
  await page.getByText('Inspect matching evidence').click();
  await expect(page.getByText(/Closest example/)).toHaveCount(2);
  await accept.click();
  await expect(order.getByRole('cell', { name: '$0', exact: true })).toHaveCount(2);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Split recorded' })).toBeVisible();
  await expect(accept).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset case' }).click();
  await expect(accept).toBeDisabled();
  await expect(order.getByRole('cell', { name: '$900' })).toBeVisible();
});

test('a same-price service substitution blocks acceptance and cancel preserves the draft', async ({ page }) => {
  await page.goto('./');
  const accept = page.getByRole('button', { name: 'Accept split' });
  const edit = page.getByRole('button', { name: 'Edit invoice' });
  await expect(accept).toBeEnabled();
  await page.getByRole('button', { name: 'Different service' }).click();
  await expect(accept).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Service mismatch' })).toBeVisible();
  await edit.click();
  await page.getByLabel('Second billed service').fill('Data import');
  await page.keyboard.press('Escape');
  await expect(edit).toBeFocused();
  await expect(accept).toBeDisabled();
  await edit.click();
  await expect(page.getByLabel('Second billed service')).toHaveValue('Priority support');
  await page.getByLabel('Second billed service').fill('Data import');
  await page.getByRole('button', { name: 'Compare changes' }).click();
  await expect(accept).toBeEnabled();
  await expect(page.getByText('Manually edited invoice')).toBeVisible();
  await page.getByRole('link', { name: 'Product brief' }).click();
  await expect(page.locator('article h1')).toHaveText('Product brief');
  await page.getByRole('link', { name: 'Architecture', exact: true }).first().click();
  await expect(page.locator('article img')).toBeVisible();
  await expect.poll(() => page.locator('article img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Workspace' }).click();
  await expect(page.getByText('INV-2085', { exact: true })).toBeVisible();
  await expect(accept).toBeEnabled();
});

test('falls back to memory when tab storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('Storage blocked'); } });
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Accept split' }).click();
  await expect(page.getByText(/Tab storage is unavailable/)).toBeVisible();
  await page.getByRole('button', { name: 'Used balance' }).click();
  await page.getByRole('button', { name: 'Matching services' }).click();
  await expect(page.getByRole('heading', { name: 'Split recorded' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Accept split' })).toBeEnabled();
});

test('an unavailable model prevents acceptance without blocking the documentation', async ({ page }) => {
  await page.route('**/model/vectors.bin', route => route.abort());
  await page.goto('./');
  await expect(page.getByText(/Could not load the matching model/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accept split' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Architecture' }).click();
  await expect(page.getByRole('link', { name: 'Full-size diagram' })).toHaveAttribute('href', /backend-flow-.*\.svg$/);
  await page.unroute('**/model/vectors.bin');
  await page.getByRole('link', { name: 'Workspace' }).click();
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(page.getByRole('button', { name: 'Accept split' })).toBeEnabled();
});

test('a correction requires comparison, then a separate acceptance', async ({ page }) => {
  await page.goto('./?invoice=INV-2086#workspace');
  const open = page.getByRole('button', { name: 'Review supplier correction' });
  const accept = page.getByRole('button', { name: 'Accept split' });
  await open.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('$1,700')).toBeVisible();
  await expect(dialog.getByText('$2,000')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await expect(accept).toBeDisabled();
  await open.click();
  await page.getByRole('button', { name: 'Compare correction' }).click();
  await expect(accept).toBeEnabled();
  await expect(page.getByText(/Supplier correction · INV-2086-R1/)).toBeVisible();
  await accept.click();
  await page.getByRole('button', { name: 'View record' }).click();
  await expect(dialog.getByText(/Supplier correction INV-2086-R1/)).toBeVisible();
  await expect(dialog.getByRole('row', { name: /Total/ }).getByRole('cell')).toHaveText(['$1,700', '$1,700', '$0']);
});

test('a partial invoice leaves the unused amount open on each line after reload', async ({ page }) => {
  await page.goto('./?invoice=INV-2087#workspace');
  const accept = page.getByRole('button', { name: 'Accept split' });
  await expect(accept).toBeDisabled();
  await page.getByRole('button', { name: 'Review supplier breakdown' }).click();
  await expect(page.getByRole('row', { name: /Data import/ })).toContainText('$900');
  await page.getByRole('button', { name: 'Compare breakdown' }).click();
  await expect(page.getByText('$100 left')).toBeVisible();
  await expect(page.getByText('$300 left')).toBeVisible();
  await accept.click();
  await page.reload();

  const order = page.getByRole('table', { name: 'Purchase order' });
  await expect(order.getByRole('row', { name: /Account setup/ }).getByRole('cell')).toHaveText(['$800', '$700', '$100']);
  await expect(order.getByRole('row', { name: /Data migration/ }).getByRole('cell')).toHaveText(['$1,200', '$900', '$300']);
  await page.getByRole('button', { name: 'View record' }).click();
  const totals = page.getByRole('dialog').getByRole('row', { name: /Total/ });
  await expect(totals.getByRole('cell')).toHaveText(['$2,000', '$1,600', '$400']);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Reset case' }).click();
  await expect(accept).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Review supplier breakdown' })).toBeVisible();
});
