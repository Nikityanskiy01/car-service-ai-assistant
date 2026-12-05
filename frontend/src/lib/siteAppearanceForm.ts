import type { ProductConfig, ProductThemeConfig } from '../config/productConfig';

export type SiteAppearanceForm = {
  productName: string;
  shortName: string;
  description: string;
  assistantName: string;
  footerCaption: string;
  logoUrl: string;
  phone: string;
  address: string;
  workingHours: string;
  mapUrl: string;
  supportEmail: string;
  theme: ProductThemeConfig;
  slaMinutes: number;
  serviceBays: number;
};

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function normalizeHex(input: string): string | null {
  const raw = String(input || '').trim();
  if (!raw) return null;
  let hex = raw.startsWith('#') ? raw : `#${raw}`;
  if (/^#[0-9a-f]{3}$/i.test(hex)) {
    const r = hex[1];
    const g = hex[2];
    const b = hex[3];
    hex = `#${r}${r}${g}${g}${b}${b}`;
  }
  return HEX_RE.test(hex) ? hex.toUpperCase() : null;
}

export function formFromSiteSettings(data: Partial<ProductConfig>): SiteAppearanceForm {
  return {
    productName: data.productName || '',
    shortName: data.shortName || '',
    description: data.description || '',
    assistantName: data.assistantName || '',
    footerCaption: data.footerCaption || '',
    logoUrl: data.logoUrl || '',
    phone: data.phone || '',
    address: data.address || '',
    workingHours: data.workingHours || '',
    mapUrl: data.mapUrl || '',
    supportEmail: data.supportEmail || '',
    theme: {
      primary: data.theme?.primary || '#EA580C',
      secondary: data.theme?.secondary || '#0B0D12',
      accent: data.theme?.accent || '#FB923C',
    },
    slaMinutes: data.slaMinutes ?? 15,
    serviceBays: data.serviceBays ?? 2,
  };
}

export function appearanceFormsEqual(a: SiteAppearanceForm, b: SiteAppearanceForm): boolean {
  return (
    a.productName === b.productName &&
    a.shortName === b.shortName &&
    a.description === b.description &&
    a.assistantName === b.assistantName &&
    a.footerCaption === b.footerCaption &&
    a.logoUrl === b.logoUrl &&
    a.phone === b.phone &&
    a.address === b.address &&
    a.workingHours === b.workingHours &&
    a.mapUrl === b.mapUrl &&
    a.supportEmail === b.supportEmail &&
    a.slaMinutes === b.slaMinutes &&
    a.serviceBays === b.serviceBays &&
    a.theme.primary === b.theme.primary &&
    a.theme.secondary === b.theme.secondary &&
    a.theme.accent === b.theme.accent
  );
}

function isValidEmail(value: string): boolean {
  if (!value.trim()) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isValidUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export type SiteAppearanceValidation = {
  ok: boolean;
  message: string | null;
  fieldErrors: Partial<Record<keyof SiteAppearanceForm | 'theme', string>>;
};

export function validateAppearanceForm(form: SiteAppearanceForm): SiteAppearanceValidation {
  const fieldErrors: SiteAppearanceValidation['fieldErrors'] = {};
  if (!form.productName.trim()) fieldErrors.productName = 'Укажите название';
  if (!form.shortName.trim()) fieldErrors.shortName = 'Укажите краткое название';
  if (!form.assistantName.trim()) fieldErrors.assistantName = 'Укажите имя ассистента';
  if (!isValidEmail(form.supportEmail)) fieldErrors.supportEmail = 'Некорректный email';
  if (!isValidUrl(form.mapUrl)) fieldErrors.mapUrl = 'Укажите ссылку http(s)://';
  if (!isValidUrl(form.logoUrl)) fieldErrors.logoUrl = 'Укажите URL логотипа http(s):// или оставьте пустым';
  for (const key of ['primary', 'secondary', 'accent'] as const) {
    if (!normalizeHex(form.theme[key])) {
      fieldErrors.theme = `Некорректный HEX для цвета ${key}`;
      break;
    }
  }
  if (!Number.isInteger(form.slaMinutes) || form.slaMinutes < 5 || form.slaMinutes > 120) {
    fieldErrors.slaMinutes = 'От 5 до 120 минут';
  }
  if (!Number.isInteger(form.serviceBays) || form.serviceBays < 1 || form.serviceBays > 12) {
    fieldErrors.serviceBays = 'От 1 до 12 постов';
  }
  const keys = Object.keys(fieldErrors);
  return {
    ok: keys.length === 0,
    message: keys.length ? Object.values(fieldErrors)[0] || 'Проверьте поля' : null,
    fieldErrors,
  };
}

export function toPatchPayload(form: SiteAppearanceForm): Partial<ProductConfig> {
  return {
    productName: form.productName.trim(),
    shortName: form.shortName.trim(),
    description: form.description.trim(),
    assistantName: form.assistantName.trim(),
    footerCaption: form.footerCaption.trim(),
    logoUrl: form.logoUrl.trim() || null,
    phone: form.phone.trim() || null,
    address: form.address.trim() || null,
    workingHours: form.workingHours.trim(),
    mapUrl: form.mapUrl.trim() || null,
    supportEmail: form.supportEmail.trim() || null,
    slaMinutes: form.slaMinutes,
    serviceBays: form.serviceBays,
    theme: {
      primary: normalizeHex(form.theme.primary) || form.theme.primary,
      secondary: normalizeHex(form.theme.secondary) || form.theme.secondary,
      accent: normalizeHex(form.theme.accent) || form.theme.accent,
    },
  };
}

export const DEFAULT_APPEARANCE_THEME: ProductThemeConfig = {
  primary: '#EA580C',
  secondary: '#0B0D12',
  accent: '#FB923C',
};

export type ColorPreset = { id: string; label: string; theme: ProductThemeConfig };

export const SITE_COLOR_PRESETS: ColorPreset[] = [
  { id: 'brand', label: 'Оранжевый (по умолчанию)', theme: { ...DEFAULT_APPEARANCE_THEME } },
  {
    id: 'steel',
    label: 'Стальной синий',
    theme: { primary: '#2563EB', secondary: '#0F172A', accent: '#38BDF8' },
  },
  {
    id: 'forest',
    label: 'Зелёный сервис',
    theme: { primary: '#16A34A', secondary: '#0B0D12', accent: '#4ADE80' },
  },
  {
    id: 'graphite',
    label: 'Графит + янтарь',
    theme: { primary: '#D97706', secondary: '#18181B', accent: '#FBBF24' },
  },
];

function hexToRgb(hex: string) {
  const n = normalizeHex(hex);
  if (!n) return { r: 0, g: 0, b: 0 };
  const v = n.slice(1);
  return {
    r: parseInt(v.slice(0, 2), 16),
    g: parseInt(v.slice(2, 4), 16),
    b: parseInt(v.slice(4, 6), 16),
  };
}

function relLuminance(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relLuminance(hexA);
  const l2 = relLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export type ContrastWarning = { id: string; text: string } | null;

export function appearanceContrastWarning(theme: ProductThemeConfig): ContrastWarning {
  const onPrimary = contrastRatio(theme.primary, '#FFFFFF');
  if (onPrimary < 4.5) {
    return {
      id: 'primary-btn',
      text: 'Основной цвет может давать низкий контраст белого текста на кнопках (рекомендуется ≥ 4.5:1).',
    };
  }
  const onSecondary = contrastRatio(theme.secondary, '#F4F4F5');
  if (onSecondary < 4.5) {
    return {
      id: 'secondary-surface',
      text: 'Дополнительный цвет может плохо сочетаться со светлым текстом на тёмных поверхностях.',
    };
  }
  return null;
}