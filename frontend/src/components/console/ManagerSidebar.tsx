import { useMemo, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Car, PanelLeft } from 'lucide-react';
import type { DashboardNavItem } from '../../config/dashboardNav';
import { useProductConfig } from '../../config/ProductConfigProvider';
import { useI18n } from '../../i18n/I18nProvider';
import { collectDashboardNavPaths, isDashboardNavItemActive } from '../../lib/dashboardNavActive';

type ManagerSidebarProps = {
  items: DashboardNavItem[];
  badges?: Record<string, number>;
  mobileOpen: boolean;
  onMobileClose: () => void;
};

export function ManagerSidebar({ items, badges = {}, mobileOpen, onMobileClose }: ManagerSidebarProps) {
  const productConfig = useProductConfig();
  const { t } = useI18n();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('managerSidebarCollapsed') === '1');
  const primary = items.filter((item) => item.group !== 'dashGroupMore');
  const secondary = items.filter((item) => item.group === 'dashGroupMore');
  const allNavPaths = useMemo(() => collectDashboardNavPaths(items), [items]);

  function toggleCollapsed() {
    setCollapsed((value) => {
      localStorage.setItem('managerSidebarCollapsed', value ? '0' : '1');
      return !value;
    });
  }

  function renderLink(item: (typeof items)[number]) {
    const Icon = item.icon;
    const badge = badges[item.id] ?? item.badge;
    const active = isDashboardNavItemActive(location.pathname, item.to, allNavPaths);
    return (
      <Link
        key={item.id}
        to={item.to}
        onClick={onMobileClose}
        title={t(item.label)}
        className={`dashboard-sidebar-link${active ? ' active' : ''}`}
        aria-current={active ? 'page' : undefined}
      >
        <span className="dashboard-sidebar-link-icon">
          <Icon size={18} aria-hidden />
        </span>
        <span className="dashboard-sidebar-label">{t(item.label)}</span>
        {badge ? <span className="dashboard-sidebar-badge">{badge > 99 ? '99+' : badge}</span> : null}
      </Link>
    );
  }

  return (
    <>
      <div
        className={`dashboard-sidebar-backdrop${mobileOpen ? ' open' : ''}`}
        onClick={onMobileClose}
        aria-hidden={!mobileOpen}
      />
      <aside
        className={`dashboard-sidebar${mobileOpen ? ' mobile-open' : ''}${collapsed ? ' collapsed' : ''}`}
        aria-label={t('managerNav')}
      >
        <div className="dashboard-sidebar-brand">
          <NavLink
            to="/"
            className="dashboard-sidebar-brand-link"
            onClick={onMobileClose}
            title={productConfig.productName}
          >
            <span className="dashboard-sidebar-logo" aria-hidden>
              <Car size={18} />
            </span>
            <span className="dashboard-sidebar-brand-text">{productConfig.productName}</span>
          </NavLink>
        </div>

        <nav className="dashboard-sidebar-nav" aria-label={t('cabinetSections')}>
          <p className="dashboard-sidebar-group-title">{t('dashGroupWork')}</p>
          {primary.map(renderLink)}
          {secondary.length ? <p className="dashboard-sidebar-group-title">{t('dashGroupMore')}</p> : null}
          {secondary.map(renderLink)}
        </nav>
        <button type="button" className="manager-sidebar-collapse" onClick={toggleCollapsed} aria-pressed={collapsed}>
          <PanelLeft size={16} aria-hidden />
          <span>{collapsed ? 'Развернуть' : 'Свернуть'}</span>
        </button>
      </aside>
    </>
  );
}
