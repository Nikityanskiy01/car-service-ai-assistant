import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { createdBookingSchema } from '../../api/schemas';
import { listServiceRequests } from '../../api/dashboard';
import { formatVehicleTitle, listVehicles, type ClientVehicle } from '../../api/vehicles';
import { useAuth } from '../../auth/AuthProvider';
import { trackProductEvent } from '../../lib/productEvents';
import { STORAGE_KEYS } from '../../lib/storageKeys';
import { getEmailError, getFullNameError, getPhoneError } from '../../lib/validation';
import type { ServiceRequest } from '../../types/serviceRequest';
import {
  BOOKING_STEPS,
  buildQuickSlots,
  type BookingPrefill,
  type GuestFieldErrors,
} from './bookingWizard';
import {
  buildBookingSuccessView,
  clearBookingSuccess,
  loadBookingSuccess,
  saveBookingSuccess,
  type BookingSuccessView,
  type CreatedBookingPayload,
} from './bookingSuccess';

export function useBookingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAuthenticated } = useAuth();
  const isClient = isAuthenticated && user?.role === 'CLIENT';
  const quickSlots = useMemo(() => buildQuickSlots(), []);
  const queryVehicleId = searchParams.get('vehicleId')?.trim() || '';

  const prefill = useMemo(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEYS.bookingPrefill);
      return raw ? (JSON.parse(raw) as BookingPrefill) : {};
    } catch {
      return {};
    }
  }, []);

  const [step, setStep] = useState(1);
  const [notes, setNotes] = useState(
    prefill.consultationSummary || (prefill.serviceTitle ? `Интересует услуга: ${prefill.serviceTitle}` : ''),
  );
  const [fullName, setFullName] = useState(prefill.fullName || '');
  const [phone, setPhone] = useState(prefill.phone || '');
  const [email, setEmail] = useState('');
  const [preferredAt, setPreferredAt] = useState('');
  const [serviceRequestId, setServiceRequestId] = useState(prefill.serviceRequestId || '');
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [vehicles, setVehicles] = useState<ClientVehicle[]>([]);
  const [vehicleId, setVehicleId] = useState(queryVehicleId || prefill.vehicleId || '');
  const vehicleLocked = Boolean(queryVehicleId);
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [guestFieldErrors, setGuestFieldErrors] = useState<GuestFieldErrors>({});
  const [stepError, setStepError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successView, setSuccessView] = useState<BookingSuccessView | null>(() => loadBookingSuccess());
  const idempotencyKeyRef = useRef(crypto.randomUUID());

  function rotateIdempotencyKey() {
    idempotencyKeyRef.current = crypto.randomUUID();
  }

  function completeBooking(booking: CreatedBookingPayload) {
    let view: BookingSuccessView;
    try {
      view = buildBookingSuccessView(booking, {
        phone,
        serviceTitle: prefill.serviceTitle,
        vehicleTitle: vehicleTitle || undefined,
      });
    } catch {
      view = {
        bookingId: booking.id,
        requestNumber: booking.id.slice(0, 8).toUpperCase(),
        headline: 'Заявка на запись принята',
        lead: 'Заявка получена. Администратор свяжется с вами для подтверждения времени.',
        status: 'PENDING',
        statusLabel: 'Ожидает подтверждения',
        statusHint: 'Время визита ещё не согласовано — администратор свяжется с вами.',
        preferredAtLabel: '—',
        serviceLabel: null,
        vehicleLabel: null,
        phoneLabel: null,
        savedAt: new Date().toISOString(),
      };
    }
    saveBookingSuccess(view);
    sessionStorage.removeItem(STORAGE_KEYS.bookingPrefill);
    setSuccessView(view);
    setStatus(null);
    setStatusError(false);
    setStepError(null);
    try {
      trackProductEvent('booking_confirmed', { guest: !isClient });
    } catch {
      /* analytics must not block success UI */
    }
  }

  function startNewBooking() {
    clearBookingSuccess();
    rotateIdempotencyKey();
    setSuccessView(null);
    setStep(1);
    setLoading(false);
    setStatus(null);
    setStatusError(false);
    setStepError(null);
    setConsent(false);
    setConsentError(null);
    setPreferredAt('');
  }

  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    startNewBooking();
    const next = new URLSearchParams(searchParams);
    next.delete('new');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to ?new=1 on entry
  }, [searchParams]);

  useEffect(() => {
    if (!isClient || !user) return;
    if (!fullName && user.fullName) setFullName(user.fullName);
    if (!phone && user.phone) setPhone(user.phone);
    if (!email && user.email) setEmail(user.email);
  }, [email, fullName, isClient, phone, user]);

  useEffect(() => {
    if (!isClient) return;
    void (async () => {
      try {
        const data = await listServiceRequests({ pageSize: 50, sort: 'createdAt', dir: 'desc' });
        const active = data.items.filter((r) => r.status !== 'COMPLETED' && r.status !== 'CANCELLED');
        setRequests(active);
      } catch {
        setRequests([]);
      }
    })();
  }, [isClient]);

  useEffect(() => {
    if (!isClient) return;
    void listVehicles()
      .then((rows) => {
        setVehicles(rows);
        setVehicleId((current) => {
          if (current) return current;
          const only = rows[0];
          return rows.length === 1 && only ? only.id : '';
        });
      })
      .catch(() => setVehicles([]));
  }, [isClient]);

  const selectedRequest = requests.find((r) => r.id === serviceRequestId);
  const selectedVehicle = vehicles.find((row) => row.id === vehicleId) || null;
  const vehicleTitle = selectedVehicle ? formatVehicleTitle(selectedVehicle) : '';
  const currentStep = BOOKING_STEPS[step - 1];

  function validateStep(current: number): boolean {
    setStepError(null);
    if (current === 1 && !preferredAt) {
      setStepError('Выберите удобное время или укажите дату вручную');
      return false;
    }
    if (current === 2 && !isClient) {
      const nextErrors: GuestFieldErrors = {};
      const nameError = getFullNameError(fullName);
      if (nameError) nextErrors.fullName = nameError;
      const phoneError = getPhoneError(phone);
      if (phoneError) nextErrors.phone = phoneError;
      const emailError = getEmailError(email, { required: false });
      if (emailError) nextErrors.email = emailError;
      setGuestFieldErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) {
        setStepError('Проверьте контактные данные');
        return false;
      }
    }
    return true;
  }

  function goNext() {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(4, s + 1));
  }

  function goBack() {
    setStepError(null);
    setStep((s) => Math.max(1, s - 1));
  }

  function goToStep(target: number) {
    if (target >= step) return;
    setStepError(null);
    setStep(target);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading || successView) return;
    if (!isClient) {
      const nextErrors: GuestFieldErrors = {};
      const nameError = getFullNameError(fullName);
      if (nameError) nextErrors.fullName = nameError;
      const phoneError = getPhoneError(phone);
      if (phoneError) nextErrors.phone = phoneError;
      const emailError = getEmailError(email, { required: false });
      if (emailError) nextErrors.email = emailError;
      setGuestFieldErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) return;
    }

    if (!consent) {
      setConsentError('Отметьте согласие на обработку персональных данных');
      return;
    }
    setConsentError(null);
    setStepError(null);
    setLoading(true);
    setStatus(null);
    setStatusError(false);
    try {
      if (isClient) {
        const booking = (await api('/bookings', {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKeyRef.current },
          body: {
            preferredAt,
            notes: notes || null,
            serviceRequestId: serviceRequestId || null,
            vehicleId: vehicleId || null,
          },
          schema: createdBookingSchema,
        })) as CreatedBookingPayload;
        completeBooking(booking);
        return;
      }

      const booking = (await api('/bookings/guest', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKeyRef.current },
        body: {
          preferredAt,
          fullName,
          phone,
          email: email || null,
          notes: notes || null,
          serviceTitle: prefill.serviceTitle || null,
          categoryLabel: prefill.categoryLabel || null,
          consentPersonalData: true,
        },
        skipAuthRefresh: true,
        schema: createdBookingSchema,
      })) as CreatedBookingPayload;
      completeBooking(booking);
    } catch (error) {
      rotateIdempotencyKey();
      const message = error instanceof Error ? error.message : 'Не удалось создать запись.';
      setStatusError(true);
      setStatus(message);
      setStepError(message);
    } finally {
      setLoading(false);
    }
  }

  const subtitle = selectedVehicle
    ? `Запись на ${vehicleTitle} — выберите время, и мы подготовим приём.`
    : prefill.fromConsultation
      ? 'Осталось выбрать время — данные диагностики уже подставлены.'
      : 'Три шага — и мы подготовим приём вашего автомобиля.';

  const vehicleInitials = selectedVehicle
    ? `${(selectedVehicle.make || '').trim().charAt(0)}${(selectedVehicle.model || '').trim().charAt(0)}`.toUpperCase()
    : '';
  const vehicleMeta = selectedVehicle
    ? [selectedVehicle.licensePlate, selectedVehicle.year ? `${selectedVehicle.year} г.` : null]
        .filter(Boolean)
        .join(' · ')
    : '';

  return {
    user,
    isClient,
    quickSlots,
    prefill,
    step,
    notes,
    setNotes,
    fullName,
    setFullName,
    phone,
    setPhone,
    email,
    setEmail,
    preferredAt,
    setPreferredAt,
    serviceRequestId,
    setServiceRequestId,
    requests,
    vehicles,
    vehicleId,
    setVehicleId,
    vehicleLocked,
    consent,
    setConsent,
    consentError,
    setConsentError,
    guestFieldErrors,
    setGuestFieldErrors,
    stepError,
    status,
    statusError,
    loading,
    selectedRequest,
    selectedVehicle,
    vehicleTitle,
    currentStep,
    goNext,
    goBack,
    goToStep,
    onSubmit,
    subtitle,
    vehicleInitials,
    vehicleMeta,
    successView,
    startNewBooking,
  };
}
