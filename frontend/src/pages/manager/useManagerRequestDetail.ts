import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../api/errors';
import {
  exportRequestToCrm,
  getRequestIntegrations,
  listManagerIntegrations,
  retryRequestIntegration,
} from '../../api/integrations';
import {
  assignRequestToMe,
  assignRequestToManager,
  getRequestStatusHistory,
  getServiceRequest,
  listRequestMessages,
  patchServiceRequest,
  patchServiceRequestStatus,
  sendRequestMessage,
  type StatusHistoryItem,
} from '../../api/dashboard';
import {
  getRequestConfidence,
  getRequestUrgency,
  getSessionDiagnosis,
} from '../../lib/managerRequestHelpers';
import type { PendingAttachment } from '../../components/requests/MessageAttachmentInput';
import { toast } from '../../lib/toast';
import { managerZonePaths } from '../../config/managerPaths';
import { SERVICE_REQUEST_STATUS_LABELS } from '../../lib/labels';
import { readQueueNeighbors } from '../../lib/requestStatus';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { RequestIntegrationStatus } from '../../types/integration';
import type { IntegrationConnection } from '../../types/integration';
import type { ServiceRequestDetail, ServiceRequestStatus } from '../../types/serviceRequest';
import type { FollowUpMessage } from '../../api/dashboard';

export const MANAGER_REQUEST_TABS = [
  { id: 'summary', label: 'Сводка' },
  { id: 'consultation', label: 'Диалог ИИ' },
  { id: 'messages', label: 'Переписка' },
  { id: 'works', label: 'Работы' },
  { id: 'history', label: 'История и учёт' },
];

export function useManagerRequestDetail(adminZone = false) {
  const { requestId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const paths = managerZonePaths(adminZone);
  const { success, error: toastError } = { success: toast.success, error: toast.error };
  usePageMeta({ title: 'Заявка', description: 'Подробная карточка обращения.' });

  const tab = MANAGER_REQUEST_TABS.some((item) => item.id === searchParams.get('tab'))
    ? String(searchParams.get('tab'))
    : 'summary';
  function setTab(next: string) {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        if (!next || next === 'summary') params.delete('tab');
        else params.set('tab', next);
        return params;
      },
      { replace: true },
    );
  }

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [request, setRequest] = useState<ServiceRequestDetail | null>(null);
  const [messages, setMessages] = useState<FollowUpMessage[]>([]);
  const [integrations, setIntegrations] = useState<RequestIntegrationStatus | null>(null);
  const [connections, setConnections] = useState<IntegrationConnection[]>([]);
  const [reply, setReply] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [assignManagerId, setAssignManagerId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [sending, setSending] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportConnectionId, setExportConnectionId] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusHistory, setStatusHistory] = useState<StatusHistoryItem[]>([]);
  const [bookingAssignOpen, setBookingAssignOpen] = useState(false);
  const neighbors = readQueueNeighbors(requestId);

  const load = useCallback(async (silent = false) => {
    if (!requestId) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [detail, msgs, integ] = await Promise.all([
        getServiceRequest(requestId),
        listRequestMessages(requestId, { markRead: tab === 'messages' }).catch(() => []),
        getRequestIntegrations(requestId).catch(() => ({ links: [], jobs: [] })),
      ]);
      setRequest(tab === 'messages' ? { ...detail, unreadFromClient: 0 } : detail);
      setMessages(msgs);
      setIntegrations(integ);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить заявку');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [requestId, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    function onVis() {
      if (document.visibilityState === 'visible') void load(true);
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, 45_000);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  useEffect(() => {
    void listManagerIntegrations()
      .then((rows) =>
        setConnections(
          rows.map((connection) => ({
            ...connection,
            capabilities: connection.capabilities || { pushRequests: true },
          })) as IntegrationConnection[],
        ),
      )
      .catch(() => setConnections([]));
  }, []);

  useEffect(() => {
    if (!requestId) return;
    void getRequestStatusHistory(requestId)
      .then((data) => setStatusHistory(data.items))
      .catch(() => setStatusHistory([]));
  }, [requestId, request?.version]);

  const owner = request?.client?.fullName || request?.guestName || 'Гость';
  const phone = request?.client?.phone || request?.guestPhone || '';
  const car = `${request?.snapshotMake || ''} ${request?.snapshotModel || ''}`.trim() || 'Не указан';
  const session = request?.consultationSession;
  const diagnosis = getSessionDiagnosis(session);
  const confidence = getRequestConfidence(session);
  const urgency = getRequestUrgency(session);

  const exportableConnections = useMemo(
    () => connections.filter((connection) => connection.capabilities?.pushRequests),
    [connections],
  );
  const threadClosed = request?.status === 'COMPLETED' || request?.status === 'CANCELLED';
  const selectedExportConnection = exportableConnections.find(
    (connection) => connection.id === exportConnectionId,
  );

  function openBooking() {
    if (!request) return;
    setBookingAssignOpen(true);
  }

  function closeBookingAssign() {
    setBookingAssignOpen(false);
  }

  async function handleBookingCreated() {
    setBookingAssignOpen(false);
    await load(true);
  }

  async function saveStaffNote(staffNote: string) {
    if (!request) return;
    try {
      const updated = await patchServiceRequest(request.id, { expectedVersion: request.version, staffNote });
      setRequest({ ...request, version: updated.version, staffNote: updated.staffNote ?? staffNote });
      success('Заметка сохранена');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Не удалось сохранить заметку';
      toastError(message);
      throw e instanceof Error ? e : new Error(message);
    }
  }

  async function logCall(callOutcome: 'DID_NOT_REACH' | 'AGREED' | 'RESCHEDULE') {
    if (!request) return;
    try {
      const updated = await patchServiceRequest(request.id, { expectedVersion: request.version, callOutcome });
      setRequest({
        ...request,
        version: updated.version,
        callLog: (updated.callLog as ServiceRequestDetail['callLog']) || request.callLog,
        firstResponseAt: updated.firstResponseAt ?? request.firstResponseAt,
      });
      success('Звонок записан');
    } catch (e) {
      toastError(e instanceof Error ? e.message : 'Не удалось записать звонок');
    }
  }

  async function changeStatus(status: ServiceRequestStatus) {
    if (!request) return;
    setActionError(null);
    const previousStatus = request.status;
    try {
      const updated = await patchServiceRequestStatus(request.id, status, request.version);
      setRequest({ ...request, status: updated.status, version: updated.version });
      success(`Статус: ${SERVICE_REQUEST_STATUS_LABELS[updated.status]}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        const fresh = await getServiceRequest(request.id);
        setRequest(fresh);
        setActionError(
          `Заявку уже изменил другой сотрудник. Вы выбирали «${SERVICE_REQUEST_STATUS_LABELS[status]}», сейчас в системе «${SERVICE_REQUEST_STATUS_LABELS[fresh.status]}» (было «${SERVICE_REQUEST_STATUS_LABELS[previousStatus]}»). Проверьте и повторите.`,
        );
        toastError('Конфликт версий: данные обновлены');
        return;
      }
      const message = e instanceof Error ? e.message : 'Не удалось изменить статус';
      setActionError(message);
      toastError(message);
      await load(true);
    }
  }

  async function submitReply() {
    if (!request || (!reply.trim() && !pendingAttachments.length)) return;
    setSending(true);
    setActionError(null);
    try {
      const message = await sendRequestMessage(request.id, {
        body: reply.trim(),
        attachments: pendingAttachments.map(({ fileName, mimeType, contentBase64 }) => ({
          fileName,
          mimeType,
          contentBase64,
        })),
      });
      setMessages((prev) => [...prev, message]);
      setReply('');
      setPendingAttachments([]);
      success('Сообщение отправлено клиенту');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Не удалось отправить сообщение';
      setActionError(message);
      toastError(message);
    } finally {
      setSending(false);
    }
  }

  async function handleAssignToMe() {
    if (!request) return;
    setAssigning(true);
    setActionError(null);
    try {
      await assignRequestToMe(request.id);
      await load(true);
      success('Заявка назначена на вас');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Не удалось назначить заявку';
      setActionError(message);
      toastError(message);
    } finally {
      setAssigning(false);
    }
  }

  async function handleAssignManager(nextId: string) {
    if (!request) return;
    if (!nextId) {
      setAssignManagerId('');
      return;
    }
    if (nextId === request.assignedManagerId) {
      setAssignManagerId(nextId);
      return;
    }
    setAssigning(true);
    setActionError(null);
    try {
      const updated = await assignRequestToManager(request.id, nextId);
      setRequest({
        ...request,
        assignedManagerId: updated.assignedManagerId,
        assignedManager: updated.assignedManager || request.assignedManager,
        version: updated.version,
      });
      setAssignManagerId(nextId);
      success(`Ответственный: ${updated.assignedManager?.fullName || 'обновлён'}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Не удалось назначить менеджера';
      setActionError(message);
      toastError(message);
    } finally {
      setAssigning(false);
    }
  }

  async function handleExport() {
    if (!request || !exportConnectionId) return;
    setExportBusy(true);
    setActionError(null);
    try {
      const out = await exportRequestToCrm(request.id, exportConnectionId);
      setIntegrations(out);
      setExportOpen(false);
      success('Заявка отправлена в учётную систему');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Не удалось передать заявку';
      setActionError(message);
      toastError(message);
    } finally {
      setExportBusy(false);
    }
  }

  async function handleRetry(connectionId: string) {
    if (!request) return;
    setActionError(null);
    try {
      const out = await retryRequestIntegration(request.id, connectionId);
      setIntegrations(out);
      success('Повторная отправка поставлена в очередь');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Повтор не удался';
      setActionError(message);
      toastError(message);
    }
  }

  return {
    adminZone,
    paths,
    loading,
    error,
    request,
    setRequest,
    messages,
    integrations,
    connections,
    tab,
    setTab,
    reply,
    setReply,
    pendingAttachments,
    setPendingAttachments,
    assignManagerId,
    setAssignManagerId,
    assigning,
    sending,
    exportOpen,
    setExportOpen,
    exportBusy,
    exportConnectionId,
    setExportConnectionId,
    actionError,
    setActionError,
    statusHistory,
    load,
    owner,
    phone,
    car,
    session,
    diagnosis,
    confidence,
    urgency,
    exportableConnections,
    threadClosed,
    selectedExportConnection,
    bookingAssignOpen,
    openBooking,
    closeBookingAssign,
    handleBookingCreated,
    changeStatus,
    submitReply,
    handleAssignToMe,
    handleAssignManager,
    handleExport,
    handleRetry,
    neighbors,
    saveStaffNote,
    logCall,
  };
}

export type ManagerRequestDetailState = ReturnType<typeof useManagerRequestDetail>;
export type LoadedManagerRequest = ManagerRequestDetailState & { request: ServiceRequestDetail };
