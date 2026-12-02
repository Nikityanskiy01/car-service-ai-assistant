import { Router } from 'express';
import { authJwt } from '../../middleware/authJwt.js';
import { requireRole } from '../../middleware/requireRole.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as serviceRequestsService from './serviceRequests.service.js';
import * as consultationFeedbackService from '../../services/consultationFeedback.service.js';
import * as completionDocumentsService from '../completionDocuments/completionDocuments.service.js';
import { buildServiceRequestPdfBuffer } from '../../lib/pdf/serviceRequestPdf.js';
import { listUnreadThreadsForClient } from '../requestMessages/requestMessages.service.js';
import { contentDisposition, isInlineSafeImage } from '../../lib/fileMagic.js';
import {
  listQuerySchema,
  patchSchema,
  bulkPatchSchema,
  bulkAssignSchema,
  assignManagerSchema,
  bulkExportSchema,
  feedbackSchema,
  completionDocumentSchema,
  clientsQuerySchema,
  boardQuerySchema,
  attachGuestClientSchema,
  manualIntakeSchema,
  conversationsQuerySchema,
} from './serviceRequests.schemas.js';
import { idempotency } from '../../middleware/idempotency.js';
import { serializeListItem, serializeDetail } from './serviceRequests.serialize.js';
import { getSlaMs } from '../../lib/requestSla.js';
import { subscribeManagerEvents } from '../../lib/liveEvents.js';

export const serviceRequestsRouter = Router();
serviceRequestsRouter.use(authJwt);

serviceRequestsRouter.get(
  '/',
  validateQuery(listQuerySchema),
  asyncHandler(async (req, res) => {
    const { status, q, page, pageSize, sort, dir, mine, sla, stale, feedback, urgency, statuses, source, period, hasDiagnosis, cursor } =
      req.validatedQuery;
    const statusList = statuses
      ? String(statuses)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;
    const out = await serviceRequestsService.listRequests(req.user!, {
      status,
      statuses: statusList,
      q,
      page,
      pageSize,
      sort,
      dir,
      mine,
      sla,
      stale,
      feedback,
      urgency,
      source,
      period,
      hasDiagnosis,
      cursor,
    });
    const slaMs = await getSlaMs();
    let items = out.items.map((row) => serializeListItem(row, slaMs, req.user!.role));
    if (req.user!.role === 'CLIENT') {
      const { threads } = await listUnreadThreadsForClient(req.user!.id);
      const unreadByRequestId = new Map(threads.map((thread) => [thread.requestId, thread.unreadCount]));
      items = items.map((item) => ({
        ...item,
        unreadCount: unreadByRequestId.get(item.id) || 0,
      }));
    }
    res.json({
      items,
      total: out.total,
      page: out.page,
      pageSize: out.pageSize,
      nextCursor: out.nextCursor || null,
    });
  }),
);

serviceRequestsRouter.get(
  '/managers',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (_req, res) => {
    res.json(await serviceRequestsService.listStaffManagers());
  }),
);

serviceRequestsRouter.get(
  '/clients',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateQuery(clientsQuerySchema),
  asyncHandler(async (req, res) => {
    res.json(await serviceRequestsService.listClients(req.user!, req.validatedQuery));
  }),
);

serviceRequestsRouter.get(
  '/board',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateQuery(boardQuerySchema),
  asyncHandler(async (req, res) => {
    const { status, q, pageSize, sort, dir, mine, sla, stale, feedback, urgency, statuses, source, period, hasDiagnosis } =
      req.validatedQuery;
    const statusList = statuses
      ? String(statuses)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;
    const out: any = await serviceRequestsService.listBoard(req.user!, {
      status,
      statuses: statusList,
      q,
      pageSize,
      sort,
      dir,
      mine,
      sla,
      stale,
      feedback,
      urgency,
      source,
      period,
      hasDiagnosis,
    });
    const slaMs = await getSlaMs();
    const columns: any = {};
    for (const [columnStatus, column] of Object.entries(out.columns || {}) as [string, any][]) {
      columns[columnStatus] = {
        ...column,
        items: column.items.map((row: any) => serializeListItem(row, slaMs, req.user!.role)),
      };
    }
    res.json({ columns, total: out.total });
  }),
);

serviceRequestsRouter.get(
  '/events/stream',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    req.socket.setTimeout(0);

    const send = (event: string, data: unknown) => {
      if (res.writableEnded || res.destroyed) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      if (typeof (res as { flush?: () => void }).flush === 'function') {
        (res as { flush: () => void }).flush();
      }
    };

    send('ready', { ok: true });
    const unsubscribe = subscribeManagerEvents((payload) => {
      if (res.writableEnded || res.destroyed) return;
      res.write(`event: manager\ndata: ${payload}\n\n`);
      if (typeof (res as { flush?: () => void }).flush === 'function') {
        (res as { flush: () => void }).flush();
      }
    });
    const heartbeat = setInterval(() => send('ping', { ts: Date.now() }), 15_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  }),
);

serviceRequestsRouter.get(
  '/activity',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (req, res) => {
    const limit = req.query.limit != null ? Number(req.query.limit) : 15;
    res.json(await serviceRequestsService.listActivity(req.user!, { limit }));
  }),
);

serviceRequestsRouter.get(
  '/conversations',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateQuery(conversationsQuerySchema),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery;
    res.json(
      await serviceRequestsService.listConversations(req.user!, {
        ...query,
        mine: query.filter === 'mine',
        filter: query.filter === 'mine' ? 'all' : query.filter,
      }),
    );
  }),
);

serviceRequestsRouter.post(
  '/manual',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  idempotency(),
  validateBody(manualIntakeSchema),
  asyncHandler(async (req, res) => {
    const row = await serviceRequestsService.createManualIntake(req.user!, req.validatedBody);
    res.status(201).json(serializeDetail(row, await getSlaMs(), req.user!.role));
  }),
);

serviceRequestsRouter.get(
  '/guest-dossier/:phone',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (req, res) => {
    res.json(await serviceRequestsService.getGuestDossier(req.user!, req.params.phone ?? ''));
  }),
);

serviceRequestsRouter.post(
  '/guest-dossier/:phone/attach-client',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateBody(attachGuestClientSchema),
  asyncHandler(async (req, res) => {
    res.json(
      await serviceRequestsService.attachGuestToClient(
        req.user!,
        req.params.phone ?? '',
        req.validatedBody.clientId,
      ),
    );
  }),
);

serviceRequestsRouter.get(
  '/:requestId/export.pdf',
  asyncHandler(async (req, res) => {
    const requestId = req.params.requestId ?? '';
    const buf = await buildServiceRequestPdfBuffer(requestId, req.user!);
    const short = requestId.slice(0, 8);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="zayavka-${short}.pdf"`);
    res.send(buf);
  }),
);

serviceRequestsRouter.get(
  '/:requestId',
  asyncHandler(async (req, res) => {
    const row = await serviceRequestsService.getRequest(req.params.requestId, req.user!);
    const slaMs = await getSlaMs();
    res.json(serializeDetail(row, slaMs, req.user!.role));
  }),
);

serviceRequestsRouter.patch(
  '/:requestId',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateBody(patchSchema),
  asyncHandler(async (req, res) => {
    const row = await serviceRequestsService.patchRequestStatus(
      req.params.requestId,
      req.user!,
      req.validatedBody,
    );
    res.json({
      id: row!.id,
      status: row!.status,
      version: row!.version,
      staffNote: row!.staffNote ?? null,
      callLog: row!.callLog ?? [],
      firstResponseAt: row!.firstResponseAt?.toISOString?.() ?? null,
    });
  }),
);

serviceRequestsRouter.post(
  '/bulk/status',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateBody(bulkPatchSchema),
  asyncHandler(async (req, res) => {
    res.json(await serviceRequestsService.bulkPatchStatuses(req.user!, req.validatedBody));
  }),
);

serviceRequestsRouter.post(
  '/bulk/assign',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateBody(bulkAssignSchema),
  asyncHandler(async (req, res) => {
    res.json(await serviceRequestsService.bulkAssignToManager(req.user!, req.validatedBody));
  }),
);

serviceRequestsRouter.post(
  '/bulk/export-crm',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateBody(bulkExportSchema),
  asyncHandler(async (req, res) => {
    res.json(await serviceRequestsService.bulkExportToCrm(req.user!, req.validatedBody));
  }),
);

serviceRequestsRouter.post(
  '/:requestId/assign-to-me',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (req, res) => {
    const row = await serviceRequestsService.assignRequestToManager(req.params.requestId, req.user!);
    res.json({
      id: row.id,
      assignedManagerId: row.assignedManagerId,
      assignedManager: row.assignedManager,
      version: row.version,
    });
  }),
);

serviceRequestsRouter.patch(
  '/:requestId/assign-manager',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateBody(assignManagerSchema),
  asyncHandler(async (req, res) => {
    const row = await serviceRequestsService.assignRequestToManagerId(
      req.params.requestId,
      req.user!,
      req.validatedBody.managerId,
    );
    res.json({
      id: row.id,
      assignedManagerId: row.assignedManagerId,
      assignedManager: row.assignedManager,
      version: row.version,
    });
  }),
);

serviceRequestsRouter.get(
  '/client-dossier/:clientId',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (req, res) => {
    res.json(await serviceRequestsService.getClientDossier(req.user!, req.params.clientId));
  }),
);

serviceRequestsRouter.get(
  '/:requestId/status-history',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (req, res) => {
    res.json(await serviceRequestsService.getStatusHistory(req.user!, req.params.requestId));
  }),
);

serviceRequestsRouter.get(
  '/:requestId/similar-cases',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (req, res) => {
    res.json(await serviceRequestsService.getSimilarCasesForRequest(req.user!, req.params.requestId));
  }),
);

serviceRequestsRouter.get(
  '/:requestId/consultation-feedback',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (req, res) => {
    res.json(await consultationFeedbackService.getFeedbackForRequest(req.params.requestId));
  }),
);

serviceRequestsRouter.put(
  '/:requestId/consultation-feedback',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateBody(feedbackSchema),
  asyncHandler(async (req, res) => {
    res.json(
      await consultationFeedbackService.upsertFeedbackForRequest(
        req.params.requestId,
        req.user!.id,
        req.validatedBody,
      ),
    );
  }),
);

serviceRequestsRouter.get(
  '/:requestId/completion-documents',
  asyncHandler(async (req, res) => {
    res.json(await completionDocumentsService.listCompletionDocuments(req.params.requestId, req.user!));
  }),
);

serviceRequestsRouter.post(
  '/:requestId/completion-documents',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  validateBody(completionDocumentSchema),
  asyncHandler(async (req, res) => {
    const doc = await completionDocumentsService.uploadCompletionDocument(
      req.params.requestId,
      req.user!,
      req.validatedBody,
    );
    res.status(201).json(doc);
  }),
);

serviceRequestsRouter.get(
  '/:requestId/completion-documents/:documentId',
  asyncHandler(async (req, res) => {
    const file = await completionDocumentsService.getCompletionDocumentFile(
      req.params.requestId,
      req.params.documentId,
      req.user!,
    );
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', contentDisposition(file.fileName, { inline: isInlineSafeImage(file.mimeType) }));
    res.send(file.buffer);
  }),
);

serviceRequestsRouter.delete(
  '/:requestId/completion-documents/:documentId',
  requireRole('MANAGER', 'ADMINISTRATOR'),
  asyncHandler(async (req, res) => {
    res.json(
      await completionDocumentsService.deleteCompletionDocument(
        req.params.requestId,
        req.params.documentId,
        req.user!,
      ),
    );
  }),
);
