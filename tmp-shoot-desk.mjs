import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const out = '/home/demo/car-service-ai-assistant/docs/visual/manager/desk-command-2026-12-01';
const base = 'https://autoservice-demo.zernov.online';
const password = process.env.DEMO_MANAGER_PASSWORD;
if (!password) throw new Error('missing password');

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(30000);

await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
const accept = page.getByRole('button', { name: 'Принять всё' });
if (await accept.count()) await accept.click();
await page.getByLabel('Телефон или почта').fill('manager@example.local');
await page.getByLabel('Пароль').fill(password);
await page.getByRole('button', { name: 'Войти', exact: true }).click();
await page.waitForURL('**/dashboard/manager**');
await page.getByRole('heading', { name: 'Рабочий стол' }).waitFor();
await page.waitForTimeout(600);

const overflow = async () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const metrics = async (name) => {
  const data = await page.evaluate(() => {
    const cell = document.querySelector('.desk-cell-text');
    const rail = document.querySelector('.desk-rail');
    const queue = document.querySelector('.desk-queue');
    const schedule = document.querySelector('.desk-schedule');
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      complaint: cell ? Math.round(cell.getBoundingClientRect().width) : null,
      queueTop: queue ? Math.round(queue.getBoundingClientRect().top) : null,
      scheduleTop: schedule ? Math.round(schedule.getBoundingClientRect().top) : null,
      railW: rail ? Math.round(rail.getBoundingClientRect().width) : null,
    };
  });
  console.log(name, JSON.stringify(data));
};

await page.screenshot({ path: `${out}/desktop-1440-dark-full.png`, fullPage: true });
await page.locator('.desk-schedule').screenshot({ path: `${out}/schedule-dark.png` });
await page.locator('.desk-table tbody tr').first().screenshot({ path: `${out}/queue-row-dark.png` });
await metrics('1440-dark');

await page.evaluate(() => document.querySelector('#desk-activity')?.scrollIntoView());
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/desktop-1440-dark-lower.png` });

await page.setViewportSize({ width: 1920, height: 1080 });
await page.waitForTimeout(300);
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${out}/desktop-1920-dark-full.png`, fullPage: true });
await metrics('1920-dark');

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${out}/mobile-390-dark-full.png`, fullPage: true });
await page.locator('.desk-card').first().screenshot({ path: `${out}/mobile-390-card.png` });
await page.locator('.desk-schedule').screenshot({ path: `${out}/mobile-390-schedule.png` });
await metrics('390-dark');

await page.setViewportSize({ width: 1440, height: 1000 });
await page.evaluate(() => window.scrollTo(0, 0));
await page.getByRole('button', { name: /светл/i }).click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/desktop-1440-light-full.png`, fullPage: true });
await page.locator('.desk-schedule').screenshot({ path: `${out}/schedule-light.png` });
await metrics('1440-light');

await page.getByRole('button', { name: 'EN' }).click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/desktop-1440-light-en.png` });

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/mobile-390-light-en.png`, fullPage: true });

const widths = [320, 360, 425, 768, 1024, 1280];
for (const width of widths) {
  await page.setViewportSize({ width, height: 900 });
  await page.waitForTimeout(150);
  const over = await overflow();
  console.log(`width ${width} overflow ${over}`);
  if (over > 1) console.log('OVERFLOW', width);
}

await browser.close();
