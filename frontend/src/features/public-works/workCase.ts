export interface WorkItem {
  id: string;
  title: string;
  problem?: string;
  result?: string;
  term?: string;
  description?: string;
  imageUrl?: string;
  price?: string;
}

export type WorkCategory = {
  id: string;
  label: string;
  keywords: string[];
};

export const WORK_CATEGORIES: WorkCategory[] = [
  { id: 'all', label: 'Все кейсы', keywords: [] },
  {
    id: 'brakes',
    label: 'Тормоза',
    keywords: ['тормоз', 'колод', 'диск', 'суппорт', 'вибрац'],
  },
  {
    id: 'suspension',
    label: 'Подвеска',
    keywords: ['подвес', 'стойк', 'рычаг', 'сайлент', 'стук', 'кочк'],
  },
  {
    id: 'engine',
    label: 'Двигатель',
    keywords: ['двиг', 'оборот', 'троен', 'check engine', 'дроссел', 'свеч', 'катуш'],
  },
  {
    id: 'transmission',
    label: 'Трансмиссия',
    keywords: ['акпп', 'кпп', 'рывк', 'коробк', 'сцеплен'],
  },
  {
    id: 'electric',
    label: 'Электрика',
    keywords: ['аккум', 'электр', 'утечк', 'разряд', 'провод'],
  },
  {
    id: 'service',
    label: 'ТО',
    keywords: ['то ', 'регламент', 'планов', 'обслуживан', '90 тыс', 'масло', 'фильтр'],
  },
  {
    id: 'ac',
    label: 'Климат',
    keywords: ['кондиц', 'фреон', 'холод', 'ск '],
  },
];

export function inferWorkCategory(item: WorkItem): string {
  const text = [item.title, item.problem, item.description, item.result].filter(Boolean).join(' ').toLowerCase();
  let best = { id: 'other', score: 0 };
  for (const cat of WORK_CATEGORIES) {
    if (cat.id === 'all') continue;
    const score = cat.keywords.reduce((acc, kw) => (text.includes(kw) ? acc + 1 : acc), 0);
    if (score > best.score) best = { id: cat.id, score };
  }
  return best.id;
}

export function workCategoryLabel(id: string) {
  return WORK_CATEGORIES.find((c) => c.id === id)?.label ?? 'Ремонт';
}

export function parseWorkTitle(title: string) {
  const match = title.match(/^(.+?)\s*[—–-]\s*(.+)$/u);
  const vehicle = (match?.[1] ?? title).trim();
  const symptom = (match?.[2] ?? '').trim();
  const yearMatch = vehicle.match(/\b(19|20)\d{2}\b/);
  return { vehicle, symptom, year: yearMatch?.[0] };
}

export function workDiagnosticsText(item: WorkItem): string | undefined {
  const extra = (item as { diagnostics?: string }).diagnostics;
  if (typeof extra === 'string' && extra.trim()) return extra.trim();
  return undefined;
}