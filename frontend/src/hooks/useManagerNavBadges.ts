import { useCallback, useEffect } from 'react';
import { listContacts, listConversations, listServiceRequests } from '../api/dashboard';
import { useDashboardPolling } from './useDashboardPolling';
import { queueBadgeCount } from '../lib/requestStatus';

export function useManagerNavBadges(enabled: boolean, setBadges: (badges: Record<string, number>) => void) {
  const load = useCallback(async () => {
    if (!enabled) return;
    try {
      const [fresh, sla, slaNew, contacts, pendingFeedback, conversations] = await Promise.all([
        listServiceRequests({ status: 'NEW', pageSize: 1 }),
        listServiceRequests({ sla: 'breached', pageSize: 1 }),
        listServiceRequests({ status: 'NEW', sla: 'breached', pageSize: 1 }),
        listContacts({ status: 'NEW', pageSize: 1 }),
        listServiceRequests({ feedback: 'pending', pageSize: 1 }),
        listConversations({ filter: 'unread' }).catch(() => ({ items: [], unreadTotal: 0, page: 1 })),
      ]);
      setBadges({
        requests: queueBadgeCount({
          newCount: fresh.total || 0,
          slaCount: sla.total || 0,
          slaNewCount: slaNew.total || 0,
        }),
        messages: conversations.unreadTotal || conversations.items.reduce((sum, item) => sum + item.unreadCount, 0),
        contacts: contacts.total || 0,
        'ai-quality': pendingFeedback.total || 0,
      });
    } catch {
      /* бейджи не должны ломать кабинет */
    }
  }, [enabled, setBadges]);

  useEffect(() => {
    void load();
  }, [load]);

  useDashboardPolling(() => void load(), 60_000);
}
