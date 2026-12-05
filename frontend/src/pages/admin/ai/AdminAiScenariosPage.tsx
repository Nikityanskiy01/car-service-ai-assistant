import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, MoreHorizontal } from 'lucide-react';
import {
  createScenario,
  createScenarioHint,
  createScenarioQuestion,
  deleteScenario,
  deleteScenarioHint,
  deleteScenarioQuestion,
  listScenarios,
  updateScenario,
  updateScenarioHint,
  updateScenarioQuestion,
  type ConsultationScenario,
} from '../../../api/adminReference';
import { ScenarioTextItemsSection } from '../../../components/admin/ai/ScenarioTextItemsSection';
import { AdminTextDialog } from '../../../components/admin/AdminTextDialog';
import { FormField } from '../../../components/forms/FormField';
import { PageHeader } from '../../../components/layout/dashboard/PageHeader';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../../components/console/ui/dropdown-menu';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Input } from '../../../components/ui/Input';
import { Loader } from '../../../components/ui/Loader';
import { usePageMeta } from '../../../hooks/usePageMeta';
import { toast } from '../../../lib/toast';

function sortByOrder<T extends { order: number }>(rows: T[]) {
  return [...rows].sort((a, b) => a.order - b.order);
}

export function AdminAiScenariosPage() {
  usePageMeta({
    title: 'Сценарии консультации',
    description: 'Шаблоны вопросов и подсказок для клиентской ИИ-диагностики.',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scenarios, setScenarios] = useState<ConsultationScenario[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [mobileDetail, setMobileDetail] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ConsultationScenario | null>(null);
  const [busy, setBusy] = useState(false);
  const [editItem, setEditItem] = useState<{ kind: 'question' | 'hint'; id: string; text: string } | null>(null);
  const [editScenarioOpen, setEditScenarioOpen] = useState(false);

  const selected = scenarios.find((s) => s.id === selectedId) || null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return scenarios;
    return scenarios.filter((s) => s.title.toLowerCase().includes(q));
  }, [scenarios, search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listScenarios();
      setScenarios(rows);
      setSelectedId((prev) => {
        if (prev && rows.some((r) => r.id === prev)) return prev;
        return rows[0]?.id ?? null;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function selectScenario(id: string) {
    setSelectedId(id);
    setMobileDetail(true);
  }

  async function onCreateScenario(values: Record<string, string>) {
    const title = values.title?.trim();
    if (!title) {
      toast.error('Укажите название сценария');
      return;
    }
    setBusy(true);
    try {
      const row = await createScenario({
        title,
        description: values.description?.trim() || undefined,
      });
      await load();
      setSelectedId(row.id);
      setMobileDetail(true);
      setCreateOpen(false);
      toast.success('Сценарий создан');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось создать сценарий');
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function onSaveScenarioMeta(values: Record<string, string>) {
    if (!selected) return;
    const title = values.title?.trim();
    if (!title) return;
    setBusy(true);
    try {
      await updateScenario(selected.id, {
        title,
        description: values.description?.trim() || null,
      });
      await load();
      setEditScenarioOpen(false);
      toast.success('Сценарий обновлён');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось сохранить');
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(scenario: ConsultationScenario) {
    setBusy(true);
    try {
      await updateScenario(scenario.id, { active: !scenario.active });
      await load();
      toast.success(scenario.active ? 'Сценарий деактивирован' : 'Сценарий активирован');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось обновить статус');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await deleteScenario(pendingDelete.id);
      if (selectedId === pendingDelete.id) {
        setSelectedId(null);
        setMobileDetail(false);
      }
      setPendingDelete(null);
      await load();
      toast.success('Сценарий удалён');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось удалить сценарий');
    } finally {
      setBusy(false);
    }
  }

  async function onAddQuestion(text: string) {
    if (!selected) return;
    setBusy(true);
    try {
      const order = (selected.questions?.length || 0) + 1;
      await createScenarioQuestion(selected.id, { text, order });
      await load();
      toast.success('Вопрос добавлен');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось добавить вопрос');
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function onAddHint(text: string) {
    if (!selected) return;
    setBusy(true);
    try {
      const order = (selected.hints?.length || 0) + 1;
      await createScenarioHint(selected.id, { text, order });
      await load();
      toast.success('Подсказка добавлена');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось добавить подсказку');
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function moveQuestion(id: string, direction: 'up' | 'down') {
    if (!selected?.questions?.length) return;
    const sorted = sortByOrder(selected.questions);
    const index = sorted.findIndex((q) => q.id === id);
    const swapWith = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || swapWith < 0 || swapWith >= sorted.length) return;
    const a = sorted[index]!;
    const b = sorted[swapWith]!;
    setBusy(true);
    try {
      await updateScenarioQuestion(a.id, { order: b.order });
      await updateScenarioQuestion(b.id, { order: a.order });
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось изменить порядок');
    } finally {
      setBusy(false);
    }
  }

  async function moveHint(id: string, direction: 'up' | 'down') {
    if (!selected?.hints?.length) return;
    const sorted = sortByOrder(selected.hints);
    const index = sorted.findIndex((h) => h.id === id);
    const swapWith = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || swapWith < 0 || swapWith >= sorted.length) return;
    const a = sorted[index]!;
    const b = sorted[swapWith]!;
    setBusy(true);
    try {
      await updateScenarioHint(a.id, { order: b.order });
      await updateScenarioHint(b.id, { order: a.order });
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось изменить порядок');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loader label="Загружаем сценарии…" />;
  if (error && !scenarios.length) return <ErrorState message={error} onRetry={() => void load()} />;

  const questionCount = selected?.questions?.length ?? 0;
  const hintCount = selected?.hints?.length ?? 0;

  return (
    <div
      className={`stack dashboard-page ai-scenarios-studio${mobileDetail && selected ? ' is-mobile-detail' : ''}`}
    >
      <PageHeader
        title="Сценарии консультации"
        description="Настройте вопросы и подсказки, которые клиент видит в ИИ-диагностике. Активен может быть несколько сценариев — клиенту показываются только активные."
        actions={
          <Button type="button" onClick={() => setCreateOpen(true)} disabled={busy}>
            Создать сценарий
          </Button>
        }
      />

      {error ? (
        <div className="ai-scenarios-banner-error" role="alert">
          <span>{error}</span>
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Повторить
          </Button>
        </div>
      ) : null}

      <div className="ai-scenarios-workspace">
        <aside className="ai-scenarios-panel ai-scenarios-list-panel" aria-label="Список сценариев">
          <div className="ai-scenarios-list-toolbar">
            <FormField label="Поиск" htmlFor="ai-scenario-search">
              <Input
                id="ai-scenario-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Название сценария"
                autoComplete="off"
              />
            </FormField>
            <p className="ai-scenarios-list-count">
              {filtered.length} из {scenarios.length}
            </p>
          </div>

          {scenarios.length === 0 ? (
            <EmptyState
              title="Сценариев пока нет"
              description="Создайте первый сценарий для клиентской ИИ-диагностики."
              action={
                <Button type="button" onClick={() => setCreateOpen(true)}>
                  Создать сценарий
                </Button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState title="Ничего не найдено" description="Измените запрос поиска." />
          ) : (
            <ul className="ai-scenarios-list">
              {filtered.map((item) => (
                <li key={item.id} className="ai-scenarios-list-row">
                  <button
                    type="button"
                    className={[
                      'ai-scenarios-list-btn',
                      selectedId === item.id ? 'is-selected' : '',
                      item.active ? '' : 'is-inactive',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-current={selectedId === item.id ? 'true' : undefined}
                    onClick={() => selectScenario(item.id)}
                  >
                    <span className="ai-scenarios-list-title-row">
                      <strong>{item.title}</strong>
                      {!item.active ? <span className="ai-scenarios-pill is-off">Неактивен</span> : null}
                    </span>
                    <span className="ai-scenarios-list-meta">
                      {item.questions?.length || 0} вопр. · {item.hints?.length || 0} подск.
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="ai-scenarios-panel ai-scenarios-editor-panel" aria-label="Редактор сценария">
          {!selected ? (
            <div className="ai-scenarios-editor-empty">
              <EmptyState title="Выберите сценарий" description="Слева — список сценариев консультации." />
            </div>
          ) : (
            <div className="ai-scenarios-editor">
              <header className="ai-scenarios-editor-head">
                <div className="ai-scenarios-editor-head-main">
                  <button
                    type="button"
                    className="btn btn-ghost ai-scenarios-back-mobile"
                    onClick={() => setMobileDetail(false)}
                  >
                    <ArrowLeft size={16} aria-hidden />
                    К списку
                  </button>
                  <h2>{selected.title}</h2>
                  {selected.description ? (
                    <p className="ai-scenarios-editor-desc">{selected.description}</p>
                  ) : (
                    <p className="ai-scenarios-editor-desc">Описание не задано</p>
                  )}
                  <div className="ai-scenarios-status-row">
                    <span className={`ai-scenarios-status${selected.active ? ' is-on' : ''}`}>
                      {selected.active ? 'Активен для клиентов' : 'Выключен для клиентов'}
                    </span>
                  </div>
                </div>
                <div className="ai-scenarios-editor-actions">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void toggleActive(selected)}
                  >
                    {selected.active ? 'Деактивировать' : 'Активировать'}
                  </Button>
                  <Button type="button" variant="secondary" disabled={busy} onClick={() => setEditScenarioOpen(true)}>
                    Изменить
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button type="button" className="ai-scenarios-icon-btn" aria-label="Дополнительные действия">
                        <MoreHorizontal size={18} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onSelect={() => setPendingDelete(selected)}
                      >
                        Удалить сценарий…
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </header>

              <ScenarioTextItemsSection
                title="Вопросы"
                countLabel={`${questionCount} ${questionCount === 1 ? 'вопрос' : questionCount < 5 ? 'вопроса' : 'вопросов'}`}
                items={(selected.questions || []).map((q) => ({ id: q.id, order: q.order, text: q.text }))}
                emptyMessage="В этом сценарии пока нет вопросов"
                emptyActionLabel="Добавить первый вопрос"
                addButtonLabel="Добавить вопрос"
                submitAddLabel="Добавить"
                placeholder="Формулировка вопроса для клиента"
                busy={busy}
                onAdd={onAddQuestion}
                onEdit={(item) => setEditItem({ kind: 'question', id: item.id, text: item.text })}
                onDelete={async (id) => {
                  await deleteScenarioQuestion(id);
                  await load();
                  toast.success('Вопрос удалён');
                }}
                onMove={moveQuestion}
              />

              <ScenarioTextItemsSection
                title="Подсказки"
                countLabel={`${hintCount} ${hintCount === 1 ? 'подсказка' : hintCount < 5 ? 'подсказки' : 'подсказок'}`}
                items={(selected.hints || []).map((h) => ({ id: h.id, order: h.order, text: h.text }))}
                emptyMessage="Подсказок пока нет"
                emptyActionLabel="Добавить первую подсказку"
                addButtonLabel="Добавить подсказку"
                submitAddLabel="Добавить"
                placeholder="Текст подсказки для клиента"
                busy={busy}
                onAdd={onAddHint}
                onEdit={(item) => setEditItem({ kind: 'hint', id: item.id, text: item.text })}
                onDelete={async (id) => {
                  await deleteScenarioHint(id);
                  await load();
                  toast.success('Подсказка удалена');
                }}
                onMove={moveHint}
              />
            </div>
          )}
        </section>
      </div>

      <AdminTextDialog
        open={createOpen}
        title="Новый сценарий"
        submitLabel="Создать сценарий"
        fields={[
          { name: 'title', label: 'Название сценария', value: '' },
          {
            name: 'description',
            label: 'Описание (необязательно)',
            value: '',
            multiline: true,
            required: false,
          },
        ]}
        onClose={() => setCreateOpen(false)}
        onSubmit={onCreateScenario}
      />

      <AdminTextDialog
        open={editScenarioOpen}
        title="Настройки сценария"
        fields={[
          { name: 'title', label: 'Название', value: selected?.title || '' },
          {
            name: 'description',
            label: 'Описание',
            value: selected?.description || '',
            multiline: true,
            required: false,
          },
        ]}
        onClose={() => setEditScenarioOpen(false)}
        onSubmit={onSaveScenarioMeta}
      />

      <AdminTextDialog
        open={!!editItem}
        title={editItem?.kind === 'hint' ? 'Изменить подсказку' : 'Изменить вопрос'}
        fields={[{ name: 'text', label: 'Текст', value: editItem?.text || '', multiline: true }]}
        onClose={() => setEditItem(null)}
        onSubmit={async (values) => {
          if (!editItem || !values.text?.trim()) return;
          setBusy(true);
          try {
            if (editItem.kind === 'question') {
              await updateScenarioQuestion(editItem.id, { text: values.text.trim() });
            } else {
              await updateScenarioHint(editItem.id, { text: values.text.trim() });
            }
            setEditItem(null);
            await load();
            toast.success('Сохранено');
          } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Не удалось сохранить');
            throw e;
          } finally {
            setBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={!!pendingDelete}
        title="Удалить сценарий?"
        text={
          pendingDelete
            ? `Сценарий «${pendingDelete.title}» и все его вопросы и подсказки будут удалены без восстановления.`
            : ''
        }
        confirmLabel="Удалить"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}