import { describe, expect, it } from 'vitest';
import {
  detectDemoLegalWarnings,
  formFromLegal,
  hasDemoLegalIndicators,
  normalizeIdDigits,
  validateLegalForm,
} from './siteLegalForm';

describe('siteLegalForm', () => {
  it('normalizeIdDigits strips spaces', () => {
    expect(normalizeIdDigits('12 34 567890')).toBe('1234567890');
  });

  it('detects demo zeros and template name', () => {
    const form = formFromLegal({
      legalName: 'ООО «Автосервис» (шаблон — укажите реальное юрлицо)',
      inn: '0000000000',
      ogrn: '0000000000000',
      legalAddress: 'г. Москва',
      privacyEmail: 'privacy@example.com',
    });
    expect(hasDemoLegalIndicators(form)).toBe(true);
    expect(detectDemoLegalWarnings(form)).toContain('demo_inn');
  });

  it('allows saving demo inn length with format hint only', () => {
    const form = formFromLegal({
      legalName: 'ООО Тест',
      inn: '0000000000000',
      ogrn: '0000000000000',
      legalAddress: 'Адрес',
      privacyEmail: 'a@b.co',
    });
    const v = validateLegalForm(form);
    expect(v.ok).toBe(true);
    expect(v.formatHints.inn).toBeTruthy();
  });

  it('rejects invalid email', () => {
    const form = formFromLegal({
      legalName: 'X',
      inn: '',
      ogrn: '',
      legalAddress: '',
      privacyEmail: 'not-an-email',
    });
    expect(validateLegalForm(form).ok).toBe(false);
  });
});