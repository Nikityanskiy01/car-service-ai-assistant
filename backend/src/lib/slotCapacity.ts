import { AppError } from './errors.js';
import { clampServiceBays } from './opsSettings.js';
import { getSiteSettings } from '../modules/admin/siteSettings.service.js';

export async function getServiceBays() {
  const settings = await getSiteSettings();
  return clampServiceBays(settings.serviceBays);
}

export function slotOverlapWindow(at: Date) {
  return {
    start: new Date(at.getTime() - 30 * 60_000),
    end: new Date(at.getTime() + 30 * 60_000),
  };
}

export async function assertSlotAvailable(tx: any, at: Date, excludeId?: string) {
  const bays = await getServiceBays();
  const { start, end } = slotOverlapWindow(at);
  const occupied = await tx.serviceBooking.count({
    where: {
      status: { not: 'CANCELLED' },
      preferredAt: { gte: start, lt: end },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (occupied >= bays) {
    throw new AppError(
      409,
      `На это время уже заняты все посты (${bays}). Выберите другой слот.`,
      'SLOT_FULL',
    );
  }
}
