import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { e2eUsers, skipManagerOnboarding } from './credentials.js';

const outDir = path.join(process.cwd(), 'docs/visual/manager/desk-structure');
const viewports = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 425, height: 898 },
  { width: 768, height: 898 },
  { width: 1024, height: 898 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];
const shotWidths = new Set([320, 390, 768, 1024, 1440, 1920]);

async function scrollDesk(page, where) {
  await page.evaluate((place) => {
    const scroller = document.querySelector('.dashboard-shell-content');
    const style = scroller ? getComputedStyle(scroller) : null;
    const inner = style && (style.overflowY === 'auto' || style.overflowY === 'scroll');
    const node = inner && scroller ? scroller : document.scrollingElement;
    if (!node) return;
    const max = Math.max(0, node.scrollHeight - node.clientHeight);
    node.scrollTop = place === 'top' ? 0 : place === 'mid' ? max / 2 : max;
  }, where);
}

test('manager work desk responsive', async ({ page }) => {
  fs.mkdirSync(outDir, { recursive: true });
  await skipManagerOnboarding(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  const cookies = page.getByRole('button', { name: 'Принять всё' });
  if (await cookies.isVisible().catch(() => false)) await cookies.click();
  await page.locator('#loginIdentifier').fill(e2eUsers.manager.email);
  await page.locator('#loginPassword').fill(e2eUsers.manager.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/dashboard\/manager/, { timeout: 20_000 });

  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.getByRole('button', { name: 'Переключить на тёмную тему' }).click();
    }
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto('/dashboard/manager');
      await page.getByRole('heading', { level: 1, name: 'Рабочий стол' }).waitFor({ timeout: 20_000 });
      await scrollDesk(page, 'top');
      if (viewport.width >= 1280) {
        const beside = await page.evaluate(() => {
          const schedule = document.querySelector('.desk-schedule')?.getBoundingClientRect();
          const queue = document.querySelector('.desk-main')?.getBoundingClientRect();
          return Boolean(schedule && queue && schedule.left > queue.left + 40);
        });
        expect(beside, `schedule beside queue ${viewport.width}`).toBe(true);
      }
      if (viewport.width <= 425) {
        const before = await page.evaluate(() => {
          const schedule = document.querySelector('.desk-schedule')?.getBoundingClientRect().top ?? 0;
          const queue = document.querySelector('.desk-main')?.getBoundingClientRect().top ?? 0;
          return schedule < queue;
        });
        expect(before, `schedule before queue ${viewport.width}`).toBe(true);
        await expect(page.locator('.desk-cards .desk-phone').first()).toBeVisible();
      }

      const overflow = await page.evaluate(() => {
        const scroller = document.querySelector('.dashboard-shell-content');
        return {
          doc: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
          pane: scroller ? scroller.scrollWidth > scroller.clientWidth + 1 : false,
        };
      });
      expect(overflow.doc, `document overflow ${viewport.width} ${theme}`).toBe(false);
      expect(overflow.pane, `pane overflow ${viewport.width} ${theme}`).toBe(false);

      if (viewport.width < 480) {
        await expect(page.locator('.dashboard-topbar-title-compact')).toHaveText('Автосервис');
        const titleClipped = await page.locator('.dashboard-topbar-title').evaluate((el) => el.scrollWidth > el.clientWidth + 1);
        expect(titleClipped, `title clipped ${viewport.width}`).toBe(false);
        await expect(page.locator('.desk-filter-picker')).toBeVisible();
      }

      const tab = page.locator('[data-manager-tabbar]');
      if (await tab.isVisible()) {
        await expect(page.locator('[data-tab-label]')).toHaveText(['Главная', 'Заявки', 'Чаты', 'Записи', 'Ещё']);
        const clipped = await page.locator('[data-tab-label]').evaluateAll((nodes) =>
          nodes.filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.textContent),
        );
        expect(clipped, `tab labels clipped ${viewport.width}`).toEqual([]);
        const gap = await page.evaluate(() => {
          const shell = document.querySelector('.dashboard-shell');
          const bar = document.querySelector('[data-manager-tabbar]');
          if (!shell || !bar) return 0;
          return bar.getBoundingClientRect().top - shell.getBoundingClientRect().bottom;
        });
        expect(gap, `reserved gap ${viewport.width}`).toBeLessThan(20);
        expect(gap, `shell under tab ${viewport.width}`).toBeGreaterThan(-2);
      }

      const newRequest = page.getByRole('button', { name: 'Новая заявка' });
      const wraps = await newRequest.evaluate((el) => el.scrollHeight > el.clientHeight + 2);
      expect(wraps, `new request wraps ${viewport.width}`).toBe(false);

      const clamp = await page.locator('.desk-cell-who a').first().evaluate((el) => getComputedStyle(el).webkitLineClamp);
      expect(clamp === 'none' || clamp === '' || clamp == null).toBeTruthy();

      for (const place of ['top', 'bottom']) {
        await scrollDesk(page, place);
        if (await tab.isVisible()) {
          const covered = await page.evaluate(() => {
            const bar = document.querySelector('[data-manager-tabbar]');
            const scroller = document.querySelector('.dashboard-shell-content');
            if (!bar || !scroller) return [];
            const limit = bar.getBoundingClientRect().top;
            const view = scroller.getBoundingClientRect();
            return [...document.querySelectorAll('.desk-row-actions')].flatMap((node) => {
              const box = node.getBoundingClientRect();
              const top = Math.max(box.top, view.top);
              const bottom = Math.min(box.bottom, view.bottom);
              const onScreen = bottom - top > 1 && box.width > 0;
              return onScreen && bottom > limit + 1 ? [Math.round(bottom)] : [];
            });
          });
          expect(covered, `actions under tab at ${place} ${viewport.width} ${theme}`).toEqual([]);
        }
      }

      const overlap = await page.locator('.desk-table .desk-row-actions').first().evaluate((row) => {
        const boxes = [...row.children].map((node) => node.getBoundingClientRect()).filter((box) => box.width > 0);
        for (let i = 0; i < boxes.length; i += 1) {
          for (let j = i + 1; j < boxes.length; j += 1) {
            const a = boxes[i];
            const b = boxes[j];
            const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (x > 1 && y > 1) return true;
          }
        }
        return false;
      });
      expect(overlap, `action overlap ${viewport.width}`).toBe(false);

      if (shotWidths.has(viewport.width)) {
        for (const place of ['top', 'mid', 'bottom']) {
          await scrollDesk(page, place);
          await page.screenshot({
            path: path.join(outDir, `desk-${viewport.width}-${theme}-${place}.png`),
            fullPage: false,
          });
        }
      }
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  const lightTheme = page.getByRole('button', { name: 'Переключить на светлую тему' });
  if (await lightTheme.isVisible().catch(() => false)) await lightTheme.click();
  await page.goto('/dashboard/manager');
  await page.getByRole('heading', { level: 1, name: 'Рабочий стол' }).waitFor();
  for (const label of ['Актуальные', 'Давно необработанные', 'Срочные', 'Ждут ответа', 'Сообщения', 'С сайта']) {
    await page.getByRole('tab', { name: label, exact: true }).click();
    await expect(page.getByRole('tab', { name: label, exact: true })).toHaveAttribute('aria-selected', 'true');
  }
  await page.getByRole('tab', { name: 'Актуальные', exact: true }).click();
  await page.locator('.desk-filter-bar .desk-filter-help summary').click();
  await expect(page.locator('.desk-filter-bar .desk-filter-help p')).toContainText('выборк');

  await page.getByRole('tab', { name: 'Давно необработанные', exact: true }).click();
  await page.screenshot({ path: path.join(outDir, 'desk-1440-light-history.png'), fullPage: false });
  await page.locator('#desk-schedule-title').scrollIntoViewIfNeeded();
  await expect(page.locator('.desk-visits li, .desk-next').first()).toBeVisible();
  await page.screenshot({ path: path.join(outDir, 'desk-1440-light-schedule.png'), fullPage: false });
  await page.getByRole('tab', { name: 'Актуальные', exact: true }).click();
  const stats = page.locator('#desk-activity');
  await stats.scrollIntoViewIfNeeded();
  await page.getByText('Показатели сервиса за 7 дней').click();
  await page.screenshot({ path: path.join(outDir, 'desk-1440-light-stats.png'), fullPage: false });

  await page.locator('.desk-metric').first().click();
  await expect(page).toHaveURL(/\/dashboard\/manager\/requests/);
  await page.goto('/dashboard/manager');
  await page.getByRole('heading', { level: 1, name: 'Рабочий стол' }).waitFor();
  const menu = page.locator('.desk-menu').first();
  if (await menu.count()) {
    await menu.locator('summary').click();
    await page.screenshot({ path: path.join(outDir, 'desk-1440-light-menu.png'), fullPage: false });
    await menu.locator('summary').click();
  }
  const phone = page.locator('.desk-phone').first();
  if (await phone.count()) await phone.click();
  await page.locator('.desk-cell-who a').first().click();
  await expect(page).toHaveURL(/\/dashboard\/manager\/(requests|contacts)/);
  await page.goto('/dashboard/manager');
  await page.getByRole('heading', { level: 1, name: 'Рабочий стол' }).waitFor();
  await page.getByRole('link', { name: /диагностику ИИ/ }).click();
  await expect(page).toHaveURL(/ai/);
  await page.goto('/dashboard/manager');
  await page.getByRole('link', { name: /Ошибки CRM/ }).click();
  await expect(page.getByRole('heading', { name: 'Последние события' })).toBeVisible();
  await page.getByRole('button', { name: 'Обновить' }).click();
  await page.getByRole('button', { name: 'Новая заявка' }).click();
  await expect(page.getByText('Приём без ИИ')).toBeVisible();
  await page.getByRole('button', { name: 'Закрыть' }).click();

  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/dashboard/manager');
  await page.getByRole('heading', { level: 1, name: 'Рабочий стол' }).waitFor();
  const select = page.locator('.desk-filter-picker select');
  for (const value of ['urgent', 'unanswered', 'messages', 'site', 'all']) {
    await select.selectOption(value);
    await expect(select).toHaveValue(value);
  }
  await page.getByRole('button', { name: 'Поиск' }).click();
  await expect(page.getByPlaceholder(/Разделы|фильтр/i)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Меню пользователя' }).click();
  await expect(page.getByRole('group', { name: 'Язык' })).toBeVisible();
  await page.keyboard.press('Escape');
});
