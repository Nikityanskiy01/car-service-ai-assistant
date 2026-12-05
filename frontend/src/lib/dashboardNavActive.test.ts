import { describe, expect, it } from 'vitest';
import { isDashboardNavItemActive } from './dashboardNavActive';

const ADMIN_INTEGRATION_PATHS = [
  '/dashboard/admin/integrations',
  '/dashboard/admin/integrations/jobs',
  '/dashboard/admin/integrations/conflicts',
] as const;

describe('isDashboardNavItemActive', () => {
  it('highlights only Подключения for list and connection detail', () => {
    const list = '/dashboard/admin/integrations';
    const detail = '/dashboard/admin/integrations/1bb504d8-1476-4740-a559-ffa429318e83';

    expect(isDashboardNavItemActive(list, '/dashboard/admin/integrations', ADMIN_INTEGRATION_PATHS)).toBe(true);
    expect(isDashboardNavItemActive(list, '/dashboard/admin/integrations/jobs', ADMIN_INTEGRATION_PATHS)).toBe(
      false,
    );
    expect(isDashboardNavItemActive(detail, '/dashboard/admin/integrations', ADMIN_INTEGRATION_PATHS)).toBe(true);
    expect(isDashboardNavItemActive(detail, '/dashboard/admin/integrations/jobs', ADMIN_INTEGRATION_PATHS)).toBe(
      false,
    );
  });

  it('highlights only Очередь and Конфликты on their routes', () => {
    const jobs = '/dashboard/admin/integrations/jobs';
    const conflicts = '/dashboard/admin/integrations/conflicts';

    expect(isDashboardNavItemActive(jobs, '/dashboard/admin/integrations/jobs', ADMIN_INTEGRATION_PATHS)).toBe(true);
    expect(isDashboardNavItemActive(jobs, '/dashboard/admin/integrations', ADMIN_INTEGRATION_PATHS)).toBe(false);

    expect(
      isDashboardNavItemActive(conflicts, '/dashboard/admin/integrations/conflicts', ADMIN_INTEGRATION_PATHS),
    ).toBe(true);
    expect(isDashboardNavItemActive(conflicts, '/dashboard/admin/integrations', ADMIN_INTEGRATION_PATHS)).toBe(false);
    expect(isDashboardNavItemActive(conflicts, '/dashboard/admin/integrations/jobs', ADMIN_INTEGRATION_PATHS)).toBe(
      false,
    );
  });

  it('picks the longest prefix among admin roots', () => {
    const paths = ['/dashboard/admin', '/dashboard/admin/analytics'] as const;

    expect(isDashboardNavItemActive('/dashboard/admin', '/dashboard/admin', paths)).toBe(true);
    expect(isDashboardNavItemActive('/dashboard/admin', '/dashboard/admin/analytics', paths)).toBe(false);
    expect(isDashboardNavItemActive('/dashboard/admin/analytics', '/dashboard/admin/analytics', paths)).toBe(true);
    expect(isDashboardNavItemActive('/dashboard/admin/analytics', '/dashboard/admin', paths)).toBe(false);
  });

  it('picks the longest prefix for client cabinet sections', () => {
    const paths = ['/dashboard/client', '/dashboard/client/cases', '/dashboard/client/bookings'] as const;

    expect(isDashboardNavItemActive('/dashboard/client/cases', '/dashboard/client/cases', paths)).toBe(true);
    expect(isDashboardNavItemActive('/dashboard/client/cases', '/dashboard/client', paths)).toBe(false);
    expect(isDashboardNavItemActive('/dashboard/client', '/dashboard/client', paths)).toBe(true);
  });

  it('ignores query string (pathname only)', () => {
    const path = '/dashboard/admin/integrations/abc?tab=sync';
    expect(
      isDashboardNavItemActive(path, '/dashboard/admin/integrations', ADMIN_INTEGRATION_PATHS),
    ).toBe(true);
  });
});