import { test, expect } from '@playwright/test';
import { e2eUsers, skipManagerOnboarding } from './credentials.js';

async function loginManager(page) {
  await skipManagerOnboarding(page);
  await page.goto('/login');
  const accept = page.getByRole('button', { name: 'Принять всё' });
  if (await accept.isVisible().catch(() => false)) await accept.click();
  await page.getByLabel('Телефон или почта').fill(e2eUsers.manager.email);
  await page.locator('#loginPassword').fill(e2eUsers.manager.password);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
}

test.describe('manager shift happy path', () => {
  test('desk, queue search and calendar stay inside the cabinet', async ({ page }) => {
    await loginManager(page);
    await page.goto('/dashboard/manager');
    await expect(page.getByRole('heading', { name: /Смена/ })).toBeVisible();

    await page.goto('/dashboard/manager/requests');
    const search = page.getByRole('searchbox').or(page.getByPlaceholder(/телефон|клиент|авто/i)).first();
    if (await search.isVisible().catch(() => false)) {
      await search.fill('#');
    }
    await expect(page.locator('.queue-page, h1, h2').first()).toBeVisible();

    await page.goto('/dashboard/manager/calendar');
    await expect(page.getByRole('button', { name: /Создать запись/ })).toBeVisible();
    await expect(page.locator('a[href="/booking"]')).toHaveCount(0);
  });

  test('mobile queue cards expose select and call', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await loginManager(page);
    await page.goto('/dashboard/manager/requests');
    const cards = page.locator('.queue-card');
    const count = await cards.count();
    if (count >= 2) {
      await cards.nth(0).locator('input[type="checkbox"]').check();
      await cards.nth(1).locator('input[type="checkbox"]').check();
      await expect(page.getByText(/Выбрано: 2/)).toBeVisible();
      await page.getByRole('button', { name: 'Взять на себя' }).click();
    }
  });
});
