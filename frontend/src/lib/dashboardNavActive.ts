import type { DashboardNavItem } from '../config/dashboardNav';

function normalizePath(path: string): string {
  const trimmed = path.replace(/\/+$/, '');
  return trimmed || '/';
}

/**
 * Активен только самый длинный совпадающий маршрут из набора пунктов меню (точное совпадение или дочерний путь).
 * Устраняет двойную подсветку, когда, например, «Подключения» и «Конфликты» делят префикс /integrations.
 */
export function isDashboardNavItemActive(
  pathname: string,
  itemTo: string,
  allNavPaths: readonly string[],
): boolean {
  const path = normalizePath(pathname);
  const target = normalizePath(itemTo);

  const matching = allNavPaths.filter((peer) => {
    const base = normalizePath(peer);
    return path === base || path.startsWith(`${base}/`);
  });

  if (matching.length === 0) {
    return false;
  }

  const best = matching.reduce((longest, peer) =>
    normalizePath(peer).length > normalizePath(longest).length ? peer : longest,
  );

  return normalizePath(best) === target;
}

export function collectDashboardNavPaths(
  items: DashboardNavItem[],
  groups?: Array<{ items: DashboardNavItem[] }>,
): string[] {
  const list = groups ? groups.flatMap((group) => group.items) : items;
  return [...new Set(list.map((item) => item.to))];
}