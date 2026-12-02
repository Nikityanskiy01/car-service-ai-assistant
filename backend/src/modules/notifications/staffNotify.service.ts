import prisma from '../../lib/prisma.js';
import { logger } from '../../lib/logger.js';

type StaffNotice = {
  kind: string;
  title: string;
  body: string;
  href: string;
  dedupeKey: string;
};

export async function notifyStaffInbox(userIds: string[], payload: StaffNotice) {
  const unique = [...new Set(userIds.filter(Boolean))];
  for (const userId of unique) {
    const dedupeKey = `${payload.dedupeKey}:${userId}`;
    try {
      const existing = await prisma.inboxNotification.findUnique({ where: { dedupeKey }, select: { id: true } });
      if (existing) continue;
      await prisma.inboxNotification.create({
        data: {
          userId,
          kind: payload.kind,
          title: payload.title,
          body: payload.body.slice(0, 500),
          href: payload.href,
          dedupeKey,
        },
      });
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'P2002') continue;
      logger.warn({ err: error, userId, kind: payload.kind }, 'staff inbox notification failed');
    }
  }
}

export async function notifyOperationalManagers(payload: StaffNotice) {
  const managers = await prisma.user.findMany({
    where: { role: 'MANAGER', blocked: false },
    select: { id: true },
  });
  await notifyStaffInbox(
    managers.map((row) => row.id),
    payload,
  );
}

export async function notifyRequestAudience(
  request: { id: string; assignedManagerId?: string | null },
  payload: Omit<StaffNotice, 'href'> & { href?: string },
) {
  const href = payload.href || `/dashboard/manager/requests/${request.id}`;
  if (request.assignedManagerId) {
    await notifyStaffInbox([request.assignedManagerId], { ...payload, href });
    return;
  }
  await notifyOperationalManagers({ ...payload, href });
}
