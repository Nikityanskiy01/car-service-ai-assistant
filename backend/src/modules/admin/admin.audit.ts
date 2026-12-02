import prisma from '../../lib/prisma.js';

export async function writeAdminAudit(actorId: any, action: any, entityType: any, entityId: any, payloadJson: any) {
  await prisma.adminAuditEvent.create({
    data: { actorId: actorId || null, action, entityType, entityId, payloadJson },
  });
}
