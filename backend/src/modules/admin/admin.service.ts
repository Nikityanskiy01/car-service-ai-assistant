import prisma from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { invalidateAuthUserCache } from '../../middleware/authJwt.js';
import * as securityService from '../users/security.service.js';
import { writeAdminAudit } from './admin.audit.js';

const LAST_ADMIN_MESSAGE = 'Нельзя лишить доступа последнего администратора';

async function assertKeepsActiveAdmin(userId: string, { nextRole, nextBlocked }: any = {}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(404, 'Пользователь не найден', 'NOT_FOUND');
  const isActiveAdmin = user.role === 'ADMINISTRATOR' && !user.blocked;
  if (!isActiveAdmin) return user;
  const wouldLoseAdmin = (nextRole && nextRole !== 'ADMINISTRATOR') || nextBlocked === true;
  if (!wouldLoseAdmin) return user;
  const others = await prisma.user.count({
    where: { role: 'ADMINISTRATOR', blocked: false, id: { not: userId } },
  });
  if (others === 0) throw new AppError(409, LAST_ADMIN_MESSAGE, 'LAST_ADMIN');
  return user;
}

export async function listUsers({ limit = 100, offset = 0, q, role, blocked }: any = {}) {
  const where: any = {};
  if (role) where.role = role;
  if (blocked === true || blocked === false) where.blocked = blocked;
  const query = String(q || '').trim();
  if (query) {
    where.OR = [
      { email: { contains: query, mode: 'insensitive' } },
      { fullName: { contains: query, mode: 'insensitive' } },
      { phone: { contains: query } },
    ];
  }
  return prisma.user.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: Math.min(limit, 200),
    skip: offset,
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      blocked: true,
      createdAt: true,
    },
  });
}

export async function patchUserRole(userId: string, role: any, actorId: any) {
  const prev = await assertKeepsActiveAdmin(userId, { nextRole: role });
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { role, tokenVersion: { increment: 1 } },
    select: { id: true, email: true, role: true, blocked: true },
  });
  invalidateAuthUserCache(userId);
  await writeAdminAudit(actorId, 'USER_ROLE_UPDATE', 'user', userId, {
    from: prev.role,
    to: role,
    email: prev.email,
  });
  return updated;
}

export async function blockUser(userId: string, actorId: any) {
  const prev = await assertKeepsActiveAdmin(userId, { nextBlocked: true });
  await prisma.user.update({
    where: { id: userId },
    data: { blocked: true, tokenVersion: { increment: 1 } },
  });
  await prisma.refreshToken.deleteMany({ where: { userId } });
  invalidateAuthUserCache(userId);
  await writeAdminAudit(actorId, 'USER_BLOCKED', 'user', userId, { email: prev.email, role: prev.role });
}

export async function unblockUser(userId: string, actorId: any) {
  const prev = await prisma.user.findUnique({ where: { id: userId } });
  if (!prev) throw new AppError(404, 'Пользователь не найден', 'NOT_FOUND');
  await prisma.user.update({
    where: { id: userId },
    data: { blocked: false },
  });
  invalidateAuthUserCache(userId);
  await writeAdminAudit(actorId, 'USER_UNBLOCKED', 'user', userId, { email: prev.email, role: prev.role });
}

export async function listAdminSessions(context: any) {
  return securityService.listAllActiveSessions(context);
}

export async function revokeAdminSession(sessionId: any, actorId: any) {
  const out = await securityService.revokeAnySession(sessionId);
  await writeAdminAudit(actorId, 'SESSION_REVOKE', 'user', out.userId, { sessionId });
  return out;
}

export async function revokeAdminUserSessions(userId: string, actorId: any) {
  const out = await securityService.revokeAllUserSessions(userId);
  await writeAdminAudit(actorId, 'SESSION_REVOKE_ALL', 'user', userId, { revoked: out.revoked });
  return out;
}

export async function listContentBlocks({ section }: any = {}) {
  return prisma.siteContentBlock.findMany({
    where: section ? { section } : undefined,
    orderBy: [{ section: 'asc' }, { updatedAt: 'desc' }],
    include: {
      versions: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { actor: { select: { id: true, fullName: true, email: true } } },
      },
    },
  });
}

export async function createContentBlock(actorId: any, { key, title, section, content, isPublished }: any) {
  const cleanKey = String(key || '')
    .trim()
    .toLowerCase();
  if (!/^[a-z0-9._-]{3,100}$/.test(cleanKey)) {
    throw new AppError(400, 'Ключ блока должен содержать 3-100 символов: a-z, 0-9, ., _, -', 'BAD_REQUEST');
  }
  const publish = isPublished !== undefined ? Boolean(isPublished) : false;
  let row;
  try {
    row = await prisma.siteContentBlock.create({
      data: {
        key: cleanKey,
        title: String(title || '').trim(),
        section: String(section || 'general').trim() || 'general',
        content: String(content || '').trim(),
        isPublished: publish,
        versions: {
          create: {
            content: String(content || '').trim(),
            note: publish ? 'Первичная версия' : 'Первичная версия (не опубликовано)',
            createdBy: actorId || null,
          },
        },
      },
      include: { versions: { orderBy: { createdAt: 'desc' }, take: 50 } },
    });
  } catch (e: any) {
    if (e?.code === 'P2002') {
      throw new AppError(409, 'Блок с таким ключом уже существует', 'CONFLICT');
    }
    throw e;
  }
  await writeAdminAudit(actorId, 'CMS_BLOCK_CREATE', 'site_content_block', row.id, {
    key: row.key,
    section: row.section,
  });
  return row;
}

export async function patchContentBlock(blockId: any, actorId: any, data: any) {
  const prev = await prisma.siteContentBlock.findUnique({ where: { id: blockId } });
  if (!prev) throw new AppError(404, 'Блок контента не найден', 'NOT_FOUND');
  const payload: any = {};
  if (data.title !== undefined) payload.title = String(data.title || '').trim();
  if (data.section !== undefined) payload.section = String(data.section || '').trim() || 'general';
  if (data.isPublished !== undefined) payload.isPublished = Boolean(data.isPublished);
  if (data.content !== undefined) {
    payload.content = String(data.content || '').trim();
  }
  const changedContent = payload.content !== undefined && payload.content !== prev.content;
  return prisma.$transaction(async (tx) => {
    const updated = await tx.siteContentBlock.update({
      where: { id: blockId },
      data: payload,
      include: {
        versions: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { actor: { select: { id: true, fullName: true, email: true } } },
        },
      },
    });
    if (changedContent) {
      await tx.siteContentVersion.create({
        data: {
          blockId,
          content: payload.content,
          note: data.note ? String(data.note).slice(0, 240) : 'Редактирование в панели',
          createdBy: actorId || null,
        },
      });
    }
    await tx.adminAuditEvent.create({
      data: {
        actorId: actorId || null,
        action: 'CMS_BLOCK_UPDATE',
        entityType: 'site_content_block',
        entityId: blockId,
        payloadJson: {
          title: payload.title,
          section: payload.section,
          isPublished: payload.isPublished,
          changedContent,
        },
      },
    });
    return updated;
  });
}

export async function rollbackContentBlock(blockId: any, versionId: any, actorId: any) {
  const v = await prisma.siteContentVersion.findFirst({
    where: { id: versionId, blockId },
  });
  if (!v) throw new AppError(404, 'Версия не найдена', 'NOT_FOUND');
  return prisma.$transaction(async (tx) => {
    await tx.siteContentBlock.update({
      where: { id: blockId },
      data: { content: v.content },
    });
    await tx.siteContentVersion.create({
      data: {
        blockId,
        content: v.content,
        note: `Откат к версии ${versionId.slice(0, 8)}`,
        createdBy: actorId || null,
      },
    });
    await tx.adminAuditEvent.create({
      data: {
        actorId: actorId || null,
        action: 'CMS_BLOCK_ROLLBACK',
        entityType: 'site_content_block',
        entityId: blockId,
        payloadJson: { versionId },
      },
    });
    return tx.siteContentBlock.findUnique({
      where: { id: blockId },
      include: {
        versions: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { actor: { select: { id: true, fullName: true, email: true } } },
        },
      },
    });
  });
}

export async function listAdminAuditEvents({ action, entityType, actorId, from, to, limit = 100 }: any = {}) {
  const createdAt: any = {};
  if (from) createdAt.gte = new Date(from);
  if (to) createdAt.lte = new Date(to);
  return prisma.adminAuditEvent.findMany({
    where: {
      ...(action ? { action } : {}),
      ...(entityType ? { entityType } : {}),
      ...(actorId ? { actorId } : {}),
      ...(Object.keys(createdAt).length ? { createdAt } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: Math.min(200, Math.max(1, Number(limit) || 100)),
    include: {
      actor: { select: { id: true, fullName: true, email: true } },
    },
  });
}


export {
  listCmsSiteItems,
  createCmsSiteItem,
  updateCmsSiteItem,
  deleteCmsSiteItem,
  reorderCmsSiteItems,
} from './admin.cms.js';
