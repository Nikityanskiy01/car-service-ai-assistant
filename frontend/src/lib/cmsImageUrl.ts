/** Mirrors backend `cmsImageUrl` validation for admin CMS forms. */
export function isAllowedCmsImageUrl(value: string): boolean {
  const u = value.trim();
  if (!u) return true;

  const lower = u.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return false;
  }

  if (/^https:\/\//i.test(u)) {
    try {
      const parsed = new URL(u);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  if (u.startsWith('//') || u.includes('://')) return false;
  if (!u.startsWith('/')) return false;
  if (u.includes('..') || /%2e%2e/i.test(u)) return false;
  if (/[\s<>"']/.test(u)) return false;
  return /^\/[A-Za-z0-9._~!$&'()*+,;=:@/-]+$/.test(u);
}

export const CMS_IMAGE_URL_ERROR =
  'Укажите пустое значение, ссылку https://… или путь с сайта (например /placeholders/…).';

export const CMS_IMAGE_URL_HINT =
  'Пустое значение, https://… или локальный путь вида /placeholders/имя.jpg';