import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, ClipboardList, LayoutDashboard, MoreHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { useI18n } from '../../i18n/I18nProvider';
import { isDashboardNavItemActive } from '../../lib/dashboardNavActive';

type Props = {
  unreadCases?: number;
};

const MAIN_ITEMS = [
  { id: 'home', label: 'dashClientHome', to: '/dashboard/client', icon: LayoutDashboard, end: true },
  { id: 'cases', label: 'dashClientCases', to: '/dashboard/client/cases', icon: ClipboardList },
  { id: 'bookings', label: 'dashClientBookings', to: '/dashboard/client/bookings', icon: CalendarDays },
] as const;

export function ClientBottomNav({ unreadCases = 0 }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { t } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);

  const mainNavPaths = useMemo(() => MAIN_ITEMS.map((item) => item.to), []);

  return (
    <>
      {moreOpen ? (
        <button
          type="button"
          className="client-bottom-nav-backdrop"
          aria-label={t('closeMenu')}
          onClick={() => setMoreOpen(false)}
        />
      ) : null}
      <nav className="client-bottom-nav" aria-label={t('navMobile')}>
        {MAIN_ITEMS.map((item) => {
          const Icon = item.icon;
          const badge = item.id === 'cases' ? unreadCases : 0;
          const active = isDashboardNavItemActive(location.pathname, item.to, mainNavPaths);
          return (
            <Link
              key={item.id}
              to={item.to}
              className={`client-bottom-nav-item${active ? ' is-active' : ''}`}
              onClick={() => setMoreOpen(false)}
            >
              <span className="client-bottom-nav-icon" aria-hidden>
                <Icon size={20} />
                {badge > 0 ? <span className="client-bottom-nav-dot">{badge > 9 ? '9+' : badge}</span> : null}
              </span>
              <span>{t(item.label)}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={`client-bottom-nav-item${moreOpen ? ' is-active' : ''}`}
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <span className="client-bottom-nav-icon" aria-hidden>
            <MoreHorizontal size={20} />
          </span>
          <span>{t('more')}</span>
        </button>
      </nav>

      {moreOpen ? (
        <div className="client-bottom-more" role="menu">
          <Link to="/dashboard/client/vehicles" role="menuitem" onClick={() => setMoreOpen(false)}>
            {t('dashClientVehicles')}
          </Link>
          <Link to="/dashboard/client/profile" role="menuitem" onClick={() => setMoreOpen(false)}>
            {t('profile')}
          </Link>
          <Link to="/consult" role="menuitem" onClick={() => setMoreOpen(false)}>
            {t('dashClientConsult')}
          </Link>
          <Link to="/services" role="menuitem" onClick={() => setMoreOpen(false)}>
            Каталог услуг
          </Link>
          <Link to="/" role="menuitem" onClick={() => setMoreOpen(false)}>
            {t('toSite')}
          </Link>
          <button
            type="button"
            role="menuitem"
            className="client-bottom-more-logout"
            onClick={() => {
              setMoreOpen(false);
              void logout();
              navigate('/login');
            }}
          >
            {t('logout')}
          </button>
        </div>
      ) : null}
    </>
  );
}
