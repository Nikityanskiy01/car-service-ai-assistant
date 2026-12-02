const HTML_CHARS = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: any) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => (HTML_CHARS as any)[ch]);
}
