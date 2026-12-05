export const STORAGE_KEYS = {
  user: 'car_service_user',
  consultSessionId: 'car_service_consult_session_id',
  consultGuestToken: 'car_service_consult_guest_token',
  consultMode: 'car_service_consult_mode',
  consultIdempotencyKey: 'car_service_consult_idempotency_key',
  bookingPrefill: 'car_service_booking_prefill',
  bookingSuccessResult: 'car_service_booking_success_result',
  consultPrefill: 'car_service_consult_prefill',
  sidebarCollapsed: 'car_service_sidebar_collapsed',
  clientOnboardingDone: 'car_service_client_onboarding_done',
  managerOnboardingDone: 'car_service_manager_onboarding_done',
  clientNotificationPrefs: 'car_service_client_notification_prefs',
} as const;
