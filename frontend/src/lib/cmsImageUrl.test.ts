import { describe, expect, it } from 'vitest';
import { isAllowedCmsImageUrl } from './cmsImageUrl';

describe('isAllowedCmsImageUrl', () => {
  it('allows empty', () => {
    expect(isAllowedCmsImageUrl('')).toBe(true);
    expect(isAllowedCmsImageUrl('   ')).toBe(true);
  });

  it('allows https URLs', () => {
    expect(isAllowedCmsImageUrl('https://cdn.example.com/a.jpg')).toBe(true);
  });

  it('allows local placeholders', () => {
    expect(isAllowedCmsImageUrl('/placeholders/works-brakes.jpg')).toBe(true);
  });

  it('rejects unsafe values', () => {
    expect(isAllowedCmsImageUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedCmsImageUrl('//evil.com/x')).toBe(false);
    expect(isAllowedCmsImageUrl('/../etc/passwd')).toBe(false);
    expect(isAllowedCmsImageUrl('http://insecure.com/x')).toBe(false);
  });
});