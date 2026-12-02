import { z } from 'zod';

const listQuerySchema = z.object({
  status: z.enum(['NEW', 'IN_PROGRESS', 'SCHEDULED', 'COMPLETED', 'CANCELLED']).optional(),
  q: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
  sort: z.enum(['createdAt', 'client', 'car', 'status', 'version', 'attention']).optional().default('createdAt'),
  dir: z.enum(['asc', 'desc']).optional().default('desc'),
  mine: z.enum(['true', 'false', '1', '0']).optional(),
  sla: z.enum(['breached']).optional(),
  stale: z.enum(['1', 'true']).optional(),
  feedback: z.enum(['none', 'pending', 'CORRECT', 'PARTIAL', 'INCORRECT', 'correct', 'partial', 'incorrect']).optional(),
  urgency: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  statuses: z.string().optional(),
  source: z.enum(['guest', 'registered', 'contact']).optional(),
  period: z.enum(['today', '7d', 'all']).optional(),
  hasDiagnosis: z.enum(['true', 'false', '1', '0']).optional(),
  cursor: z.string().min(1).max(500).optional(),
});

const patchSchema = z
  .object({
    status: z.enum(['NEW', 'IN_PROGRESS', 'SCHEDULED', 'COMPLETED', 'CANCELLED']).optional(),
    expectedVersion: z.number().int(),
    staffNote: z.string().max(4000).optional().nullable(),
    callOutcome: z.enum(['DID_NOT_REACH', 'AGREED', 'RESCHEDULE']).optional(),
  })
  .refine((body) => Boolean(body.status || body.staffNote !== undefined || body.callOutcome), {
    message: 'Нужно передать статус, заметку или исход звонка.',
  });

const bulkPatchSchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
  status: z.enum(['NEW', 'IN_PROGRESS', 'SCHEDULED', 'COMPLETED', 'CANCELLED']),
});

const bulkAssignSchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
  managerId: z.string().uuid().optional(),
});

const assignManagerSchema = z.object({
  managerId: z.string().uuid(),
});

const bulkExportSchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
  connectionId: z.string().uuid().optional(),
});

const feedbackSchema = z.object({
  verdict: z.enum(['CORRECT', 'PARTIAL', 'INCORRECT']).optional().nullable(),
  actualCause: z.string().max(2000).optional(),
  worksDone: z.string().max(2000).optional(),
  repairAmountMinor: z.number().int().min(0).optional().nullable(),
  workOrderNumber: z.string().max(120).optional().nullable(),
  repairCompletedAt: z.string().datetime().optional().nullable(),
  repairMileageKm: z.number().int().min(0).max(2_000_000).optional().nullable(),
  workCategory: z
    .enum(['oil_change', 'maintenance', 'brakes', 'filters', 'tires', 'other'])
    .optional()
    .nullable(),
});

const completionDocumentSchema = z.object({
  kind: z.enum(['WORK_ORDER', 'RECEIPT', 'WARRANTY', 'ACT', 'OTHER']),
  label: z.string().max(120).optional().nullable(),
  fileName: z.string().min(1).max(200),
  mimeType: z.string().min(3).max(120),
  contentBase64: z.string().min(1).max(12_000_000),
});

const clientsQuerySchema = z.object({
  q: z.string().max(200).optional(),
  filter: z.enum(['all', 'active', 'guests']).optional().default('all'),
  sort: z.enum(['activity', 'recent', 'name', 'ltv']).optional().default('activity'),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const boardQuerySchema = listQuerySchema.omit({ page: true, pageSize: true }).extend({
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
});

const attachGuestClientSchema = z.object({
  clientId: z.string().uuid(),
});

const manualIntakeSchema = z.object({
  clientId: z.string().uuid().optional().nullable(),
  guestName: z.string().max(120).optional().nullable(),
  guestPhone: z.string().max(40).optional().nullable(),
  guestEmail: z.string().max(120).optional().nullable(),
  vehicleId: z.string().uuid().optional().nullable(),
  make: z.string().max(80).optional().nullable(),
  model: z.string().max(80).optional().nullable(),
  year: z.number().int().min(1950).max(2100).optional().nullable(),
  symptoms: z.string().min(3).max(4000),
  staffNote: z.string().max(4000).optional().nullable(),
  source: z.enum(['phone', 'walk_in']).optional(),
});

const conversationsQuerySchema = z.object({
  filter: z.enum(['all', 'unread', 'mine']).optional().default('all'),
  q: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(30),
});

export {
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
};
