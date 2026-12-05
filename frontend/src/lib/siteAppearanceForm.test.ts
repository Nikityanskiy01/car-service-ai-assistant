import { describe, expect, it } from 'vitest';
import { normalizeHex, validateAppearanceForm, formFromSiteSettings } from './siteAppearanceForm';

describe('siteAppearanceForm', () => {
  it('normalizeHex expands shorthand', () => {
    expect(normalizeHex('#abc')).toBe('#AABBCC');
    expect(normalizeHex('ea580c')).toBe('#EA580C');
    expect(normalizeHex('')).toBeNull();
  });

  it('validateAppearanceForm rejects bad sla', () => {
    const base = formFromSiteSettings({
      productName: 'X',
      shortName: 'X',
      description: '',
      assistantName: 'A',
      footerCaption: '',
      workingHours: '9-18',
      theme: { primary: '#EA580C', secondary: '#0B0D12', accent: '#FB923C' },
    });
    const bad = validateAppearanceForm({ ...base, slaMinutes: 2 });
    expect(bad.ok).toBe(false);
  });
});