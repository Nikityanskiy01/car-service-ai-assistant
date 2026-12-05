/** Формат ключа совпадает с backend `createContentBlock`. */
export const SITE_CONTENT_BLOCK_KEY_RE = /^[a-z0-9._-]{3,100}$/;

export const SITE_CONTENT_BLOCK_KEY_HINT =
  '3–100 символов: строчные латинские буквы, цифры, точка, подчёркивание, дефис (например home.hero).';

export type SiteContentBlockSectionId = 'home' | 'contacts' | 'general' | (string & {});

export const SITE_CONTENT_SECTION_OPTIONS: { value: SiteContentBlockSectionId; label: string }[] = [
  { value: 'home', label: 'Главная' },
  { value: 'contacts', label: 'Контакты' },
  { value: 'general', label: 'Общие' },
];

export function siteContentSectionLabel(section: string): string {
  const known = SITE_CONTENT_SECTION_OPTIONS.find((o) => o.value === section);
  return known?.label ?? section;
}

export type SiteContentBlockPlacement = {
  title: string;
  intendedPage?: string;
  publicPath?: string;
  wiredToPublicSite: boolean;
  component?: string;
  fieldsUsed: string[];
  fallback?: string;
  duplicates?: string;
};

/** Известные демо-ключи и фактическая связь с публичным frontend (по коду на диске). */
export const SITE_CONTENT_BLOCK_PLACEMENTS: Record<string, SiteContentBlockPlacement> = {
  'home.hero': {
    title: 'Hero главной',
    intendedPage: 'Главная',
    publicPath: '/',
    wiredToPublicSite: false,
    component: 'frontend/src/pages/public/HomePage.tsx',
    fieldsUsed: ['content — не читается с API'],
    fallback: 'Заголовки и тексты hero зашиты в HomePage; productName/description из site-settings',
  },
  'home.disclaimer': {
    title: 'Дисклеймер ИИ',
    intendedPage: 'Главная / консультация',
    publicPath: '/consult',
    wiredToPublicSite: false,
    component: 'frontend/src/components/consultation/ConsultationChatComposer.tsx',
    fieldsUsed: ['content — не читается с API'],
    fallback: 'Статический disclaimer в компонентах консультации и DiagnosticSummary',
  },
  'home.promo.brakes': {
    title: 'Акция на тормоза',
    intendedPage: 'Главная',
    publicPath: '/',
    wiredToPublicSite: false,
    fieldsUsed: ['content — не читается с API'],
    fallback: 'На публичном сайте нет загрузчика promo-блоков',
  },
  'contacts.hours': {
    title: 'Режим работы',
    intendedPage: 'Контакты на сайте',
    publicPath: '/about',
    wiredToPublicSite: false,
    component: 'Footer, HomePage, AboutPage (productConfig.workingHours)',
    fieldsUsed: ['content — не читается с API'],
    fallback: 'Поле «Часы работы» в «Оформление сайта» (site-settings)',
    duplicates: 'Дублирует раздел «Оформление сайта» → часы работы',
  },
  'contacts.evacuation': {
    title: 'Эвакуатор',
    intendedPage: 'Контакты',
    publicPath: '/about',
    wiredToPublicSite: false,
    fieldsUsed: ['content — не читается с API'],
    fallback: 'Телефон и адрес — в site-settings; текст про эвакуатор только в баннере безопасности консультации',
  },
};

export function placementForKey(key: string): SiteContentBlockPlacement | null {
  return SITE_CONTENT_BLOCK_PLACEMENTS[key] ?? null;
}

/** Ключи, зарезервированные под будущую интеграцию (подсказка при создании). */
export const SITE_CONTENT_SUGGESTED_KEYS = Object.keys(SITE_CONTENT_BLOCK_PLACEMENTS);