const OBD_PATTERN = /\b([PCBU][0-3][0-9A-F]{3})\b/gi;

/**
 * @param text
 * @returns
 */
export function parseObdCodes(text: any) {
  const found = new Set();
  const src = String(text || '');
  let match;
  const re = new RegExp(OBD_PATTERN.source, 'gi');
  while ((match = re.exec(src)) !== null) {
    found.add(String(match[1]).toUpperCase());
  }
  return [...found];
}

/**
 * @param codes
 */
export function formatObdCodesString(codes: any) {
  const list = Array.isArray(codes) ? codes : parseObdCodes(String(codes || ''));
  return [...new Set(list.map((c) => String(c).toUpperCase()))].sort().join(', ');
}

/**
 * @param a
 * @param b
 */
export function mergeObdCodesString(a: any, b: any) {
  const merged = [...parseObdCodes(a), ...parseObdCodes(b)];
  const s = formatObdCodesString(merged);
  return s || null;
}
