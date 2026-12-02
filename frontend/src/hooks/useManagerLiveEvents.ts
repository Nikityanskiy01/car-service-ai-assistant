import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

const LIVE_KEYS = [
  ['manager-workdesk'],
  ['manager-requests'],
  ['manager-bookings'],
  ['manager-contacts'],
  ['manager-clients'],
] as const;

export function useManagerLiveEvents(enabled: boolean) {
  const queryClient = useQueryClient();
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;

    function invalidate() {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        for (const key of LIVE_KEYS) {
          void queryClient.invalidateQueries({ queryKey: [...key] });
        }
      }, 400);
    }

    const source = new EventSource('/api/service-requests/events/stream', { withCredentials: true });
    source.addEventListener('manager', invalidate);
    source.onerror = () => {
      /* браузер сам переподключит; polling остаётся запасным */
    };

    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      source.close();
    };
  }, [enabled, queryClient]);
}
