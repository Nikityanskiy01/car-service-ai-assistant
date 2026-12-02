export const DEFAULT_SLA_MINUTES = 15;
export const DEFAULT_SERVICE_BAYS = 2;

export function clampSlaMinutes(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_SLA_MINUTES;
  return Math.min(120, Math.max(5, Math.round(n)));
}

export function clampServiceBays(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_SERVICE_BAYS;
  return Math.min(12, Math.max(1, Math.round(n)));
}
