import { Alert, AlertDescription, AlertTitle } from '../../components/console/ui/alert';
import { Button } from '../../components/console/ui/button';
import { Skeleton } from '../../components/console/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '../../components/console/ui/tabs';
import { ManagerRequestChrome } from './ManagerRequestChrome';
import { ManagerRequestExportModal } from './ManagerRequestExportModal';
import { ManagerRequestPanels } from './ManagerRequestPanels';
import { AssignBookingDrawer } from '../../components/requests/AssignBookingDrawer';
import {
  MANAGER_REQUEST_TABS,
  useManagerRequestDetail,
  type LoadedManagerRequest,
} from './useManagerRequestDetail';
import { MANAGER_REQUEST_TAB_HINTS } from '../../lib/managerGuide';

type ManagerRequestDetailPageProps = {
  adminZone?: boolean;
};

export function ManagerRequestDetailPage({ adminZone = false }: ManagerRequestDetailPageProps) {
  const d = useManagerRequestDetail(adminZone);

  if (d.loading) {
    return (
      <div className="request-page" aria-busy="true">
        <Skeleton className="request-skel-mast" />
        <Skeleton className="request-skel-tabs" />
        <div className="request-summary-layout">
          <Skeleton className="request-skel-diag" />
          <Skeleton className="request-skel-side" />
        </div>
      </div>
    );
  }

  if (d.error || !d.request) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Не удалось открыть заявку</AlertTitle>
        <AlertDescription className="flex flex-col gap-2">
          <span>{d.error || 'Заявка не найдена'}</span>
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => void d.load()}>
            Повторить
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const loaded = d as LoadedManagerRequest;

  return (
    <div className="request-page">
      <ManagerRequestChrome d={loaded} />
      <Tabs
        value={d.tab}
        onValueChange={d.setTab}
        className="request-page-tabs request-page-tabs-sticky request-page-tabs-underline"
      >
        <TabsList className="request-page-tablist request-page-tablist-underline !h-auto !w-full !justify-start !rounded-none !border-0 !bg-transparent !p-0 !text-inherit shadow-none">
          {MANAGER_REQUEST_TABS.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              title={MANAGER_REQUEST_TAB_HINTS[tab.id]}
              className="request-tab !h-auto !min-h-10 !rounded-sm !border-0 !px-3 !py-2 !shadow-none data-[state=active]:!shadow-none"
            >
              <span className="request-tab-label">
                {tab.label}
                {tab.id === 'messages' && loaded.request.unreadFromClient ? (
                  <span className="request-tab-unread tnum" aria-label={`${loaded.request.unreadFromClient} новых`}>
                    {loaded.request.unreadFromClient}
                  </span>
                ) : null}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <ManagerRequestPanels d={loaded} />
      <ManagerRequestExportModal d={loaded} />
      <AssignBookingDrawer
        open={loaded.bookingAssignOpen}
        request={loaded.request}
        onClose={loaded.closeBookingAssign}
        onCreated={() => void loaded.handleBookingCreated()}
      />
    </div>
  );
}
