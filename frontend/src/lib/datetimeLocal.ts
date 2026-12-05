export const RU_WEEKDAYS_SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'] as const;

export const RU_MONTHS = [
  'январь',
  'февраль',
  'март',
  'апрель',
  'май',
  'июнь',
  'июль',
  'август',
  'сентябрь',
  'октябрь',
  'ноябрь',
  'декабрь',
] as const;

export function pad2(value: number) {
  return String(value).padStart(2, '0');
}

export function toDatetimeLocalValue(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function toDateLocalValue(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function isoToDatetimeLocalValue(iso: string) {
  return toDatetimeLocalValue(new Date(iso));
}

export type DatetimeLocalParts = {
  y: number;
  m: number;
  d: number;
  h: number;
  min: number;
};

export function parseDatetimeLocalValue(value: string): DatetimeLocalParts | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const h = Number(match[4]);
  const min = Number(match[5]);
  if (
    !Number.isFinite(y) ||
    m < 1 ||
    m > 12 ||
    d < 1 ||
    d > 31 ||
    h < 0 ||
    h > 23 ||
    min < 0 ||
    min > 59
  ) {
    return null;
  }
  const probe = new Date(y, m - 1, d, h, min);
  if (
    probe.getFullYear() !== y ||
    probe.getMonth() !== m - 1 ||
    probe.getDate() !== d ||
    probe.getHours() !== h ||
    probe.getMinutes() !== min
  ) {
    return null;
  }
  return { y, m, d, h, min };
}

export function parseDateLocalValue(value: string): { y: number; m: number; d: number } | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const probe = new Date(y, m - 1, d);
  if (probe.getFullYear() !== y || probe.getMonth() !== m - 1 || probe.getDate() !== d) return null;
  return { y, m, d };
}

export function formatDatetimeDisplay(value: string) {
  const parts = parseDatetimeLocalValue(value);
  if (!parts) return '';
  return `${pad2(parts.d)}.${pad2(parts.m)}.${parts.y}, ${pad2(parts.h)}:${pad2(parts.min)}`;
}

export function formatDateDisplay(value: string) {
  const parts = parseDateLocalValue(value);
  if (!parts) return '';
  return `${pad2(parts.d)}.${pad2(parts.m)}.${parts.y}`;
}

export function parseDatetimeInput(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return '';

  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (iso && parseDatetimeLocalValue(trimmed)) return trimmed;

  const ru = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})[,\s]+(\d{1,2}):(\d{2})$/);
  if (ru) {
    const d = Number(ru[1]);
    const m = Number(ru[2]);
    const y = Number(ru[3]);
    const h = Number(ru[4]);
    const min = Number(ru[5]);
    const normalized = `${y}-${pad2(m)}-${pad2(d)}T${pad2(h)}:${pad2(min)}`;
    return parseDatetimeLocalValue(normalized) ? normalized : null;
  }

  return null;
}

export function parseDateInput(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return '';

  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso && parseDateLocalValue(trimmed)) return trimmed;

  const ru = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (ru) {
    const d = Number(ru[1]);
    const m = Number(ru[2]);
    const y = Number(ru[3]);
    const normalized = `${y}-${pad2(m)}-${pad2(d)}`;
    return parseDateLocalValue(normalized) ? normalized : null;
  }

  return null;
}

export function formatMonthTitle(year: number, monthIndex: number) {
  const name = RU_MONTHS[monthIndex] ?? '';
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

export type CalendarCell = { date: Date; inMonth: boolean };

export function buildCalendarMonth(year: number, monthIndex: number): CalendarCell[] {
  const cells: CalendarCell[] = [];
  const first = new Date(year, monthIndex, 1);
  const startPad = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  for (let i = 0; i < startPad; i += 1) {
    const date = new Date(year, monthIndex, 1 - (startPad - i));
    cells.push({ date, inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ date: new Date(year, monthIndex, day), inMonth: true });
  }
  let tailDay = 1;
  while (cells.length % 7 !== 0) {
    cells.push({ date: new Date(year, monthIndex + 1, tailDay), inMonth: false });
    tailDay += 1;
  }
  return cells;
}

export function validateDatetimeLocal(
  value: string,
  options?: { required?: boolean; min?: string; max?: string },
): string | null {
  const { required, min, max } = options ?? {};
  if (!value) {
    return required ? 'Укажите дату и время' : null;
  }
  if (!parseDatetimeLocalValue(value)) {
    return 'Неверный формат даты и времени';
  }
  if (min && value < min) {
    return 'Выберите более позднее время';
  }
  if (max && value > max) {
    return 'Выберите более раннее время';
  }
  return null;
}

export function validateDateLocal(
  value: string,
  options?: { required?: boolean; min?: string; max?: string },
): string | null {
  const { required, min, max } = options ?? {};
  if (!value) {
    return required ? 'Укажите дату' : null;
  }
  if (!parseDateLocalValue(value)) {
    return 'Неверный формат даты';
  }
  if (min && value < min) {
    return 'Выберите более позднюю дату';
  }
  if (max && value > max) {
    return 'Выберите более раннюю дату';
  }
  return null;
}

export function sameLocalDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}