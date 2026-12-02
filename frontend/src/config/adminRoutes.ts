import type { MessageKey } from '../i18n/messages';

export type AdminBreadcrumbItem = {
  label: MessageKey;
  to?: string;
};

/** Заголовки страниц админ-зоны для topbar */
export const adminRouteTitles: Record<string, MessageKey> = {
  '/dashboard/admin': 'dashAdminCommand',
  '/dashboard/admin/analytics': 'dashAdminAnalytics',
  '/dashboard/admin/operations/requests': 'dashAdminRequests',
  '/dashboard/admin/operations/messages': 'dashMgrMessages',
  '/dashboard/admin/operations/bookings': 'dashAdminBookings',
  '/dashboard/admin/operations/clients': 'dashAdminClients',
  '/dashboard/admin/operations/contacts': 'dashAdminContacts',
  '/dashboard/admin/team/users': 'dashAdminUsers',
  '/dashboard/admin/team/activity': 'dashAdminActivity',
  '/dashboard/admin/ai/status': 'dashAdminAiStatus',
  '/dashboard/admin/ai/scenarios': 'dashAdminAiScenarios',
  '/dashboard/admin/ai/reference': 'dashAdminAiReference',
  '/dashboard/admin/ai/memory': 'dashAdminAiMemory',
  '/dashboard/admin/ai/feedback': 'dashAdminAiFeedback',
  '/dashboard/admin/site/items': 'dashAdminSiteItems',
  '/dashboard/admin/site/blocks': 'dashAdminSiteBlocks',
  '/dashboard/admin/site/appearance': 'dashAdminSiteAppearance',
  '/dashboard/admin/site/legal': 'dashAdminSiteLegal',
  '/dashboard/admin/site/flags': 'dashAdminFlags',
  '/dashboard/admin/integrations': 'dashAdminConnections',
  '/dashboard/admin/integrations/jobs': 'dashAdminJobs',
  '/dashboard/admin/integrations/conflicts': 'dashAdminConflicts',
  '/dashboard/admin/security/audit': 'dashAdminAudit',
  '/dashboard/admin/security/sessions': 'dashAdminSessions',
  '/dashboard/admin/profile': 'profile',
};

const operationsCrumbs: AdminBreadcrumbItem[] = [
  { label: 'dashAdminCommand', to: '/dashboard/admin' },
  { label: 'dashAdminOps' },
];

const teamCrumbs: AdminBreadcrumbItem[] = [
  { label: 'dashAdminCommand', to: '/dashboard/admin' },
  { label: 'dashAdminTeam' },
];

const aiCrumbs: AdminBreadcrumbItem[] = [
  { label: 'dashAdminCommand', to: '/dashboard/admin' },
  { label: 'dashAdminAiStudio' },
];

const siteCrumbs: AdminBreadcrumbItem[] = [
  { label: 'dashAdminCommand', to: '/dashboard/admin' },
  { label: 'dashAdminSite' },
];

const integrationsCrumbs: AdminBreadcrumbItem[] = [
  { label: 'dashAdminCommand', to: '/dashboard/admin' },
  { label: 'dashAdminIntegrations', to: '/dashboard/admin/integrations' },
];

const securityCrumbs: AdminBreadcrumbItem[] = [
  { label: 'dashAdminCommand', to: '/dashboard/admin' },
  { label: 'dashAdminSecurity' },
];

export const adminBreadcrumbsByPath: Record<string, AdminBreadcrumbItem[]> = {
  '/dashboard/admin': [{ label: 'dashAdminCommand' }],
  '/dashboard/admin/analytics': [
    { label: 'dashAdminCommand', to: '/dashboard/admin' },
    { label: 'dashAdminAnalytics' },
  ],
  '/dashboard/admin/operations/requests': [...operationsCrumbs, { label: 'dashAdminRequests' }],
  '/dashboard/admin/operations/messages': [...operationsCrumbs, { label: 'dashMgrMessages' }],
  '/dashboard/admin/operations/bookings': [...operationsCrumbs, { label: 'dashAdminBookings' }],
  '/dashboard/admin/operations/clients': [...operationsCrumbs, { label: 'dashAdminClients' }],
  '/dashboard/admin/operations/contacts': [...operationsCrumbs, { label: 'dashAdminContacts' }],
  '/dashboard/admin/team/users': [...teamCrumbs, { label: 'dashAdminUsers' }],
  '/dashboard/admin/team/activity': [...teamCrumbs, { label: 'dashAdminActivity' }],
  '/dashboard/admin/ai/status': [...aiCrumbs, { label: 'dashAdminAiStatus' }],
  '/dashboard/admin/ai/scenarios': [...aiCrumbs, { label: 'dashAdminAiScenarios' }],
  '/dashboard/admin/ai/reference': [...aiCrumbs, { label: 'dashAdminAiReference' }],
  '/dashboard/admin/ai/memory': [...aiCrumbs, { label: 'dashAdminAiMemory' }],
  '/dashboard/admin/ai/feedback': [...aiCrumbs, { label: 'dashAdminAiFeedback' }],
  '/dashboard/admin/site/items': [...siteCrumbs, { label: 'dashAdminSiteItems' }],
  '/dashboard/admin/site/blocks': [...siteCrumbs, { label: 'dashAdminSiteBlocks' }],
  '/dashboard/admin/site/appearance': [...siteCrumbs, { label: 'dashAdminSiteAppearance' }],
  '/dashboard/admin/site/legal': [...siteCrumbs, { label: 'dashAdminSiteLegal' }],
  '/dashboard/admin/site/flags': [...siteCrumbs, { label: 'dashAdminFlags' }],
  '/dashboard/admin/integrations': [
    { label: 'dashAdminCommand', to: '/dashboard/admin' },
    { label: 'dashAdminIntegrations' },
  ],
  '/dashboard/admin/integrations/jobs': [...integrationsCrumbs, { label: 'dashAdminJobs' }],
  '/dashboard/admin/integrations/conflicts': [...integrationsCrumbs, { label: 'dashAdminConflicts' }],
  '/dashboard/admin/security/audit': [...securityCrumbs, { label: 'dashAdminAudit' }],
  '/dashboard/admin/security/sessions': [...securityCrumbs, { label: 'dashAdminSessions' }],
  '/dashboard/admin/profile': [
    { label: 'dashAdminCommand', to: '/dashboard/admin' },
    { label: 'profile' },
  ],
};

export function resolveAdminRouteTitle(pathname: string): MessageKey {
  const exact = adminRouteTitles[pathname];
  if (exact) return exact;
  if (pathname.startsWith('/dashboard/admin/operations/requests/')) return 'dashMgrRequest';
  if (pathname.includes('/integrations/') && !pathname.endsWith('/jobs') && !pathname.endsWith('/conflicts')) {
    return 'dashAdminConnection';
  }
  return 'dashAdminTitle';
}

export function resolveAdminBreadcrumbs(pathname: string): AdminBreadcrumbItem[] {
  const exact = adminBreadcrumbsByPath[pathname];
  if (exact) return exact;
  if (pathname.startsWith('/dashboard/admin/operations/requests/')) {
    return [
      ...operationsCrumbs,
      { label: 'dashAdminRequests', to: '/dashboard/admin/operations/requests' },
      { label: 'dashMgrRequest' },
    ];
  }
  if (pathname.includes('/integrations/')) {
    return [...integrationsCrumbs, { label: 'dashAdminConnection' }];
  }
  return [{ label: 'dashAdminCommand', to: '/dashboard/admin' }];
}
