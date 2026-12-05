import { z } from 'zod';

export const userRoleSchema = z.enum(['CLIENT', 'MANAGER', 'ADMINISTRATOR']);

export const authUserSchema = z
  .object({
    id: z.string().min(1),
    email: z.string(),
    fullName: z.string(),
    phone: z.string(),
    role: userRoleSchema,
    blockedAt: z.string().nullable().optional(),
    emailProfile: z.string().nullable().optional(),
    avatarUrl: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    telegram: z.string().nullable().optional(),
    preferredContact: z.enum(['PHONE', 'EMAIL', 'TELEGRAM']).nullable().optional(),
    createdAt: z.string().nullable().optional(),
    totpEnabled: z.boolean().optional(),
    totpSetupPending: z.boolean().optional(),
    emailVerified: z.boolean().optional(),
    phoneVerified: z.boolean().optional(),
    telegramLinked: z.boolean().optional(),
  })
  .passthrough();

export const userProfileSchema = z
  .object({
    id: z.string().min(1),
    email: z.string(),
    fullName: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    role: z.string(),
    emailProfile: z.string().nullable().optional(),
    avatarUrl: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    telegram: z.string().nullable().optional(),
    preferredContact: z.enum(['PHONE', 'EMAIL', 'TELEGRAM']).nullable().optional(),
    createdAt: z.string().nullable().optional(),
  })
  .passthrough();

export const login2faResponseSchema = z.object({ user: authUserSchema }).passthrough();

export const loginResponseSchema = z.union([
  z
    .object({
      requires2fa: z.literal(true),
      challengeToken: z.string().min(1),
      code: z.string().optional(),
    })
    .passthrough(),
  z
    .object({
      user: authUserSchema,
      accessToken: z.string().optional(),
      requires2fa: z.literal(false).optional(),
      totpSetupPending: z.boolean().optional(),
    })
    .passthrough(),
]);

export const otpStartResponseSchema = z
  .object({
    challengeToken: z.string().min(1),
    channel: z.string(),
    destinationHint: z.string(),
    expiresInSec: z.number(),
    resendAfterSec: z.number().optional(),
  })
  .passthrough();

export const refreshResponseSchema = z
  .object({
    user: authUserSchema.optional(),
    accessToken: z.string().optional(),
  })
  .passthrough();

export const bookingVehicleSchema = z
  .object({
    id: z.string(),
    make: z.string(),
    model: z.string(),
    year: z.number().nullable().optional(),
    licensePlate: z.string().nullable().optional(),
  })
  .passthrough();

export const serviceBookingSchema = z
  .object({
    id: z.string().min(1),
    status: z.string(),
    preferredAt: z.string(),
    guestName: z.string().nullable().optional(),
    guestPhone: z.string().nullable().optional(),
    guestEmail: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    serviceRequestId: z.string().nullable().optional(),
    vehicleId: z.string().nullable().optional(),
    vehicle: bookingVehicleSchema.nullable().optional(),
    serviceName: z.string().nullable().optional(),
    comment: z.string().nullable().optional(),
  })
  .passthrough();

export const serviceBookingListSchema = z.array(serviceBookingSchema);

export const serviceBookingPageSchema = z
  .object({
    items: z.array(serviceBookingSchema),
    nextCursor: z.string().nullable().optional(),
  })
  .passthrough();

export const createdBookingSchema = z.object({ id: z.string().min(1) }).passthrough();

export const clientVehicleSchema = z
  .object({
    id: z.string().min(1),
    make: z.string(),
    model: z.string(),
    year: z.number().nullable().optional(),
    vin: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    source: z.string(),
    currentMileageKm: z.number().nullable().optional(),
    photoUrl: z.string().nullable().optional(),
    licensePlate: z.string().nullable().optional(),
    color: z.string().nullable().optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .passthrough();

export const clientVehicleListSchema = z.array(clientVehicleSchema);

export const inboxNotificationSchema = z
  .object({
    id: z.string().min(1),
    kind: z.string(),
    title: z.string(),
    body: z.string(),
    href: z.string().nullable(),
    readAt: z.string().nullable(),
    createdAt: z.string(),
  })
  .passthrough();

export const inboxListResponseSchema = z
  .object({
    items: z.array(inboxNotificationSchema),
    unreadCount: z.number(),
  })
  .passthrough();

export const unreadCountSchema = z.object({ unreadCount: z.number() }).passthrough();

const notificationChannelStatusSchema = z
  .object({
    enabled: z.boolean(),
    available: z.boolean(),
    soon: z.boolean().optional(),
    linked: z.boolean().optional(),
    botConfigured: z.boolean().optional(),
    destination: z.string().nullable().optional(),
    hint: z.string().optional(),
    label: z.string().optional(),
  })
  .passthrough();

export const notificationPreferencesSchema = z
  .object({
    bookingReminders: z.boolean(),
    messageAlerts: z.boolean(),
    marketing: z.boolean(),
    channelEmail: z.boolean(),
    channelTelegram: z.boolean(),
    channelSms: z.boolean(),
    channels: z
      .object({
        inApp: notificationChannelStatusSchema,
        email: notificationChannelStatusSchema,
        telegram: notificationChannelStatusSchema,
        sms: notificationChannelStatusSchema,
      })
      .passthrough(),
  })
  .passthrough();

export const contactSubmissionSchema = z
  .object({
    id: z.string().min(1),
    fullName: z.string(),
    phone: z.string(),
    message: z.string().nullable().optional(),
    status: z.enum(['NEW', 'IN_PROGRESS', 'CONVERTED', 'CLOSED']).optional(),
    createdAt: z.string().optional(),
  })
  .passthrough();

export const contactListPageSchema = z
  .object({
    items: z.array(contactSubmissionSchema),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    counts: z
      .object({
        NEW: z.number(),
        IN_PROGRESS: z.number(),
        CONVERTED: z.number(),
        CLOSED: z.number(),
        all: z.number(),
      })
      .passthrough(),
  })
  .passthrough();

export const cmsSiteItemSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    kind: z.string().optional(),
    description: z.string().optional(),
    price: z.string().optional(),
    category: z.string().optional(),
    imageUrl: z.string().nullable().optional(),
    problem: z.string().optional(),
    result: z.string().optional(),
    term: z.string().optional(),
    published: z.boolean().optional(),
    orderIndex: z.number().optional(),
  })
  .passthrough();

export const cmsSiteItemListSchema = z.array(cmsSiteItemSchema);

export const siteSettingsSchema = z
  .object({
    productName: z.string(),
    shortName: z.string(),
    description: z.string(),
    logoUrl: z.string().nullable(),
    supportEmail: z.string().nullable(),
    phone: z.string().nullable(),
    address: z.string().nullable(),
    workingHours: z.string(),
    mapUrl: z.string().nullable(),
    assistantName: z.string(),
    footerCaption: z.string(),
    slaMinutes: z.number().optional(),
    serviceBays: z.number().optional(),
    theme: z
      .object({
        primary: z.string(),
        secondary: z.string(),
        accent: z.string(),
      })
      .passthrough(),
    legal: z
      .object({
        legalName: z.string(),
        ogrn: z.string(),
        inn: z.string(),
        legalAddress: z.string(),
        privacyEmail: z.string(),
      })
      .passthrough(),
    updatedAt: z.string().nullable().optional(),
  })
  .passthrough();

export const publicFeatureFlagsSchema = z
  .object({
    flags: z
      .object({
        consult_public: z.boolean(),
        booking_public: z.boolean(),
      })
      .passthrough(),
  })
  .passthrough();

export const adminFeatureFlagSchema = z
  .object({
    key: z.string(),
    enabled: z.boolean(),
    dbEnabled: z.boolean(),
    envOverride: z.boolean().nullable(),
    source: z.enum(['env', 'db', 'default']),
    description: z.string(),
    clientVisible: z.boolean(),
  })
  .passthrough();

export const adminFeatureFlagListSchema = z
  .object({
    items: z.array(adminFeatureFlagSchema),
    staffSecurity: z
      .object({
        staff2faRequired: z.boolean(),
        source: z.literal('env'),
        envKey: z.string(),
      })
      .optional(),
  })
  .passthrough();

export type AdminFeatureFlag = z.infer<typeof adminFeatureFlagSchema>;

export const okTrueSchema = z.object({ ok: z.literal(true) }).passthrough();
