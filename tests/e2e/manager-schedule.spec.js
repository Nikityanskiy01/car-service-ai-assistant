import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { e2eUsers, skipManagerOnboarding } from './credentials.js';

const shots = path.join('/tmp/schedule-verify');
fs.mkdirSync(shots, { recursive: true });

async function login(page) {
  await skipManagerOnboarding(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem('car_service_theme_mode')) {
      localStorage.setItem('car_service_theme_mode', 'dark');
    }
  });
  await page.goto('/login');
  const accept = page.getByRole('button', { name: 'Принять всё' });
  if (await accept.isVisible().catch(() => false)) await accept.click();
  await page.getByLabel('Телефон или почта').fill(e2eUsers.manager.email);
  await page.locator('#loginPassword').fill(e2eUsers.manager.password);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  await page.goto('/dashboard/manager');
  await expect(page.getByRole('heading', { name: 'Расписание' })).toBeVisible();
}

async function setTheme(page, mode) {
  await page.evaluate((next) => {
    localStorage.setItem('car_service_theme_mode', next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
  }, mode);
}

test.describe('workdesk schedule', () => {
  test('timeline, counts, navigation and isolated quick action', async ({ page }) => {
    await login(page);
    const schedule = page.getByTestId('desk-schedule');
    await expect(schedule).toBeVisible();
    await expect(schedule.getByRole('link', { name: 'Открыть календарь' })).toHaveAttribute('href', /calendar/);
    await expect(schedule.getByTestId('agenda-now')).toContainText('Сейчас');

    const widths = [320, 390, 425, 768, 1024, 1440, 1920];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await schedule.evaluate((node) => node.scrollWidth > node.clientWidth + 1);
      expect(overflow, `overflow at ${width}`).toBe(false);
      const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      expect(pageOverflow, `page overflow at ${width}`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    const scheduleBox = await schedule.boundingBox();
    const queue = page.locator('.desk-main');
    const queueBox = await queue.boundingBox();
    expect(scheduleBox && queueBox && scheduleBox.y < queueBox.y).toBeTruthy();

    await page.reload();
    await expect(schedule).toBeVisible();
    const past = schedule.getByRole('button', { name: /Прошедшее время/ });
    if (await past.count()) {
      await expect(past).toHaveAttribute('aria-expanded', 'false');
      await schedule.screenshot({ path: path.join(shots, 'mobile-collapsed-dark.png') });
      await past.click();
      await expect(past).toHaveAttribute('aria-expanded', 'true');
      await schedule.screenshot({ path: path.join(shots, 'mobile-expanded-dark.png') });
    } else {
      await schedule.screenshot({ path: path.join(shots, 'mobile-collapsed-dark.png') });
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    if (await past.count()) {
      if ((await past.getAttribute('aria-expanded')) !== 'true') await past.click();
    }
    await schedule.screenshot({ path: path.join(shots, 'desktop-dark.png') });
    await schedule.screenshot({ path: path.join(shots, 'desktop-expanded-dark.png') });

    const times = await schedule.locator('[data-agenda-time]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-agenda-time')),
    );
    const stamps = times.map((value) => new Date(value).getTime());
    const sorted = [...stamps].sort((a, b) => a - b);
    expect(stamps).toEqual(sorted);
    const ids = await schedule.locator('[data-booking-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-booking-id')));
    expect(new Set(ids).size).toBe(ids.length);

    const defs = await schedule.locator('.agenda-stats dd').allTextContents();
    if (defs.length === 3) {
      expect(Number(defs[0])).toBe(ids.length);
    }

    const next = schedule.getByTestId('agenda-next');
    if (await next.count()) {
      await expect(next.getByText(/Через |Сейчас/)).toBeVisible();
      const name = (await next.locator('strong').innerText()).trim();
      await expect(schedule.getByText(name, { exact: true })).toHaveCount(1);
      await next.getByRole('button', { name: /Ближайшая запись/ }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);

      const actionButton = next.getByRole('button', { name: /Действия,/ });
      await actionButton.click();
      await expect(next.getByRole('menu')).toBeVisible();
      await schedule.screenshot({ path: path.join(shots, 'menu-dark.png') });
      await page.keyboard.press('Escape');
    }

    await setTheme(page, 'light');
    await page.setViewportSize({ width: 1440, height: 900 });
    await schedule.screenshot({ path: path.join(shots, 'desktop-light.png') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(schedule).toBeVisible();
    if (await past.count() && (await past.getAttribute('aria-expanded')) === 'true') {
      await past.click();
    }
    await schedule.screenshot({ path: path.join(shots, 'mobile-collapsed-light.png') });

    await page.setViewportSize({ width: 1440, height: 900 });
    await setTheme(page, 'dark');
    const confirm = schedule.getByRole('button', { name: 'Подтвердить' });
    if (await confirm.count()) {
      let patched = null;
      await page.route('**/api/bookings/**', async (route) => {
        if (route.request().method() !== 'PATCH') {
          await route.continue();
          return;
        }
        patched = route.request().postDataJSON();
        const current = patched || {};
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 'isolated-schedule-action',
            status: current.status || 'CONFIRMED',
            preferredAt: new Date(Date.now() + 30 * 60_000).toISOString(),
          }),
        });
      });
      await confirm.click();
      await expect.poll(() => patched).not.toBeNull();
      expect(patched.status).toBe('CONFIRMED');
      await page.unroute('**/api/bookings/**');
    }
  });
});
