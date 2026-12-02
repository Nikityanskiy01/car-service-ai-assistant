import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BarChart3,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  Car,
  ClipboardList,
  FileText,
  Gauge,
  GitBranch,
  Laptop,
  LayoutDashboard,
  Link2,
  Inbox,
  MessageSquare,
  Palette,
  Plug,
  ScrollText,
  Settings2,
  Shield,
  Sparkles,
  ToggleLeft,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import type { MessageKey } from '../i18n/messages';

export type DashboardNavItem = {
  id: string;
  label: MessageKey;
  to: string;
  icon: LucideIcon;
  badge?: number;
  group?: MessageKey;
};

export const clientNavItems: DashboardNavItem[] = [
  { id: 'client-home', label: 'dashClientHome', to: '/dashboard/client', icon: LayoutDashboard, group: 'dashGroupCabinet' },
  { id: 'client-cases', label: 'dashClientCases', to: '/dashboard/client/cases', icon: ClipboardList, group: 'dashGroupCabinet' },
  { id: 'client-bookings', label: 'dashClientBookings', to: '/dashboard/client/bookings', icon: CalendarDays, group: 'dashGroupCabinet' },
  { id: 'client-vehicles', label: 'dashClientVehicles', to: '/dashboard/client/vehicles', icon: Car, group: 'dashGroupCabinet' },
  { id: 'client-profile', label: 'dashClientProfile', to: '/dashboard/client/profile', icon: User, group: 'dashGroupCabinet' },
  { id: 'client-consult', label: 'dashClientConsult', to: '/consult', icon: Wrench },
];

export const managerNavItems: DashboardNavItem[] = [
  { id: 'desk', label: 'dashMgrDesk', to: '/dashboard/manager', icon: LayoutDashboard, group: 'dashGroupWork' },
  { id: 'requests', label: 'dashMgrQueue', to: '/dashboard/manager/requests', icon: ClipboardList, group: 'dashGroupWork' },
  { id: 'messages', label: 'dashMgrMessages', to: '/dashboard/manager/messages', icon: MessageSquare, group: 'dashGroupWork' },
  { id: 'contacts', label: 'dashMgrContacts', to: '/dashboard/manager/contacts', icon: Inbox, group: 'dashGroupWork' },
  { id: 'calendar', label: 'dashMgrCalendar', to: '/dashboard/manager/calendar', icon: CalendarDays, group: 'dashGroupWork' },
  { id: 'clients', label: 'dashMgrClients', to: '/dashboard/manager/clients', icon: Users, group: 'dashGroupWork' },
  { id: 'ai-quality', label: 'dashMgrAi', to: '/dashboard/manager/ai-quality', icon: BrainCircuit, group: 'dashGroupMore' },
  { id: 'help', label: 'dashMgrHelp', to: '/dashboard/manager/help', icon: BookOpen, group: 'dashGroupMore' },
];

export const adminNavGroups: Array<{ title: MessageKey; items: DashboardNavItem[] }> = [
  {
    title: 'dashAdminCommand',
    items: [
      { id: 'command', label: 'dashAdminCommand', to: '/dashboard/admin', icon: Gauge },
      { id: 'analytics', label: 'dashAdminAnalytics', to: '/dashboard/admin/analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'dashAdminOps',
    items: [
      { id: 'ops-requests', label: 'dashAdminRequests', to: '/dashboard/admin/operations/requests', icon: ClipboardList },
      { id: 'ops-messages', label: 'dashMgrMessages', to: '/dashboard/admin/operations/messages', icon: MessageSquare },
      { id: 'ops-bookings', label: 'dashAdminBookings', to: '/dashboard/admin/operations/bookings', icon: CalendarDays },
      { id: 'ops-clients', label: 'dashAdminClients', to: '/dashboard/admin/operations/clients', icon: Users },
      { id: 'ops-contacts', label: 'dashAdminContacts', to: '/dashboard/admin/operations/contacts', icon: MessageSquare },
    ],
  },
  {
    title: 'dashAdminTeam',
    items: [
      { id: 'team-users', label: 'dashAdminUsers', to: '/dashboard/admin/team/users', icon: Users },
      { id: 'team-activity', label: 'dashAdminActivity', to: '/dashboard/admin/team/activity', icon: Activity },
    ],
  },
  {
    title: 'dashAdminAiStudio',
    items: [
      { id: 'ai-status', label: 'dashAdminAiStatus', to: '/dashboard/admin/ai/status', icon: BrainCircuit },
      { id: 'ai-scenarios', label: 'dashAdminAiScenarios', to: '/dashboard/admin/ai/scenarios', icon: Sparkles },
      { id: 'ai-reference', label: 'dashAdminAiReference', to: '/dashboard/admin/ai/reference', icon: BookOpen },
      { id: 'ai-memory', label: 'dashAdminAiMemory', to: '/dashboard/admin/ai/memory', icon: GitBranch },
      { id: 'ai-feedback', label: 'dashAdminAiFeedback', to: '/dashboard/admin/ai/feedback', icon: MessageSquare },
    ],
  },
  {
    title: 'dashAdminSite',
    items: [
      { id: 'site-items', label: 'dashAdminSiteItems', to: '/dashboard/admin/site/items', icon: FileText },
      { id: 'site-blocks', label: 'dashAdminSiteBlocks', to: '/dashboard/admin/site/blocks', icon: ScrollText },
      { id: 'site-appearance', label: 'dashAdminSiteAppearance', to: '/dashboard/admin/site/appearance', icon: Palette },
      { id: 'site-legal', label: 'dashAdminSiteLegal', to: '/dashboard/admin/site/legal', icon: Shield },
      { id: 'site-flags', label: 'dashAdminFlags', to: '/dashboard/admin/site/flags', icon: ToggleLeft },
    ],
  },
  {
    title: 'dashAdminIntegrations',
    items: [
      { id: 'integrations', label: 'dashAdminConnections', to: '/dashboard/admin/integrations', icon: Plug },
      { id: 'integration-jobs', label: 'dashAdminJobs', to: '/dashboard/admin/integrations/jobs', icon: Link2 },
      { id: 'integration-conflicts', label: 'dashAdminConflicts', to: '/dashboard/admin/integrations/conflicts', icon: Settings2 },
    ],
  },
  {
    title: 'dashAdminSecurity',
    items: [
      { id: 'security-audit', label: 'dashAdminAudit', to: '/dashboard/admin/security/audit', icon: ScrollText },
      { id: 'security-sessions', label: 'dashAdminSessions', to: '/dashboard/admin/security/sessions', icon: Laptop },
    ],
  },
];

export const adminQuickActions = [
  { label: 'dashAdminUsers' as const, to: '/dashboard/admin/team/users' },
  { label: 'dashAdminConnections' as const, to: '/dashboard/admin/integrations' },
  { label: 'dashAdminAnalytics' as const, to: '/dashboard/admin/analytics' },
];

export const managerQuickActions = [
  { label: 'dashMgrQueue' as const, to: '/dashboard/manager/requests' },
  { label: 'dashMgrCalendar' as const, to: '/dashboard/manager/calendar' },
  { label: 'dashMgrAi' as const, to: '/dashboard/manager/ai-quality' },
];
