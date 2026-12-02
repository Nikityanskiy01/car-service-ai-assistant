import type { Prisma } from '@prisma/client';
import prisma from '../../lib/prisma.js';
import { getSlaMs } from '../../lib/requestSla.js';
import { FEEDBACK_PENDING_HOURS } from '../../lib/requestStatus.js';

function startOfLocalDay() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function endOfLocalDay() {
  const date = startOfLocalDay();
  date.setDate(date.getDate() + 1);
  return date;
}

export async function managerShiftSnapshot(user: { id?: string } | null | undefined) {
  const managerId = user?.id;
  const slaBefore = new Date(Date.now() - (await getSlaMs()));
  const feedbackBefore = new Date(Date.now() - FEEDBACK_PENDING_HOURS * 3600_000);
  const todayStart = startOfLocalDay();
  const todayEnd = endOfLocalDay();
  const slaWhere: Prisma.ServiceRequestWhereInput = {
    firstResponseAt: null,
    createdAt: { lt: slaBefore },
    status: { in: ['NEW', 'IN_PROGRESS'] },
  };
  const pendingFeedbackWhere: Prisma.ServiceRequestWhereInput = {
    status: { in: ['IN_PROGRESS', 'SCHEDULED', 'COMPLETED'] },
    createdAt: { lt: feedbackBefore },
    consultationSession: {
      feedback: { is: null },
      NOT: { flowState: { path: ['source'], equals: 'manual_intake' } },
    },
  };

  const [
    newCount,
    slaCount,
    slaNewCount,
    inProgress,
    scheduled,
    mine,
    pendingFeedback,
    contactsNew,
    todayBookings,
    todayWaiting,
    crmFailures,
    inProgressMine,
    startedToday,
    completedToday,
  ] = await Promise.all([
    prisma.serviceRequest.count({ where: { status: 'NEW' } }),
    prisma.serviceRequest.count({ where: slaWhere }),
    prisma.serviceRequest.count({ where: { ...slaWhere, status: 'NEW' } }),
    prisma.serviceRequest.count({ where: { status: 'IN_PROGRESS' } }),
    prisma.serviceRequest.count({ where: { status: 'SCHEDULED' } }),
    managerId
      ? prisma.serviceRequest.count({
          where: {
            assignedManagerId: managerId,
            status: { in: ['NEW', 'IN_PROGRESS', 'SCHEDULED'] },
          },
        })
      : Promise.resolve(0),
    prisma.serviceRequest.count({ where: pendingFeedbackWhere }),
    prisma.contactSubmission.count({ where: { status: 'NEW' } }),
    prisma.serviceBooking.count({
      where: {
        preferredAt: { gte: todayStart, lt: todayEnd },
        status: { not: 'CANCELLED' },
      },
    }),
    prisma.serviceBooking.count({
      where: {
        preferredAt: { gte: todayStart, lt: todayEnd },
        status: 'PENDING',
      },
    }),
    prisma.integrationJob.count({
      where: {
        status: { in: ['FAILED', 'RETRYING', 'DEAD_LETTER'] },
        updatedAt: { gte: new Date(Date.now() - 24 * 3600_000) },
      },
    }),
    managerId
      ? prisma.serviceRequest.count({
          where: { assignedManagerId: managerId, status: 'IN_PROGRESS' },
        })
      : Promise.resolve(0),
    managerId
      ? prisma.serviceRequestStatusLog.count({
          where: {
            actorId: managerId,
            toStatus: 'IN_PROGRESS',
            createdAt: { gte: todayStart, lt: todayEnd },
          },
        })
      : Promise.resolve(0),
    managerId
      ? prisma.serviceRequestStatusLog.count({
          where: {
            actorId: managerId,
            toStatus: 'COMPLETED',
            createdAt: { gte: todayStart, lt: todayEnd },
          },
        })
      : Promise.resolve(0),
  ]);

  return {
    newCount,
    slaCount,
    slaNewCount,
    queueBadge: slaCount + Math.max(0, newCount - slaNewCount),
    inProgress,
    scheduled,
    mine,
    pendingFeedback,
    contactsNew,
    todayBookings,
    todayWaiting,
    crmFailures,
    inProgressMine,
    startedToday,
    completedToday,
  };
}
