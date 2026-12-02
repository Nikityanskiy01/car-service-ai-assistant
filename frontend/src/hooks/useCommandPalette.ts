import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminNavGroups, managerNavItems } from '../config/dashboardNav';
import { permissionForPath } from '../config/adminPermissions';
import { slaOverdueLabel } from '../lib/requestSla';
import { useProductConfig } from '../config/ProductConfigProvider';
import { useAdminPermission } from './useAdminPermission';
import { useI18n } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/messages';

export type CommandItem = {
  id: string;
  label: string;
  group: string;
  to: string;
  keywords?: string;
};

/** `null` — зона без палитры (кабинет клиента): хоткей не перехватывается. */
export type CommandZone = 'admin' | 'manager' | null;

function buildAdminItems(t: (key: MessageKey) => string): CommandItem[] {
  const items: CommandItem[] = [];
  for (const group of adminNavGroups) {
    for (const item of group.items) {
      const label = t(item.label);
      const groupLabel = t(group.title);
      items.push({
        id: item.id,
        label,
        group: groupLabel,
        to: item.to,
        keywords: `${label} ${groupLabel} ${item.label} ${group.title}`.toLowerCase(),
      });
    }
  }
  const quick = t('cmdGroupQuick');
  items.push(
    {
      id: 'cmd-new-requests',
      label: t('cmdNewRequests'),
      group: quick,
      to: '/dashboard/admin/operations/requests?status=NEW',
      keywords: 'новые заявки new очередь',
    },
    {
      id: 'cmd-analytics-funnel',
      label: t('cmdFunnel'),
      group: quick,
      to: '/dashboard/admin/analytics?tab=funnel',
      keywords: 'funnel воронка',
    },
    {
      id: 'cmd-conflicts',
      label: t('cmdCrmConflicts'),
      group: quick,
      to: '/dashboard/admin/integrations/conflicts',
      keywords: 'crm conflicts конфликты',
    },
    {
      id: 'cmd-export',
      label: t('cmdExportReports'),
      group: quick,
      to: '/dashboard/admin/analytics?tab=export',
      keywords: 'csv export экспорт',
    },
    {
      id: 'cmd-sessions',
      label: t('cmdActiveSessions'),
      group: quick,
      to: '/dashboard/admin/security/sessions',
      keywords: 'sessions сессии logout выход',
    },
    {
      id: 'cmd-flags',
      label: t('dashAdminFlags'),
      group: quick,
      to: '/dashboard/admin/site/flags',
      keywords: 'flags feature флаги',
    },
    {
      id: 'cmd-users',
      label: t('cmdUsersRoles'),
      group: quick,
      to: '/dashboard/admin/team/users',
      keywords: 'users роли сотрудники менеджеры',
    },
  );
  return items;
}

function buildManagerItems(t: (key: MessageKey) => string, slaMinutes: number): CommandItem[] {
  const items: CommandItem[] = managerNavItems.map((item) => {
    const label = t(item.label);
    return {
      id: item.id,
      label,
      group: t('dashGroupWork'),
      to: item.to,
      keywords:
        item.id === 'contacts'
          ? `${label} ${item.to} входящие обращения форма сайт сообщения contacts`.toLowerCase()
          : `${label} ${item.to} ${item.label}`.toLowerCase(),
    };
  });

  const sections = t('cabinetSections');
  const queue = t('dashMgrQueue');
  const calendar = t('dashMgrCalendar');
  const actions = t('cmdGroupActions');
  items.push(
    {
      id: 'cmd-help',
      label: t('cmdHelpCabinet'),
      group: sections,
      to: '/dashboard/manager/help',
      keywords: 'справка гайд помощь help подсказки как работать',
    },
    {
      id: 'cmd-new-requests',
      label: t('cmdNewRequests'),
      group: queue,
      to: '/dashboard/manager/requests?status=NEW',
      keywords: 'новые new заявки очередь',
    },
    {
      id: 'cmd-mine',
      label: t('cmdMyRequests'),
      group: queue,
      to: '/dashboard/manager/requests?scope=mine',
      keywords: 'мои my assigned назначены',
    },
    {
      id: 'cmd-sla',
      label: slaOverdueLabel(slaMinutes),
      group: queue,
      to: '/dashboard/manager/requests?sla=breached',
      keywords: 'sla просрочка breached горит',
    },
    {
      id: 'cmd-kanban',
      label: t('cmdKanban'),
      group: queue,
      to: '/dashboard/manager/requests?view=kanban',
      keywords: 'kanban канбан доска колонки статусы',
    },
    {
      id: 'cmd-feedback',
      label: t('cmdNoAiFeedback'),
      group: queue,
      to: '/dashboard/manager/requests?feedback=none',
      keywords: 'оценка feedback ии качество',
    },
    {
      id: 'cmd-today',
      label: t('cmdTodayBookings'),
      group: calendar,
      to: '/dashboard/manager/calendar',
      keywords: 'сегодня записи календарь today',
    },
    {
      id: 'cmd-new-booking',
      label: t('cmdCreateBooking'),
      group: actions,
      to: '/dashboard/manager/calendar?create=1',
      keywords: 'создать запись booking новая',
    },
    {
      id: 'cmd-consult',
      label: t('cmdOpenConsult'),
      group: actions,
      to: '/consult',
      keywords: 'консультация ии диагностика consult',
    },
  );

  return items;
}

export function useCommandPalette(zone: CommandZone) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const canViewAnalytics = useAdminPermission('analytics.view');
  const { t, locale } = useI18n();
  const { slaMinutes } = useProductConfig();
  const adminItems = useMemo(() => buildAdminItems(t), [t, locale]);
  const managerItems = useMemo(() => buildManagerItems(t, slaMinutes), [t, locale, slaMinutes]);

  useEffect(() => {
    if (!zone) return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zone]);

  useEffect(() => {
    setOpen(false);
    setQuery('');
  }, [zone]);

  const items = useMemo(() => {
    if (!zone) return [];
    const source = zone === 'admin' ? adminItems : managerItems;
    const permitted =
      zone === 'admin'
        ? source.filter((item) => {
            const perm = permissionForPath(item.to.split('?')[0] ?? item.to);
            if (!perm) return true;
            if (perm === 'analytics.view' && !canViewAnalytics) return false;
            return true;
          })
        : source;
    const q = query.trim().toLowerCase();
    if (!q) return permitted;
    return permitted.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.keywords?.includes(q),
    );
  }, [query, canViewAnalytics, zone, adminItems, managerItems]);

  const select = useCallback(
    (item: CommandItem) => {
      setOpen(false);
      setQuery('');
      navigate(item.to);
    },
    [navigate],
  );

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);

  return { open, setOpen, query, setQuery, items, select, close };
}
