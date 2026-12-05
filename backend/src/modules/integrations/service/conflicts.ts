import prisma from '../../../lib/prisma.js';
import { AppError } from '../../../lib/errors.js';

type ListFilters = {
  connectionId?: string;
  status?: string;
  bucket?: 'open' | 'postponed' | 'resolved' | 'all';
  entityType?: string;
  field?: string;
  q?: string;
  createdFrom?: Date;
  createdTo?: Date;
  page?: number;
  pageSize?: number;
};

function serializeConflict(row: any) {
  return {
    id: row.id,
    connectionId: row.connectionId,
    connectionName: row.connection?.name ?? null,
    entityType: row.entityType,
    entityId: row.internalEntityId,
    externalEntityId: row.externalEntityId ?? null,
    fieldName: row.field,
    localValue: row.localValue ?? null,
    externalValue: row.externalValue ?? null,
    status: row.status,
    resolutionNote: row.resolutionNote ?? null,
    resolvedAt: row.resolvedAt?.toISOString?.() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function buildConflictWhere(filters: ListFilters) {
  const where: any = {};
  if (filters.connectionId) where.connectionId = filters.connectionId;
  if (filters.status) {
    where.status = filters.status;
  } else if (filters.bucket === 'open') {
    where.status = 'OPEN';
  } else if (filters.bucket === 'postponed') {
    where.status = 'POSTPONED';
  } else if (filters.bucket === 'resolved') {
    where.status = { in: ['RESOLVED_LOCAL', 'RESOLVED_EXTERNAL', 'RESOLVED_MERGED'] };
  }
  if (filters.entityType) where.entityType = filters.entityType;
  if (filters.field) where.field = { contains: filters.field, mode: 'insensitive' };
  if (filters.createdFrom || filters.createdTo) {
    where.createdAt = {
      ...(filters.createdFrom ? { gte: filters.createdFrom } : {}),
      ...(filters.createdTo ? { lte: filters.createdTo } : {}),
    };
  }
  const q = filters.q?.trim();
  if (q) {
    const or: any[] = [
      { field: { contains: q, mode: 'insensitive' } },
      { internalEntityId: { contains: q, mode: 'insensitive' } },
      { externalEntityId: { contains: q, mode: 'insensitive' } },
      { localValue: { contains: q, mode: 'insensitive' } },
      { externalValue: { contains: q, mode: 'insensitive' } },
      { connection: { name: { contains: q, mode: 'insensitive' } } },
    ];
    if (/^[0-9a-f-]{8,}$/i.test(q)) {
      or.unshift({ id: { startsWith: q } });
    }
    where.OR = or;
  }
  return where;
}

async function conflictStatusSummary(where: any) {
  const groups = await prisma.integrationConflict.groupBy({
    by: ['status'],
    where,
    _count: { _all: true },
  });
  const summary: Record<string, number> = {
    OPEN: 0,
    POSTPONED: 0,
    RESOLVED_LOCAL: 0,
    RESOLVED_EXTERNAL: 0,
    RESOLVED_MERGED: 0,
  };
  let total = 0;
  for (const row of groups) {
    summary[row.status] = row._count._all;
    total += row._count._all;
  }
  const openWhere = { ...where, status: 'OPEN' as const };
  const connectionsWithOpen = await prisma.integrationConflict.groupBy({
    by: ['connectionId'],
    where: openWhere,
    _count: { _all: true },
  });
  return {
    total,
    byStatus: summary,
    connectionsWithOpen: connectionsWithOpen.length,
  };
}

export async function listConflicts(connectionId: any = undefined) {
  const where = connectionId ? { connectionId } : undefined;
  const rows = await prisma.integrationConflict.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: { connection: { select: { id: true, name: true } } },
  });
  return rows.map(serializeConflict);
}

export async function listAllConflicts(filters: ListFilters = {}) {
  const where = buildConflictWhere(filters);
  const take = Math.min(Math.max(1, Number(filters.pageSize) || 25), 100);
  const skip = (Math.max(1, Number(filters.page) || 1) - 1) * take;
  const [items, total, summary] = await Promise.all([
    prisma.integrationConflict.findMany({
      where,
      include: { connection: { select: { id: true, name: true } } },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take,
      skip,
    }),
    prisma.integrationConflict.count({ where }),
    conflictStatusSummary(where),
  ]);
  return {
    items: items.map(serializeConflict),
    total,
    page: Math.max(1, Number(filters.page) || 1),
    pageSize: take,
    summary,
  };
}

export async function getConflict(conflictId: string) {
  const row = await prisma.integrationConflict.findUnique({
    where: { id: conflictId },
    include: { connection: { select: { id: true, name: true, provider: true } } },
  });
  if (!row) throw new AppError(404, 'Конфликт не найден', 'NOT_FOUND');
  return {
    ...serializeConflict(row),
    connectionProvider: row.connection?.provider ?? null,
  };
}

export async function resolveConflict(conflictId: any, resolution: any, note: any) {
  const statusMap = {
    KEEP_LOCAL: 'RESOLVED_LOCAL',
    ACCEPT_EXTERNAL: 'RESOLVED_EXTERNAL',
    MERGE: 'RESOLVED_MERGED',
    POSTPONE: 'POSTPONED',
  };
  const status = (statusMap as any)[String(resolution || '').toUpperCase()];
  if (!status) throw new AppError(400, 'Некорректный вариант разрешения конфликта', 'BAD_REQUEST');
  const existing = await prisma.integrationConflict.findUnique({ where: { id: conflictId } });
  if (!existing) throw new AppError(404, 'Конфликт не найден', 'NOT_FOUND');
  const updated = await prisma.integrationConflict.update({
    where: { id: conflictId },
    data: {
      status,
      resolutionNote: note ? String(note).slice(0, 500) : null,
      resolvedAt: ['POSTPONED'].includes(status) ? null : new Date(),
    },
    include: { connection: { select: { id: true, name: true } } },
  });
  return serializeConflict(updated);
}

export async function listAuditLogs(connectionId: any) {
  return prisma.integrationAuditEvent.findMany({
    where: connectionId ? { connectionId } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
}