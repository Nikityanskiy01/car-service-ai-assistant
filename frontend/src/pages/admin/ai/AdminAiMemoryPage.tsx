import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  backfillCaseMemory,
  getCaseMemoryStats,
  searchCaseMemory,
  type CaseMemorySearchResponse,
  type CaseMemorySearchResult,
  type CaseMemoryStats,
} from '../../../api/adminAi';
import { FormField } from '../../../components/forms/FormField';
import { PageHeader } from '../../../components/layout/dashboard/PageHeader';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Input } from '../../../components/ui/Input';
import { Loader } from '../../../components/ui/Loader';
import { Textarea } from '../../../components/ui/Textarea';
import { formatShortDateTime } from '../../../lib/clientMeta';
import { usePageMeta } from '../../../hooks/usePageMeta';
import { toast } from '../../../lib/toast';

const BACKFILL_LIMIT = 200;

function sourceLabel(source: CaseMemorySearchResult['source']) {
  return source === 'semantic' ? 'Семантический' : 'Текстовый';
}

function formatCost(minor: number | null) {
  if (minor == null) return null;
  return `от ${Math.round(minor / 100).toLocaleString('ru-RU')} ₽`;
}

export function AdminAiMemoryPage() {
  usePageMeta({
    title: 'Память кейсов',
    description: 'Похожие завершённые консультации для подсказок ИИ-диагностики.',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<CaseMemoryStats | null>(null);

  const [symptoms, setSymptoms] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [conditions, setConditions] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchTouched, setSearchTouched] = useState(false);
  const [searchResult, setSearchResult] = useState<CaseMemorySearchResponse | null>(null);

  const [backfillConfirmOpen, setBackfillConfirmOpen] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [backfillResult, setBackfillResult] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStats(await getCaseMemoryStats());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const coverageFraction = useMemo(() => {
    if (!stats?.completedSessions) return 0;
    return Math.min(100, Math.max(0, stats.coveragePercent));
  }, [stats]);

  const eligibleCoverage = stats?.eligibleCoveragePercent;
  const eligibleCount = stats?.eligibleForIndexingSessions;

  async function onSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = symptoms.trim();
    if (!q) {
      toast.error('Опишите симптомы неисправности');
      return;
    }
    setSearching(true);
    setSearchTouched(true);
    setError(null);
    try {
      setSearchResult(
        await searchCaseMemory({
          symptoms: q,
          make: make.trim() || undefined,
          model: model.trim() || undefined,
          conditions: conditions.trim() || undefined,
          limit: 8,
        }),
      );
    } catch (e) {
      setSearchResult(null);
      toast.error(e instanceof Error ? e.message : 'Ошибка поиска');
    } finally {
      setSearching(false);
    }
  }

  async function confirmBackfill() {
    setBackfilling(true);
    setBackfillResult(null);
    setError(null);
    try {
      const result = await backfillCaseMemory({ limit: BACKFILL_LIMIT });
      setBackfillConfirmOpen(false);
      setBackfillResult(
        `Обработано сессий: ${result.total}. Добавлено или обновлено в индексе: ${result.indexed}. Пропущено: ${result.skipped}.`,
      );
      await loadStats();
      toast.success('Индексация завершена');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Ошибка индексации');
    } finally {
      setBackfilling(false);
    }
  }

  if (loading) return <Loader label="Загружаем память кейсов…" />;
  if (error && !stats) return <ErrorState message={error} onRetry={() => void loadStats()} />;

  return (
    <div className="stack dashboard-page ai-memory-studio">
      <PageHeader
        title="Память кейсов"
        description="Анонимизированные завершённые консультации помогают ИИ находить похожие ситуации. Это не замена подтверждённым диагнозам мастера."
        actions={
          <Button type="button" onClick={() => setBackfillConfirmOpen(true)} disabled={backfilling}>
            {backfilling ? 'Индексация…' : 'Запустить индексацию'}
          </Button>
        }
      />

      <div className="ai-memory-info" role="note">
        <p>
          <strong>Кейс</strong> — завершённая консультация с сохранёнными симптомами. В индекс попадают марка,
          модель, категория симптомов и до пяти гипотез ИИ (названия работ), <strong>без</strong> имени клиента и
          полного текста переписки. Подтверждённые диагнозы после ремонта идут в промпт отдельно (обратная связь
          менеджера), а не через эту таблицу.
        </p>
      </div>

      {error ? (
        <div className="ai-memory-banner-error" role="alert">
          <span>{error}</span>
          <Button type="button" variant="secondary" onClick={() => void loadStats()}>
            Повторить
          </Button>
        </div>
      ) : null}

      {backfillResult ? <p className="ai-memory-backfill-result">{backfillResult}</p> : null}

      {stats ? (
        <>
          <div className="ai-memory-kpi-row">
            <figure className="ai-memory-kpi">
              <p className="ai-memory-kpi-value">{stats.completedSessions}</p>
              <p className="ai-memory-kpi-label">Завершённые консультации</p>
            </figure>
            <figure className="ai-memory-kpi">
              <p className="ai-memory-kpi-value">{stats.indexedSessions}</p>
              <p className="ai-memory-kpi-label">Проиндексированные кейсы</p>
            </figure>
            <figure className="ai-memory-kpi">
              <p className="ai-memory-kpi-value">{stats.coveragePercent}%</p>
              <p className="ai-memory-kpi-label">Покрытие индексации</p>
            </figure>
          </div>

          <section className="ai-memory-coverage" aria-label="Покрытие индексации">
            <div className="ai-memory-coverage-head">
              <h2>Покрытие индексации</h2>
              <p className="ai-memory-coverage-meta">
                {stats.indexedSessions} / {stats.completedSessions} завершённых · {stats.coveragePercent}%
                {eligibleCount != null && eligibleCoverage != null
                  ? ` · по подходящим: ${stats.indexedSessions} / ${eligibleCount} (${eligibleCoverage}%)`
                  : ''}
              </p>
            </div>
            <div
              className="ai-memory-coverage-bar"
              role="progressbar"
              aria-valuenow={coverageFraction}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Доля проиндексированных завершённых консультаций"
            >
              <div className="ai-memory-coverage-fill" style={{ width: `${coverageFraction}%` }} />
            </div>
            <p className="ai-memory-coverage-hint">
              В знаменателе — все сессии со статусом «завершена». Индексируются только кейсы с заполненными
              симптомами; остальные не считаются ошибкой. Повторный запуск индексации обновляет существующие записи
              (безопасно).
            </p>
          </section>
        </>
      ) : null}

      <div className="ai-memory-workspace">
        <div className="ai-memory-panel">
          <header className="ai-memory-panel-head">
            <h2>Проверка поиска</h2>
            <p>Введите симптомы, как в реальной консультации. Результаты совпадают с логикой подбора для ИИ.</p>
          </header>
          <div className="ai-memory-panel-body">
            <form className="ai-memory-search-form" onSubmit={(e) => void onSearch(e)}>
              <FormField
                label="Симптомы неисправности"
                htmlFor="ai-memory-symptoms"
                required
                hint="Например: скрип при торможении, вибрация на скорости"
              >
                <Textarea
                  id="ai-memory-symptoms"
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="Опишите симптомы"
                  rows={4}
                  required
                  disabled={searching}
                />
              </FormField>
              <div className="ai-memory-search-row">
                <FormField label="Марка" htmlFor="ai-memory-make" hint="Необязательно">
                  <Input
                    id="ai-memory-make"
                    value={make}
                    onChange={(e) => setMake(e.target.value)}
                    placeholder="Toyota"
                    autoComplete="off"
                    disabled={searching}
                  />
                </FormField>
                <FormField label="Модель" htmlFor="ai-memory-model" hint="Необязательно">
                  <Input
                    id="ai-memory-model"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="Camry"
                    autoComplete="off"
                    disabled={searching}
                  />
                </FormField>
              </div>
              <FormField
                label="Условия возникновения"
                htmlFor="ai-memory-conditions"
                hint="Необязательно — учитывается в тексте для векторизации"
              >
                <Input
                  id="ai-memory-conditions"
                  value={conditions}
                  onChange={(e) => setConditions(e.target.value)}
                  placeholder="На холодную, при повороте руля…"
                  disabled={searching}
                />
              </FormField>
              <Button type="submit" disabled={searching}>
                {searching ? 'Поиск…' : 'Найти похожие кейсы'}
              </Button>
            </form>

            {!searchTouched ? (
              <EmptyState
                title="Поиск не выполнялся"
                description="Заполните симптомы и нажмите «Найти похожие кейсы», чтобы увидеть, что получит ИИ."
              />
            ) : searching ? (
              <Loader label="Ищем похожие кейсы…" />
            ) : searchResult && !searchResult.results.length ? (
              <EmptyState
                title="Похожие кейсы не найдены"
                description="Попробуйте другие формулировки или проверьте, что индекс не пуст."
              />
            ) : searchResult ? (
              <div className="ai-memory-panel-body" style={{ padding: '16px 0 0', borderTop: '1px solid var(--color-border)', marginTop: 16 }}>
                <p className="ai-memory-coverage-meta" style={{ marginBottom: 12 }}>
                  Найдено: {searchResult.results.length}
                  {!searchResult.semanticEnabled ? ' · семантический поиск выключен' : ''}
                </p>
                <ul className="ai-memory-results">
                  {searchResult.results.map((row, idx) => (
                    <li key={`${row.source}-${row.make}-${row.model}-${idx}`} className="ai-memory-result">
                      <div className="ai-memory-result-head">
                        <p className="ai-memory-result-title">
                          {[row.make, row.model].filter(Boolean).join(' ') || 'Авто не указано'}
                        </p>
                        <div className="ai-memory-result-badges">
                          <span
                            className={`ai-memory-badge${row.source === 'semantic' ? ' is-semantic' : ''}`}
                          >
                            {sourceLabel(row.source)}
                          </span>
                          <span className="ai-memory-badge is-ai-hint">Гипотезы ИИ</span>
                        </div>
                      </div>
                      <p className="ai-memory-result-meta">
                        {row.symptomCategory ? `Категория: ${row.symptomCategory}` : 'Категория не определена'}
                        {row.categoryMatch ? ' · категория совпала с запросом' : ''}
                        {row.score != null ? ` · сходство векторов: ${row.score}` : ''}
                        {formatCost(row.costFromMinor) ? ` · ${formatCost(row.costFromMinor)}` : ''}
                      </p>
                      {row.topRecommendations?.length ? (
                        <div className="ai-memory-result-recs">
                          <span className="ai-memory-result-recs-label">Предполагаемые работы (из консультации)</span>
                          {row.topRecommendations.join(' · ')}
                        </div>
                      ) : (
                        <p className="ai-memory-result-meta">Работы в кейсе не сохранены</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        <aside className="ai-memory-panel" aria-label="Конфигурация памяти кейсов">
          <header className="ai-memory-panel-head">
            <h2>Конфигурация</h2>
            <p>Параметры из окружения сервера (только просмотр).</p>
          </header>
          <div className="ai-memory-panel-body">
            {stats ? (
              <dl className="ai-memory-config-list">
                <div className="ai-memory-config-row">
                  <dt>Семантический поиск</dt>
                  <dd>
                    {stats.semanticEnabled ? 'Включён' : 'Выключен'}
                    <span className="ai-memory-config-hint">CASE_MEMORY_SEMANTIC_ENABLED</span>
                  </dd>
                </div>
                <div className="ai-memory-config-row">
                  <dt>Модель векторизации</dt>
                  <dd>
                    {stats.embeddingModel || '—'}
                    <span className="ai-memory-config-hint">LLM_EMBEDDING_MODEL</span>
                  </dd>
                </div>
                <div className="ai-memory-config-row">
                  <dt>Максимум кейсов в ответе ИИ</dt>
                  <dd>
                    {stats.topK}
                    <span className="ai-memory-config-hint">CASE_MEMORY_TOP_K</span>
                  </dd>
                </div>
                <div className="ai-memory-config-row">
                  <dt>Резервный текстовый поиск</dt>
                  <dd>
                    {stats.lexicalFallback ? 'Включён' : 'Выключен'}
                    <span className="ai-memory-config-hint">CASE_MEMORY_LEXICAL_FALLBACK</span>
                  </dd>
                </div>
                <div className="ai-memory-config-row">
                  <dt>Последняя индексация</dt>
                  <dd>
                    {stats.lastIndexedAt ? formatShortDateTime(stats.lastIndexedAt) : '—'}
                  </dd>
                </div>
                {stats.pgvectorEnabled != null ? (
                  <div className="ai-memory-config-row">
                    <dt>Ускорение pgvector</dt>
                    <dd>
                      {stats.pgvectorAvailable ? 'Доступно' : 'Недоступно'}
                      <span className="ai-memory-config-hint">CASE_MEMORY_PGVECTOR_ENABLED</span>
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={backfillConfirmOpen}
        title="Запустить индексацию?"
        text={`Будет обработано до ${BACKFILL_LIMIT} последних завершённых консультаций. В индекс попадут только сессии с симптомами; существующие записи обновятся. Это может занять несколько минут и обращается к модели векторизации.`}
        confirmLabel="Запустить"
        onCancel={() => setBackfillConfirmOpen(false)}
        onConfirm={() => void confirmBackfill()}
      />
    </div>
  );
}