const SECRET_PATTERNS = [
  /\bbearer\s+[a-z0-9._-]+/gi,
  /\bauthorization\s*:\s*\S+/gi,
  /\b(api[_-]?key|token|password|secret)\s*[:=]\s*\S+/gi,
];

export function sanitizeJobErrorMessage(message: string | null | undefined): string | null {
  if (!message) return null;
  let out = String(message).slice(0, 500);
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, '[скрыто]');
  }
  return out;
}

export function serializeAttempt(row: any) {
  return {
    id: row.id,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString?.() || null,
    success: row.success,
    errorCode: row.errorCode || null,
    errorMessage: sanitizeJobErrorMessage(row.errorMessage),
    httpStatus: row.httpStatus ?? null,
    durationMs: row.durationMs ?? null,
  };
}

export function serializeJob(row: any, options: { attemptsLimit?: number } = {}) {
  const attempts = Array.isArray(row.attempts)
    ? row.attempts
        .slice(0, options.attemptsLimit ?? row.attempts.length)
        .map(serializeAttempt)
    : undefined;
  return {
    id: row.id,
    connectionId: row.connectionId,
    connectionName: row.connection?.name ?? null,
    eventType: row.eventType,
    entityType: row.entityType,
    entityId: row.entityId,
    idempotencyKey: row.idempotencyKey,
    status: row.status,
    attemptCount: row.attemptCount,
    nextAttemptAt: row.nextAttemptAt?.toISOString?.() || null,
    lastErrorCode: row.lastErrorCode || null,
    lastErrorMessage: sanitizeJobErrorMessage(row.lastErrorMessage),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(attempts ? { attempts } : {}),
  };
}