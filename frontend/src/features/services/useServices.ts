import { api } from '../../api/client';
import { cmsSiteItemListSchema } from '../../api/schemas';
import { useAsyncState } from '../../hooks/useAsyncState';
import { cachedPublicFetch } from '../../lib/publicContentCache';
import { fallbackServices } from './data';
import type { ServiceItem } from './types';

export function useServices() {
  const state = useAsyncState<ServiceItem[]>(() =>
    cachedPublicFetch('site-items:service', () =>
      api('/content/site-items?kind=service', { schema: cmsSiteItemListSchema }) as Promise<ServiceItem[]>,
    ).catch(
      (): ServiceItem[] => fallbackServices,
    ),
  );
  const services = state.data?.length ? state.data : fallbackServices;

  return {
    ...state,
    services,
    count: services.length,
    fromApi: Boolean(state.data?.length),
  };
}
