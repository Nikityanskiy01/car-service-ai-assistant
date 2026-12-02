import prisma from '../../lib/prisma.js';
import { getEnv } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { isSmtpConfigured, sendNotificationEmail } from '../../lib/mail/mail.service.js';
import { trySendNotificationSms } from '../../lib/sms/sms.service.js';
import { isTelegramConfigured, sendTelegramMessage } from './telegramAuth.bot.js';

export const DEFAULT_PREFS = {
  bookingReminders: true,
  messageAlerts: true,
  marketing: false,
  channelEmail: true,
  channelTelegram: true,
  channelSms: false,
};

const TOPIC_BY_KIND = {
  BOOKING_CREATED: 'bookingReminders',
  BOOKING_CONFIRMED: 'bookingReminders',
  BOOKING_CANCELLED: 'bookingReminders',
  BOOKING_RESCHEDULED: 'bookingReminders',
  BOOKING_REMINDER_DAY: 'bookingReminders',
  BOOKING_REMINDER_HOUR: 'bookingReminders',
  MANAGER_MESSAGE: 'messageAlerts',
  MARKETING: 'marketing',
  COMPLETION_DOCUMENTS: 'messageAlerts',
  REQUEST_COMPLETED: 'messageAlerts',
};

export function formatWhenMsk(date: any) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function topicEnabled(prefs: any, kind: any) {
  const key = (TOPIC_BY_KIND as any)[kind];
  if (!key) return false;
  return Boolean(prefs[key]);
}

function toPrefs(row: any) {
  if (!row) return { ...DEFAULT_PREFS };
  return {
    bookingReminders: row.bookingReminders,
    messageAlerts: row.messageAlerts,
    marketing: row.marketing,
    channelEmail: row.channelEmail,
    channelTelegram: row.channelTelegram,
    channelSms: row.channelSms,
  };
}

export async function getOrCreatePrefs(userId: string) {
  const existing = await prisma.userNotificationPreference.findUnique({ where: { userId } });
  if (existing) return toPrefs(existing);
  try {
    const created = await prisma.userNotificationPreference.create({
      data: { userId },
    });
    return toPrefs(created);
  } catch (e) {
    const code = e?.code || e?.cause?.code;
    if (code === 'P2002' || String(e?.message || '').includes('Unique constraint failed')) {
      const raced = await prisma.userNotificationPreference.findUnique({ where: { userId } });
      if (raced) return toPrefs(raced);
    }
    throw e;
  }
}

export async function updatePrefs(userId: string, patch: any) {
  await getOrCreatePrefs(userId);
  const data: any = {};
  if (patch.bookingReminders != null) data.bookingReminders = Boolean(patch.bookingReminders);
  if (patch.messageAlerts != null) data.messageAlerts = Boolean(patch.messageAlerts);
  if (patch.marketing != null) data.marketing = Boolean(patch.marketing);
  if (patch.channelEmail != null) data.channelEmail = Boolean(patch.channelEmail);
  if (patch.channelTelegram != null) data.channelTelegram = Boolean(patch.channelTelegram);
  if (patch.channelSms != null) data.channelSms = Boolean(patch.channelSms);
  const row = await prisma.userNotificationPreference.update({
    where: { userId },
    data,
  });
  return toPrefs(row);
}

async function recordDelivery(notificationId: any, channel: any, result: any) {
  await prisma.inboxNotificationDelivery.create({
    data: {
      notificationId,
      channel,
      status: result.status,
      lastError: result.error || null,
    },
  });
}

async function deliverEmail(user: any, payload: any) {
  const env = getEnv();
  const to = String(user.emailProfile || user.email || '').trim();
  if (!to) return { status: 'SKIPPED', error: 'NO_EMAIL' };
  if (env.NODE_ENV !== 'test' && !isSmtpConfigured()) {
    return { status: 'SKIPPED', error: 'SMTP_NOT_CONFIGURED' };
  }
  try {
    await sendNotificationEmail({
      to,
      title: payload.title,
      body: payload.body,
      href: payload.href,
      userName: user.fullName,
    });
    return { status: 'SENT' };
  } catch (e) {
    logger.warn({ err: e, userId: user.id }, 'notification email failed');
    return { status: 'FAILED', error: String(e.message || e).slice(0, 2000) };
  }
}

async function deliverTelegram(user: any, payload: any) {
  const chatId = user.telegramChatId;
  if (!chatId) return { status: 'SKIPPED', error: 'TELEGRAM_NOT_LINKED' };
  const env = getEnv();
  if (env.NODE_ENV !== 'test' && !isTelegramConfigured()) {
    return { status: 'SKIPPED', error: 'TELEGRAM_NOT_CONFIGURED' };
  }
  try {
    const href = payload.href
      ? `\n${String(getEnv().APP_PUBLIC_URL || '').replace(/\/$/, '')}${payload.href}`
      : '';
    await sendTelegramMessage(chatId, `${payload.title}\n${payload.body}${href}`);
    return { status: 'SENT' };
  } catch (e) {
    logger.warn({ err: e, userId: user.id }, 'notification telegram failed');
    const code = e?.code || '';
    if (code === 'TELEGRAM_NOT_CONFIGURED') {
      return { status: 'SKIPPED', error: 'TELEGRAM_NOT_CONFIGURED' };
    }
    return { status: 'FAILED', error: String(e.message || e).slice(0, 2000) };
  }
}

async function deliverSms(user: any, payload: any) {
  const phone = String(user.phone || '').replace(/\D/g, '');
  if (!phone) return { status: 'SKIPPED', error: 'NO_PHONE' };
  const text = `${payload.title}: ${payload.body}`.slice(0, 300);
  return trySendNotificationSms({ to: phone, text });
}

/**
 * Создаёт уведомление в кабинете и рассылает по включённым каналам.
 * @param userId
 * @param payload
 */
export async function notifyClient(userId: string, payload: any) {
  if (!userId) return null;
  const prefs = await getOrCreatePrefs(userId);
  if (!topicEnabled(prefs, payload.kind)) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      emailProfile: true,
      fullName: true,
      phone: true,
      telegramChatId: true,
    },
  });
  if (!user) return null;

  let notification;
  try {
    if (payload.dedupeKey) {
      const existing = await prisma.inboxNotification.findUnique({
        where: { dedupeKey: payload.dedupeKey },
        select: { id: true },
      });
      if (existing) return null;
    }
    notification = await prisma.inboxNotification.create({
      data: {
        userId,
        kind: payload.kind,
        title: payload.title,
        body: payload.body,
        href: payload.href || null,
        dedupeKey: payload.dedupeKey,
      },
    });
  } catch (e) {
    const code = e?.code || e?.cause?.code;
    if (code === 'P2002' || String(e?.message || '').includes('Unique constraint failed')) {
      return null;
    }
    throw e;
  }

  if (prefs.channelEmail) {
    await recordDelivery(notification.id, 'EMAIL', await deliverEmail(user, payload));
  }
  if (prefs.channelTelegram) {
    await recordDelivery(notification.id, 'TELEGRAM', await deliverTelegram(user, payload));
  }
  if (prefs.channelSms) {
    await recordDelivery(notification.id, 'SMS', await deliverSms(user, payload));
  }

  return notification;
}

export async function notifyClientSafe(userId: string, payload: any) {
  try {
    return await notifyClient(userId, payload);
  } catch (err) {
    logger.warn({ err, userId, kind: payload?.kind }, 'client notification failed');
    return null;
  }
}

function bookingHref(id: string) {
  return `/dashboard/client/bookings/${id}`;
}

export async function notifyBookingCreated(booking: any, { proposedByStaff = false } = {}) {
  const when = formatWhenMsk(booking.preferredAt);
  const staffTitle = 'Предложено время визита';
  const staffBody = `Сервис предложил запись ${when}. Сначала согласуйте время — до подтверждения она не окончательная.`;
  if (!booking?.clientId) {
    if (booking?.guestEmail) {
      await notifyGuestEmail({
        to: booking.guestEmail,
        title: proposedByStaff ? staffTitle : 'Заявка на запись принята',
        body: proposedByStaff
          ? staffBody
          : `Мы получили заявку на визит ${when}. Менеджер подтвердит время.`,
      });
    }
    return;
  }
  await notifyClientSafe(booking.clientId, {
    kind: 'BOOKING_CREATED',
    title: proposedByStaff ? staffTitle : 'Запись отправлена',
    body: proposedByStaff
      ? staffBody
      : `Заявка на визит ${when} принята. Менеджер подтвердит время.`,
    href: bookingHref(booking.id),
    dedupeKey: `booking-created:${booking.id}`,
  });
}

export async function notifyBookingConfirmed(booking: any) {
  if (!booking?.clientId) return;
  const when = formatWhenMsk(booking.preferredAt);
  await notifyClientSafe(booking.clientId, {
    kind: 'BOOKING_CONFIRMED',
    title: 'Запись подтверждена',
    body: `Ждём вас ${when}.`,
    href: bookingHref(booking.id),
    dedupeKey: `booking-confirmed:${booking.id}`,
  });
}

export async function notifyBookingCancelled(booking: any) {
  if (!booking?.clientId) return;
  const when = formatWhenMsk(booking.preferredAt);
  await notifyClientSafe(booking.clientId, {
    kind: 'BOOKING_CANCELLED',
    title: 'Запись отменена',
    body: `Визит ${when} отменён.`,
    href: bookingHref(booking.id),
    dedupeKey: `booking-cancelled:${booking.id}`,
  });
}

export async function notifyBookingRescheduled(booking: any) {
  if (!booking?.clientId) return;
  const when = formatWhenMsk(booking.preferredAt);
  await notifyClientSafe(booking.clientId, {
    kind: 'BOOKING_RESCHEDULED',
    title: 'Запись перенесена',
    body: `Новое время визита: ${when}.`,
    href: bookingHref(booking.id),
    dedupeKey: `booking-rescheduled:${booking.id}:${booking.preferredAt instanceof Date ? booking.preferredAt.toISOString() : booking.preferredAt}`,
  });
}

export async function notifyManagerMessage({ clientId, requestId, messageId, preview }: any) {
  if (!clientId) return;
  const text = String(preview || '').trim() || 'Менеджер ответил по вашей заявке';
  await notifyClientSafe(clientId, {
    kind: 'MANAGER_MESSAGE',
    title: 'Сообщение от менеджера',
    body: text.slice(0, 240),
    href: `/dashboard/client/cases/${requestId}?tab=messages`,
    dedupeKey: `manager-message:${messageId}`,
  });
}

export async function notifyGuestEmail({ to, title, body }: any) {
  const email = String(to || '').trim();
  if (!email) return;
  const env = getEnv();
  if (env.NODE_ENV !== 'test' && !isSmtpConfigured()) return;
  try {
    await sendNotificationEmail({ to: email, title, body, href: null, userName: null });
  } catch (err) {
    logger.warn({ err, to: email }, 'guest notification email failed');
  }
}
