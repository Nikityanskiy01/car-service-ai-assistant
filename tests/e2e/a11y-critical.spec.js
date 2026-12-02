import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { e2eUsers, skipManagerOnboarding } from './credentials.js';

async function expectNoBlockingA11y(page, { includeContrast = false } = {}) {
  const builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']);
  if (!includeContrast) builder.disableRules(['color-contrast']);
  const results = await builder.analyze();
  const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  const summary = blocking
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join('; ')}`)
    .join('\n');
  expect(blocking, summary).toEqual([]);
}

async function dismissCookies(page) {
  const accept = page.getByRole('button', { name: 'Принять всё' });
  if (await accept.isVisible().catch(() => false)) {
    await accept.click();
  }
}

async function login(page, email, password) {
  await page.goto('/login');
  await dismissCookies(page);
  await page.getByLabel('Телефон или почта').fill(email);
  await page.locator('#loginPassword').fill(password);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
}

test.describe('a11y critical pages', () => {
  test('home', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Узнайте причину неисправности/i })).toBeVisible();
    await expectNoBlockingA11y(page);
  });

  test('consult', async ({ page }) => {
    await page.goto('/consult');
    await dismissCookies(page);
    await expect(page.getByRole('heading', { name: /диагностик/i })).toBeVisible();
    await expectNoBlockingA11y(page);
  });

  test('login', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Войти', exact: true })).toBeVisible();
    await expectNoBlockingA11y(page);
  });

  test('client overview', async ({ page }) => {
    await login(page, e2eUsers.client.email, e2eUsers.client.password);
    await page.goto('/dashboard/client');
    await expect(page.getByRole('heading', { name: 'Кабинет клиента' })).toBeVisible();
    await expectNoBlockingA11y(page);
  });

  test('manager queue', async ({ page }) => {
    await skipManagerOnboarding(page);
    await login(page, e2eUsers.manager.email, e2eUsers.manager.password);
    await page.goto('/dashboard/manager/requests');
    await expect(page.locator('h1, h2, .dashboard-topbar-title').first()).toBeVisible();
    await expectNoBlockingA11y(page, { includeContrast: true });
  });

  test('manager workdesk', async ({ page }) => {
    await skipManagerOnboarding(page);
    await login(page, e2eUsers.manager.email, e2eUsers.manager.password);
    await page.goto('/dashboard/manager');
    await expect(page.locator('h1, h2, .dashboard-topbar-title').first()).toBeVisible();
    await expectNoBlockingA11y(page, { includeContrast: true });
  });

  test('booking', async ({ page }) => {
    await page.goto('/booking');
    await expect(page.getByRole('heading', { name: 'Записаться в сервис' })).toBeVisible();
    await expectNoBlockingA11y(page);
  });

  test('register', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Регистрация' })).toBeVisible();
    await expectNoBlockingA11y(page);
  });
});
