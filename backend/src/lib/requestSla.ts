import { clampSlaMinutes, DEFAULT_SLA_MINUTES } from './opsSettings.js';
import { getSiteSettings } from '../modules/admin/siteSettings.service.js';

export const SLA_MINUTES = DEFAULT_SLA_MINUTES;
export const SLA_MS = SLA_MINUTES * 60 * 1000;

export async function getSlaMinutes() {
  const settings = await getSiteSettings();
  return clampSlaMinutes(settings.slaMinutes);
}

export async function getSlaMs() {
  return (await getSlaMinutes()) * 60_000;
}

export function waitMsSinceCreated(request: { createdAt: Date | string }) {
  return Date.now() - new Date(request.createdAt).getTime();
}

export function formatWaitSinceCreated(request: { createdAt: Date | string }) {
  const minutes = Math.max(1, Math.floor(waitMsSinceCreated(request) / 60000));
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} ч ${rest} мин` : `${hours} ч`;
}

export function isSlaBreached(request: any, slaMs = SLA_MS) {
  if (!request || !['NEW', 'IN_PROGRESS'].includes(request.status)) return false;
  if (request.firstResponseAt) return false;
  return waitMsSinceCreated(request) > slaMs;
}
