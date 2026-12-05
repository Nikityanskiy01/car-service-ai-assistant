import type { LegalOperatorConfig } from '../config/productConfig';

export type SiteLegalForm = {
  legalName: string;
  inn: string;
  ogrn: string;
  legalAddress: string;
  privacyEmail: string;
};

export type LegalFieldKey = keyof SiteLegalForm;

const DIGITS_ONLY = /^\d+$/;

const MAX = {
  legalName: 300,
  inn: 20,
  ogrn: 20,
  legalAddress: 300,
  privacyEmail: 200,
} as const;

export function formFromLegal(legal: Partial<LegalOperatorConfig> | undefined): SiteLegalForm {
  return {
    legalName: legal?.legalName ?? '',
    inn: legal?.inn ?? '',
    ogrn: legal?.ogrn ?? '',
    legalAddress: legal?.legalAddress ?? '',
    privacyEmail: legal?.privacyEmail ?? '',
  };
}

export function legalFormsEqual(a: SiteLegalForm, b: SiteLegalForm): boolean {
  return (
    a.legalName === b.legalName &&
    a.inn === b.inn &&
    a.ogrn === b.ogrn &&
    a.legalAddress === b.legalAddress &&
    a.privacyEmail === b.privacyEmail
  );
}

export function normalizeIdDigits(value: string): string {
  return value.replace(/\s+/g, '').replace(/[^\d]/g, '');
}

function isValidEmail(value: string): boolean {
  const t = value.trim();
  if (!t) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) && t.length <= MAX.privacyEmail;
}

function isAllZeroDigits(value: string): boolean {
  const d = normalizeIdDigits(value);
  return d.length > 0 && /^0+$/.test(d);
}

/** Шаблонные / демо-реквизиты — предупреждение, не блокирует сохранение. */
export function detectDemoLegalWarnings(form: SiteLegalForm): string[] {
  const warnings: string[] = [];
  const name = form.legalName.trim().toLowerCase();
  if (!name || name.includes('шаблон') || name.includes('укажите реальн')) {
    warnings.push('template_name');
  }
  if (isAllZeroDigits(form.inn)) warnings.push('demo_inn');
  if (isAllZeroDigits(form.ogrn)) warnings.push('demo_ogrn');
  return warnings;
}

export function hasDemoLegalIndicators(form: SiteLegalForm): boolean {
  return detectDemoLegalWarnings(form).length > 0;
}

export const DEMO_LEGAL_BANNER_TEXT =
  'Используются демонстрационные реквизиты. Перед коммерческим запуском укажите фактические данные организации и проверьте юридические документы.';

export type ValidateLegalResult = {
  ok: boolean;
  message: string | null;
  fieldErrors: Partial<Record<LegalFieldKey, string>>;
  formatHints: Partial<Record<LegalFieldKey, string>>;
};

function validateIdField(
  raw: string,
  label: string,
  allowedLengths: number[],
): { error: string | null; hint: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { error: null, hint: null };
  }
  const compact = normalizeIdDigits(trimmed);
  if (!DIGITS_ONLY.test(compact)) {
    return { error: `${label}: только цифры`, hint: null };
  }
  if (compact.length > 20) {
    return { error: `${label}: не более 20 цифр`, hint: null };
  }
  if (allowedLengths.length > 0 && !allowedLengths.includes(compact.length)) {
    const expect = allowedLengths.join(' или ');
    return {
      error: null,
      hint: `Обычно ${expect} цифр; текущее значение можно сохранить, если оно уже используется в демо.`,
    };
  }
  return { error: null, hint: null };
}

export function validateLegalForm(form: SiteLegalForm): ValidateLegalResult {
  const fieldErrors: Partial<Record<LegalFieldKey, string>> = {};
  const formatHints: Partial<Record<LegalFieldKey, string>> = {};

  if (form.legalName.trim().length > MAX.legalName) {
    fieldErrors.legalName = `Не более ${MAX.legalName} символов`;
  }
  if (form.legalAddress.trim().length > MAX.legalAddress) {
    fieldErrors.legalAddress = `Не более ${MAX.legalAddress} символов`;
  }
  if (!isValidEmail(form.privacyEmail)) {
    fieldErrors.privacyEmail = 'Укажите корректный email или оставьте пустым';
  }

  const innCheck = validateIdField(form.inn, 'ИНН', [10, 12]);
  if (innCheck.error) fieldErrors.inn = innCheck.error;
  else if (innCheck.hint) formatHints.inn = innCheck.hint;

  const ogrnCheck = validateIdField(form.ogrn, 'ОГРН/ОГРНИП', [13, 15]);
  if (ogrnCheck.error) fieldErrors.ogrn = ogrnCheck.error;
  else if (ogrnCheck.hint) formatHints.ogrn = ogrnCheck.hint;

  const keys = Object.keys(fieldErrors) as LegalFieldKey[];
  const firstKey = keys[0];
  const firstError = firstKey ? fieldErrors[firstKey] ?? null : null;
  return {
    ok: keys.length === 0,
    message: firstError,
    fieldErrors,
    formatHints,
  };
}

export function toLegalPatchPayload(form: SiteLegalForm): { legal: LegalOperatorConfig } {
  return {
    legal: {
      legalName: form.legalName.trim(),
      inn: normalizeIdDigits(form.inn) || form.inn.trim(),
      ogrn: normalizeIdDigits(form.ogrn) || form.ogrn.trim(),
      legalAddress: form.legalAddress.trim(),
      privacyEmail: form.privacyEmail.trim(),
    },
  };
}