import prisma from '../../../lib/prisma.js';
import { AppError } from '../../../lib/errors.js';
import { processPendingJobs } from './outbox.js';
import { serializeAttempt, serializeJob } from './jobSerialize.js';

type ListFilters = {
  connectionId?: string;
  status?: string;
  entityType?: string;
  eventType?: string;
  q?: string;
  createdFrom?: Date;
  createdTo?: Date;
  page?: number;
  pageSize?: number;
};

function buildJobWhere(filters: ListFilters) {
  const where: any = {};
  if (filters.connectionId) where.connectionId = filters.connectionId;
  if (filters.status) where.status = filters.status;
  if (filters.entityType) where.entityType = filters.entityType;
  if (filters.eventType) where.eventType = filters.eventType;
  if (filters.createdFrom || filters.createdTo) {
    where.createdAt = {
      ...(filters.createdFrom ? { gte: filters.createdFrom } : {}),
      ...(filters.createdTo ? { lte: filters.createdTo } : {}),
    };
  }
  const q = filters.q?.trim();
  if (q) {
    const or: any[] = [
      { entityId: { contains: q, mode: 'insensitive' } },
      { lastErrorCode: { contains: q, mode: 'insensitive' } },
      { lastErrorMessage: { contains: q, mode: 'insensitive' } },
      { connection: { name: { contains: q, mode: 'insensitive' } } },
    ];
    if (/^[0-9a-f-]{8,}$/i.test(q)) {
      or.unshift({ id: { startsWith: q } });
    }
    where.OR = or;
  }
  return where;
}

async function jobStatusSummary(where: any) {
  const groups = await prisma.integrationJob.groupBy({
    by: ['status'],
    where,
    _count: { _all: true },
  });
  const summary: Record<string, number> = {
    PENDING: 0,
    PROCESSING: 0,
    RETRYING: 0,
    SUCCEEDED: 0,
    FAILED: 0,
    DEAD_LETTER: 0,
    CANCELLED: 0,
  };
  let total = 0;
  for (const row of groups) {
    summary[row.status] = row._count._all;
    total += row._count._all;
  }
  return { total, byStatus: summary };
}

export async function listJobs(connectionId: any, { status, page = 1, pageSize = 20 }: any = {}) {
  const filters: ListFilters = { connectionId, status, page, pageSize };
  const where = buildJobWhere(filters);
  const take = Math.min(Math.max(1, Number(pageSize) || 20), 100);
  const skip = (Math.max(1, Number(page) || 1) - 1) * take;
  const [items, total, summary] = await Promise.all([
    prisma.integrationJob.findMany({
      where,
      include: {
        connection: { select: { name: true } },
        attempts: { orderBy: { startedAt: 'desc' }, take: 1 },
      },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take,
      skip,
    }),
    prisma.integrationJob.count({ where }),
    jobStatusSummary(where),
  ]);
  return {
    items: items.map((row) => serializeJob(row, { attemptsLimit: 1 })),
    total,
    page: Math.max(1, Number(page) || 1),
    pageSize: take,
    summary,
  };
}

export async function listAllJobs(filters: ListFilters = {}) {
  const where = buildJobWhere(filters);
  const take = Math.min(Math.max(1, Number(filters.pageSize) || 25), 100);
  const skip = (Math.max(1, Number(filters.page) || 1) - 1) * take;
  const [items, total, summary] = await Promise.all([
    prisma.integrationJob.findMany({
      where,
      include: {
        connection: { select: { name: true } },
        attempts: { orderBy: { startedAt: 'desc' }, take: 1 },
      },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take,
      skip,
    }),
    prisma.integrationJob.count({ where }),
    jobStatusSummary(where),
  ]);
  return {
    items: items.map((row) => serializeJob(row, { attemptsLimit: 1 })),
    total,
    page: Math.max(1, Number(filters.page) || 1),
    pageSize: take,
    summary,
  };
}

export async function getJob(jobId: string) {
  const row = await prisma.integrationJob.findUnique({
    where: { id: jobId },
    include: {
      connection: { select: { id: true, name: true, provider: true } },
      attempts: { orderBy: { startedAt: 'desc' } },
    },
  });
  if (!row) throw new AppError(404, 'Задача синхронизации не найдена', 'NOT_FOUND');

  const link =
    row.entityType === 'service_request'
      ? await prisma.externalEntityLink.findFirst({
          where: {
            connectionId: row.connectionId,
            internalEntityType: 'service_request',
            internalEntityId: row.entityId,
          },
        })
      : null;

  return {
    ...serializeJob(row),
    connectionProvider: row.connection?.provider ?? null,
    externalEntityId: link?.externalEntityId ?? null,
    externalUrl: link?.externalUrl ?? null,
    attempts: row.attempts.map(serializeAttempt),
  };
}

export async function retryJob(jobId: any) {
  const row = await prisma.integrationJob.findUnique({ where: { id: jobId } });
  if (!row) throw new AppError(404, 'Задача синхронизации не найдена', 'NOT_FOUND');
  await prisma.integrationJob.update({
    where: { id: jobId },
    data: {
      status: 'PENDING',
      nextAttemptAt: null,
      lastErrorCode: null,
      lastErrorMessage: null,
    },
  });
  await processPendingJobs();
  return getJob(jobId);
}

export async function cancelJob(jobId: any) {
  const row = await prisma.integrationJob.findUnique({ where: { id: jobId } });
  if (!row) throw new AppError(404, 'Задача синхронизации не найдена', 'NOT_FOUND');
  await prisma.integrationJob.update({
    where: { id: jobId },
    data: { status: 'CANCELLED' },
  });
}