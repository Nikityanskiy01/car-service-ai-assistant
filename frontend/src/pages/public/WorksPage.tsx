import { MessageSquare, Search, Wrench, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { cmsSiteItemListSchema } from '../../api/schemas';
import { WorkCaseCard } from '../../components/works/WorkCaseCard';
import { WorkDetailModal } from '../../components/works/WorkDetailModal';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Loader } from '../../components/ui/Loader';
import { Reveal } from '../../components/ui/Reveal';
import { SiteImage } from '../../components/ui/SiteImage';
import { siteImages } from '../../content/siteImages';
import { inferWorkCategory, WORK_CATEGORIES, type WorkItem } from '../../features/public-works/workCase';
import { useAsyncState } from '../../hooks/useAsyncState';
import { usePageMeta } from '../../hooks/usePageMeta';
import { cachedPublicFetch } from '../../lib/publicContentCache';

const CATEGORIES = WORK_CATEGORIES;

const fallbackWorks: WorkItem[] = [
  {
    id: 'fw1',
    title: 'Toyota Camry 2018 — вибрация при торможении',
    description: 'Диагностика тормозных дисков и суппортов, замена комплекта дисков и колодок.',
    problem: 'Вибрация в руль на скорости 70–90 км/ч при торможении',
    result: 'Биение устранено, тормозной путь в норме',
    term: '1 рабочий день',
    imageUrl: siteImages.works.brakes,
  },
  {
    id: 'fw2',
    title: 'Kia Rio 2019 — стук на кочках',
    description: 'Замена передних стоек и опор, контрольный осмотр рычагов.',
    problem: 'Глухой стук спереди на неровностях',
    result: 'Подвеска работает тихо, люфты устранены',
    term: '1–2 дня',
    imageUrl: siteImages.works.suspension,
  },
  {
    id: 'fw3',
    title: 'Volkswagen Polo 2020 — нестабильные обороты',
    description: 'Диагностика дроссельной заслонки, чистка, адаптация и тест-драйв.',
    problem: 'Плавающие обороты холостого хода',
    result: 'Работа двигателя стабилизирована',
    term: '1 рабочий день',
    imageUrl: siteImages.works.diagnostics,
  },
  {
    id: 'fw4',
    title: 'Hyundai Solaris 2017 — плановое ТО 90 тыс.',
    description: 'Масло, фильтры, свечи, промывка системы охлаждения.',
    problem: 'Регламентное обслуживание по пробегу',
    result: 'ТО выполнено, рекомендации по следующим узлам зафиксированы',
    term: 'в день обращения',
    imageUrl: siteImages.works.service,
  },
  {
    id: 'fw5',
    title: 'Skoda Octavia 2016 — рывки АКПП',
    description: 'Замена масла и фильтра АКПП, адаптация коробки.',
    problem: 'Рывки при переключении 2–3 передачи',
    result: 'Переключения стали плавными',
    term: '1 день',
    imageUrl: siteImages.works.transmission,
  },
  {
    id: 'fw6',
    title: 'Renault Duster 2015 — разряд АКБ',
    description: 'Поиск паразитного потребления, ремонт цепи освещения багажника.',
    problem: 'Аккумулятор садится за ночь',
    result: 'Утечка устранена, заряд держится',
    term: '4 часа',
    imageUrl: siteImages.works.electrics,
  },
];

export function WorksPage() {
  usePageMeta({
    title: 'Выполненные работы',
    description: 'Реальные кейсы ремонта: симптом, диагностика, результат и сроки.',
    preloadImage: siteImages.hero.services,
  });

  const { data, error, loading, reload } = useAsyncState<WorkItem[]>(() =>
    cachedPublicFetch('site-items:work', () => api('/content/site-items?kind=work', { schema: cmsSiteItemListSchema }) as Promise<WorkItem[]>),
  );
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<WorkItem | null>(null);

  const works = data?.length ? data : fallbackWorks;
  const showLoadError = Boolean(error) && works.length === 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return works.filter((item) => {
      const cat = inferWorkCategory(item);
      if (categoryFilter !== 'all' && cat !== categoryFilter) return false;
      if (!q) return true;
      const haystack = [item.title, item.problem, item.result, item.description, item.term]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [works, categoryFilter, search]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of works) {
      const cat = inferWorkCategory(item);
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return counts;
  }, [works]);

  const avgTermLabel = useMemo(() => {
    const terms = works.map((w) => w.term).filter(Boolean);
    if (!terms.length) return '1–2 дня';
    const sameDay = terms.filter((t) => /день|час/i.test(t || '')).length;
    return sameDay >= terms.length / 2 ? 'в день обращения' : '1–2 дня';
  }, [works]);

  const heroHighlights = useMemo(
    () => [
      { value: String(works.length), label: 'кейсов в каталоге' },
      { value: String(CATEGORIES.length - 2), label: 'направлений' },
      { value: avgTermLabel, label: 'типичный срок' },
      { value: '100%', label: 'итог подтверждает мастер' },
    ],
    [works.length, avgTermLabel],
  );

  return (
    <div className="fm-page fm-works-page">
      <Reveal as="header" className="fm-works-hero">
        <div className="fm-works-hero__copy">
          <p className="fm-pill">
            <Wrench size={14} aria-hidden="true" />
            Кейсы из сервиса
          </p>
          <h1>Выполненные работы</h1>
          <p>
            Реальные ремонты: симптом, что нашли на диагностике и какой результат получил клиент — с понятными
            сроками.
          </p>
          <div className="fm-actions">
            <Link className="fm-btn fm-btn-primary" to="/consult">
              <MessageSquare size={16} aria-hidden="true" />
              Описать свою проблему
            </Link>
            <Link className="fm-btn fm-btn-outline" to="/booking">
              Записаться в сервис
            </Link>
          </div>
        </div>

        <div className="fm-works-hero__visual">
          <SiteImage className="fm-works-hero__photo" src={siteImages.hero.services} alt="" priority />
          <div className="fm-works-hero__stats">
            {heroHighlights.map((item) => (
              <div key={item.label} className="fm-works-highlight">
                <strong>{item.value}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal delay={120} className="fm-works-toolbar">
        <div className="fm-works-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder="Поиск по авто, симптому или результату…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Поиск по кейсам"
          />
          {search ? (
            <button type="button" className="fm-works-search-clear" onClick={() => setSearch('')} aria-label="Очистить">
              <X size={16} />
            </button>
          ) : null}
        </div>

        <div className="fm-works-filters" role="tablist" aria-label="Фильтр по направлению">
          {CATEGORIES.map((cat) => {
            const count = cat.id === 'all' ? works.length : categoryCounts.get(cat.id) || 0;
            if (cat.id !== 'all' && count === 0) return null;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={categoryFilter === cat.id}
                className={`fm-works-filter${categoryFilter === cat.id ? ' is-active' : ''}`}
                onClick={() => setCategoryFilter(cat.id)}
              >
                {cat.label}
                <span className="fm-works-filter-count">{count}</span>
              </button>
            );
          })}
        </div>
      </Reveal>

      {loading ? <Loader /> : null}
      {showLoadError ? <ErrorState message={error!} onRetry={() => void reload()} /> : null}

      {!loading && filtered.length === 0 ? (
        <EmptyState
          description={
            search || categoryFilter !== 'all'
              ? 'По вашему запросу кейсов не найдено. Попробуйте другой фильтр или сбросьте поиск.'
              : 'Пока нет опубликованных кейсов.'
          }
        />
      ) : null}

      {!loading && filtered.length > 0 ? (
        <>
          <p className="fm-works-results" aria-live="polite">
            {filtered.length === works.length
              ? `Показаны все ${filtered.length} кейсов`
              : `Найдено ${filtered.length} из ${works.length}`}
          </p>

          {filtered.length > 0 ? (
            <div className="fm-works-grid">
              {filtered.map((item, i) => (
                <Reveal key={item.id} delay={60 + (i % 3) * 50}>
                  <WorkCaseCard item={item} onOpen={setSelected} />
                </Reveal>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      <Reveal delay={100}>
        <section className="fm-dual-cta fm-works-cta">
          <article className="fm-card">
            <h3>Похожая проблема?</h3>
            <p>
              Опишите симптомы в ИИ-чате — получите предварительный разбор, оценку срочности и чек-лист проверок за
              2–4 минуты.
            </p>
            <Link className="fm-btn fm-btn-primary" to="/consult">
              Начать диагностику
            </Link>
          </article>
          <article className="fm-card fm-card-accent">
            <h3>Готовы к записи?</h3>
            <p>Запишитесь в сервис — мастер получит контекст из чата или выберите услугу из каталога.</p>
            <Link className="fm-btn fm-btn-outline" to="/booking">
              Записаться в сервис
            </Link>
          </article>
        </section>
      </Reveal>

      <WorkDetailModal item={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
