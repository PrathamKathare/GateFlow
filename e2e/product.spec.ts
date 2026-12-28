import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';

const email = `e2e-${randomBytes(4).toString('hex')}@example.test`;
const password = randomBytes(18).toString('base64url');

test.afterAll(() => {
  execFileSync('node', ['scripts/remove-test-user.mjs', email]);
});

test('a new user protects an API and sees the limit work', async ({ page }) => {
  await test.step('sign up, sign out and back in', async () => {
    await page.goto('/signup');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: /create|sign up/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).not.toHaveURL(/\/dashboard/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: /sign in|log in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  await test.step('create a project and register an API', async () => {
    await page.goto('/dashboard/projects');
    await page.getByLabel('New project name').fill('E2E shop');
    await page
      .locator('form')
      .filter({ has: page.getByLabel('New project name') })
      .getByRole('button')
      .click();
    await expect(page.getByRole('combobox', { name: 'Project' })).toContainText('E2E shop');
    await page.goto('/dashboard/apis');
    await page.getByLabel('Name').fill('Sample');
    await page.getByLabel('Upstream URL').fill('http://localhost:8001');
    await page.getByRole('button', { name: 'Register API' }).click();
    await expect(page.getByRole('heading', { name: 'Sample' })).toBeVisible();
  });

  let key = '';
  await test.step('create a key, shown once', async () => {
    await page.goto('/dashboard/keys');
    await page.getByLabel('Key name').fill('e2e');
    await page.getByRole('button', { name: 'Create key' }).click();
    const shown = page.getByRole('alert').locator('code');
    await expect(shown).toBeVisible();
    key = (await shown.textContent()) ?? '';
    await page.reload();
    await expect(page.getByRole('heading', { name: 'e2e' })).toBeVisible();
    await expect(page.getByText(key)).toHaveCount(0);
  });

  await test.step('limit it to 5 a minute', async () => {
    await page.goto('/dashboard/limits');
    await page.getByLabel('Name').fill('five a minute');
    await page.getByLabel('Algorithm').selectOption('sliding_log');
    await page.getByLabel('Requests').fill('5');
    await page.getByRole('button', { name: 'Add policy' }).click();
    await expect(page.getByText('five a minute')).toBeVisible();
  });

  await test.step('20 requests: 5 pass, 15 are refused', async () => {
    // The gateway learns of new policies within moments.
    await page.waitForTimeout(1000);
    await page.goto('/dashboard/playground');
    await page.getByLabel(/API key/).fill(key);
    await page.getByRole('button', { name: 'Send 20 at once' }).click();
    await expect(page.getByRole('heading', { name: '5 × 200, 15 × 429' })).toBeVisible();
  });

  await test.step('a revoked key stops working', async () => {
    await page.goto('/dashboard/keys');
    await page.getByRole('button', { name: 'Revoke', exact: true }).click();
    await page.getByRole('button', { name: /Revoke now/ }).click();
    await expect(page.getByText('Key revoked.')).toBeVisible();
    await page.waitForTimeout(1000);
    await page.goto('/dashboard/playground');
    await page.getByLabel(/API key/).fill(key);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('heading', { name: '1 × 401' })).toBeVisible();
  });
});
