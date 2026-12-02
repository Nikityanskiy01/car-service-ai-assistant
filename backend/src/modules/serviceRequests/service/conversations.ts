import prisma from '../../../lib/prisma.js';
import { AppError } from '../../../lib/errors.js';

function assertStaff(user: any) {
  if (user?.role !== 'MANAGER' && user?.role !== 'ADMINISTRATOR') {
    throw new AppError(403, 'Недостаточно прав для выполнения действия.', 'FORBIDDEN');
  }
}

export async function listConversations(
  user: any,
  { filter = 'all', q = '', mine = false, page = 1, pageSize = 30 }: any = {},
) {
  assertStaff(user);
  const take = Math.min(Math.max(1, Number(pageSize) || 30), 50);
  const pageNum = Math.max(1, Number(page) || 1);
  const where: any = { followUpMessages: { some: {} } };
  if (mine) where.assignedManagerId = user.id;
  if (filter === 'unread') {
    where.followUpMessages = {
      some: {
        author: { role: 'CLIENT' },
      },
    };
  }
  const search = String(q || '').trim();
  if (search) {
    where.OR = [
      { snapshotMake: { contains: search, mode: 'insensitive' } },
      { snapshotModel: { contains: search, mode: 'insensitive' } },
      { snapshotSymptoms: { contains: search, mode: 'insensitive' } },
      { guestName: { contains: search, mode: 'insensitive' } },
      { guestPhone: { contains: search } },
      { client: { fullName: { contains: search, mode: 'insensitive' } } },
      { client: { phone: { contains: search.replace(/\D/g, '') || search } } },
    ];
  }

  const rows = await prisma.serviceRequest.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    skip: (pageNum - 1) * take,
    take,
    include: {
      client: { select: { id: true, fullName: true, phone: true } },
      assignedManager: { select: { id: true, fullName: true } },
      followUpMessages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: { author: { select: { id: true, fullName: true, role: true } } },
      },
    },
  });

  const ids = rows.map((row) => row.id);
  const unreadRows = ids.length
    ? await prisma.requestFollowUpMessage.findMany({
        where: {
          requestId: { in: ids },
          author: { role: 'CLIENT' },
        },
        select: { requestId: true, createdAt: true },
      })
    : [];

  const items = rows
    .map((row) => {
      const last = row.followUpMessages[0];
      const unreadCount = unreadRows.filter((message) => {
        if (message.requestId !== row.id) return false;
        if (!row.staffMessagesReadAt) return true;
        return message.createdAt > row.staffMessagesReadAt;
      }).length;
      return {
        requestId: row.id,
        status: row.status,
        customerName: row.client?.fullName || row.guestName || 'Гость',
        phone: row.client?.phone || row.guestPhone || null,
        isGuest: !row.clientId,
        vehicle: [row.snapshotMake, row.snapshotModel].filter(Boolean).join(' ') || null,
        assignedManager: row.assignedManager,
        lastMessage: last
          ? {
              body: last.body,
              createdAt: last.createdAt.toISOString(),
              authorRole: last.author.role,
              authorName: last.author.fullName,
            }
          : null,
        unreadCount,
        updatedAt: row.updatedAt.toISOString(),
      };
    })
    .filter((item) => (filter === 'unread' ? item.unreadCount > 0 : true));

  const unreadTotal = items.reduce((sum, item) => sum + item.unreadCount, 0);
  return { items, page: pageNum, pageSize: take, unreadTotal };
}
