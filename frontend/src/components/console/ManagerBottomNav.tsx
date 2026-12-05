import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BrainCircuit,
  CalendarDays,
  CircleHelp,
  ClipboardList,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Search,
  User,
  Users,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { useI18n } from '../../i18n/I18nProvider';
import { LocaleSwitcher } from '../layout/LocaleSwitcher';
import { isDashboardNavItemActive } from '../../lib/dashboardNavActive';
import { cn } from '../../lib/utils';
import { Button } from './ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from './ui/sheet';

type NavBadges = Record<string, number>;

const MAIN_TABS = [
  { id: 'desk', label: 'dashMgrDesk', short: 'tabDeskShort', to: '/dashboard/manager', icon: LayoutDashboard, end: true },
  { id: 'requests', label: 'dashMgrQueue', short: 'tabQueueShort', to: '/dashboard/manager/requests', icon: ClipboardList },
  { id: 'messages', label: 'dashMgrMessages', short: 'tabMessagesShort', to: '/dashboard/manager/messages', icon: MessageSquare },
  { id: 'calendar', label: 'dashMgrCalendar', short: 'tabCalendarShort', to: '/dashboard/manager/calendar', icon: CalendarDays },
] as const;

const MORE_LINKS = [
  { id: 'clients', label: 'dashMgrClients', to: '/dashboard/manager/clients', icon: Users },
  { id: 'contacts', label: 'dashMgrContacts', to: '/dashboard/manager/contacts', icon: Inbox },
  { id: 'ai-quality', label: 'dashMgrAi', to: '/dashboard/manager/ai-quality', icon: BrainCircuit },
  { id: 'help', label: 'dashMgrHelp', to: '/dashboard/manager/help', icon: CircleHelp },
  { id: 'manager-profile', label: 'dashMgrProfile', to: '/dashboard/manager/profile', icon: User },
] as const;

function formatBadge(value?: number) {
  if (!value) return null;
  return value > 99 ? '99+' : String(value);
}

export function ManagerBottomNav({
  badges = {},
  onCommandPalette,
  onHelp,
}: {
  badges?: NavBadges;
  onCommandPalette?: () => void;
  onHelp?: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { t } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);

  const allManagerPaths = useMemo(
    () => [...MAIN_TABS.map((item) => item.to), ...MORE_LINKS.map((item) => item.to)],
    [],
  );

  const moreRouteActive = MORE_LINKS.some((item) =>
    isDashboardNavItemActive(location.pathname, item.to, allManagerPaths),
  );
  const moreBadgeCount = (badges.contacts || 0) + (badges['ai-quality'] || 0) + (badges.clients || 0);
  const moreBadge = formatBadge(moreBadgeCount);

  return (
    <>
      <nav
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 hidden max-[920px]:flex"
        aria-label={t('managerTabs')}
      >
        <div
          data-manager-tabbar=""
          className="pointer-events-auto flex w-full border-t border-border bg-card/95 pt-1 backdrop-blur-md supports-[backdrop-filter]:bg-card/88"
          style={{ paddingBottom: 'max(0.35rem, env(safe-area-inset-bottom, 0px))' }}
        >
          {MAIN_TABS.map((item) => {
            const Icon = item.icon;
            const badge = formatBadge(badges[item.id]);
            const isActive = isDashboardNavItemActive(location.pathname, item.to, allManagerPaths);
            return (
              <Link
                key={item.id}
                to={item.to}
                aria-label={t(item.label)}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  'relative flex min-h-11 min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] leading-none text-muted-foreground no-underline transition-[color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
                  isActive && 'font-semibold text-primary',
                )}
              >
                {isActive ? (
                  <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-primary" aria-hidden />
                ) : null}
                <span className="relative inline-flex">
                  <Icon size={20} strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
                  {badge ? (
                    <span className="absolute -top-1.5 -right-2.5 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground tabular-nums">
                      {badge}
                    </span>
                  ) : null}
                </span>
                <span data-tab-label="" className="max-w-full whitespace-nowrap text-center">
                  {t(item.short)}
                </span>
              </Link>
            );
          })}
          <button
            type="button"
            className={cn(
              'relative flex min-h-11 min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-0.5 border-0 bg-transparent px-0.5 text-[11px] leading-none text-muted-foreground transition-[color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
              (moreOpen || moreRouteActive) && 'font-semibold text-primary',
            )}
            aria-label={t('more')}
            aria-expanded={moreOpen}
            aria-controls="manager-more-sheet"
            onClick={() => setMoreOpen(true)}
          >
            {moreOpen || moreRouteActive ? (
              <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-primary" aria-hidden />
            ) : null}
            <span className="relative inline-flex">
              <MoreHorizontal size={20} strokeWidth={moreOpen || moreRouteActive ? 2.25 : 1.75} aria-hidden />
              {moreBadge ? (
                <span className="absolute -top-1.5 -right-2.5 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground tabular-nums">
                  {moreBadge}
                </span>
              ) : null}
            </span>
            <span data-tab-label="" className="max-w-full whitespace-nowrap text-center">
              {t('more')}
            </span>
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          id="manager-more-sheet"
          side="bottom"
          className="gap-2 rounded-t-xl px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3"
        >
          <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-border" aria-hidden />
          <SheetHeader className="p-0 pb-1">
            <SheetTitle>{t('more')}</SheetTitle>
            <SheetDescription className="sr-only">Сообщения с сайта, качество ИИ, профиль и выход</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-0.5">
            {MORE_LINKS.map((item) => {
              const Icon = item.icon;
              const badge = formatBadge(badges[item.id]);
              const active = isDashboardNavItemActive(location.pathname, item.to, allManagerPaths);
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  onClick={() => setMoreOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-foreground no-underline transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.98]',
                    active && 'bg-primary/10 font-medium',
                  )}
                >
                  <Icon size={18} className={cn('shrink-0 text-muted-foreground', active && 'text-primary')} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{t(item.label)}</span>
                  {badge ? (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
            {onHelp ? (
              <button
                type="button"
                className="flex min-h-11 items-center gap-3 rounded-lg border-0 bg-transparent px-3 text-left text-sm text-foreground transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.98]"
                onClick={() => {
                  setMoreOpen(false);
                  onHelp();
                }}
              >
                <CircleHelp size={18} className="shrink-0 text-muted-foreground" aria-hidden />
                {t('help')}
              </button>
            ) : null}
            {onCommandPalette ? (
              <button
                type="button"
                className="flex min-h-11 items-center gap-3 rounded-lg border-0 bg-transparent px-3 text-left text-sm text-foreground transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.98]"
                onClick={() => {
                  setMoreOpen(false);
                  onCommandPalette();
                }}
              >
                <Search size={18} className="shrink-0 text-muted-foreground" aria-hidden />
                {t('search')}
              </button>
            ) : null}
            <Link
              to="/"
              onClick={() => setMoreOpen(false)}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-foreground no-underline transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent active:scale-[0.98]"
            >
              <Home size={18} className="shrink-0 text-muted-foreground" aria-hidden />
              {t('toSite')}
            </Link>
            <div className="flex min-h-11 items-center justify-between gap-3 px-3">
              <span className="text-sm text-foreground">{t('langSwitcher')}</span>
              <LocaleSwitcher />
            </div>
            <Button
              type="button"
              variant="ghost"
              className="h-11 justify-start px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                setMoreOpen(false);
                void logout().then(() => navigate('/login'));
              }}
            >
              <LogOut />
              {t('logout')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
