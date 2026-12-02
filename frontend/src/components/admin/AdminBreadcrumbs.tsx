import { useLocation } from 'react-router-dom';
import { Breadcrumbs } from '../layout/dashboard/Breadcrumbs';
import { resolveAdminBreadcrumbs } from '../../config/adminRoutes';
import { useI18n } from '../../i18n/I18nProvider';

export function AdminBreadcrumbs() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  const items = resolveAdminBreadcrumbs(pathname).map((item) => ({
    ...item,
    label: t(item.label),
  }));
  if (pathname === '/dashboard/admin') return null;
  return <Breadcrumbs items={items} />;
}
