import { useCallback, useEffect, useMemo, useState } from 'react';
import { MoreHorizontal, Pencil } from 'lucide-react';
import {
  createReferenceMaterial,
  createServiceCategory,
  deleteReferenceMaterial,
  deleteServiceCategory,
  listReferenceMaterials,
  listServiceCategories,
  updateReferenceMaterial,
  updateServiceCategory,
  type ReferenceMaterial,
  type ServiceCategory,
} from '../../../api/adminReference';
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
import { DataTable } from '../../../components/ui/DataTable';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Input } from '../../../components/ui/Input';
import { Loader } from '../../../components/ui/Loader';
import { Modal } from '../../../components/ui/Modal';
import { Select } from '../../../components/ui/Select';
import { Tabs } from '../../../components/ui/Tabs';
import { Textarea } from '../../../components/ui/Textarea';
import { usePageMeta } from '../../../hooks/usePageMeta';
import { formatShortDateTime } from '../../../lib/clientMeta';
import { toast } from '../../../lib/toast';

const CMS_TITLE_PREFIX = '[CMS_';

function isAdminMaterial(m: ReferenceMaterial) {
  return !m.title.startsWith(CMS_TITLE_PREFIX);
}

function excerptText(body: string, max = 120) {
  const flat = body.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, max)}…`;
}

function materialCountLabel(n: number) {
  if (n === 1) return '1 материал';
  if (n >= 2 && n <= 4) return `${n} материала`;
  return `${n} материалов`;
}

export function AdminAiReferencePage() {
  usePageMeta({
    title: 'Справочники',
    description: 'Категории услуг и текстовые материалы для внутренней классификации.',
  });

  const [tab, setTab] = useState<'categories' | 'materials'>('categories');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [materials, setMaterials] = useState<ReferenceMaterial[]>([]);

  const [catSearch, setCatSearch] = useState('');
  const [matSearch, setMatSearch] = useState('');
  const [matCategoryFilter, setMatCategoryFilter] = useState<string>('');

  const [createCatOpen, setCreateCatOpen] = useState(false);
  const [editCat, setEditCat] = useState<ServiceCategory | null>(null);
  const [pendingDeleteCat, setPendingDeleteCat] = useState<ServiceCategory | null>(null);

  const [materialModal, setMaterialModal] = useState<
    | { mode: 'create' }
    | { mode: 'view'; material: ReferenceMaterial }
    | { mode: 'edit'; material: ReferenceMaterial }
    | null
  >(null);
  const [matTitle, setMatTitle] = useState('');
  const [matBody, setMatBody] = useState('');
  const [matCategoryId, setMatCategoryId] = useState<string>('');
  const [pendingDeleteMat, setPendingDeleteMat] = useState<ReferenceMaterial | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, mats] = await Promise.all([listServiceCategories(), listReferenceMaterials()]);
      setCategories(cats);
      setMaterials(mats.filter(isAdminMaterial));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const materialsByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of materials) {
      if (!m.categoryId) continue;
      map.set(m.categoryId, (map.get(m.categoryId) ?? 0) + 1);
    }
    return map;
  }, [materials]);

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description?.toLowerCase().includes(q) ?? false),
    );
  }, [categories, catSearch]);

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    return materials.filter((m) => {
      if (matCategoryFilter && (m.categoryId ?? '') !== matCategoryFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q) ||
        (m.category?.name?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [materials, matSearch, matCategoryFilter]);

  const headerAction =
    tab === 'categories' ? (
      <Button type="button" onClick={() => setCreateCatOpen(true)} disabled={busy}>
        Добавить категорию
      </Button>
    ) : (
      <Button
        type="button"
        onClick={() => {
          setMatTitle('');
          setMatBody('');
          setMatCategoryId('');
          setMaterialModal({ mode: 'create' });
        }}
        disabled={busy}
      >
        Добавить материал
      </Button>
    );

  function openMaterialView(material: ReferenceMaterial) {
    setMaterialModal({ mode: 'view', material });
  }

  function openMaterialEdit(material: ReferenceMaterial) {
    setMatTitle(material.title);
    setMatBody(material.body);
    setMatCategoryId(material.categoryId ?? '');
    setMaterialModal({ mode: 'edit', material });
  }

  useEffect(() => {
    if (!materialModal) return;
    if (materialModal.mode === 'create') {
      setMatTitle('');
      setMatBody('');
      setMatCategoryId('');
      return;
    }
    if (materialModal.mode === 'edit') {
      setMatTitle(materialModal.material.title);
      setMatBody(materialModal.material.body);
      setMatCategoryId(materialModal.material.categoryId ?? '');
    }
  }, [materialModal]);

  async function onCreateCategory(values: Record<string, string>) {
    const name = values.name?.trim();
    if (!name) {
      toast.error('Укажите название категории');
      return;
    }
    setBusy(true);
    try {
      await createServiceCategory({
        name,
        description: values.description?.trim() || undefined,
      });
      await load();
      setCreateCatOpen(false);
      toast.success('Категория создана');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось создать категорию');
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function onUpdateCategory(values: Record<string, string>) {
    if (!editCat) return;
    const name = values.name?.trim();
    if (!name) return;
    setBusy(true);
    try {
      await updateServiceCategory(editCat.id, {
        name,
        description: values.description?.trim() || null,
      });
      await load();
      setEditCat(null);
      toast.success('Категория обновлена');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось сохранить');
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteCategory() {
    if (!pendingDeleteCat) return;
    setBusy(true);
    try {
      await deleteServiceCategory(pendingDeleteCat.id);
      setPendingDeleteCat(null);
      await load();
      toast.success('Категория удалена');
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : 'Не удалось удалить категорию. При активных связях поле может обнулиться у сессий и материалов.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveMaterial() {
    const title = matTitle.trim();
    const body = matBody.trim();
    if (!title || !body) {
      toast.error('Заполните название и текст материала');
      return;
    }
    const categoryId = matCategoryId || null;
    setBusy(true);
    try {
      if (materialModal?.mode === 'create') {
        await createReferenceMaterial({ title, body, categoryId });
        toast.success('Материал создан');
      } else if (materialModal?.mode === 'edit') {
        await updateReferenceMaterial(materialModal.material.id, { title, body, categoryId });
        toast.success('Материал сохранён');
      } else {
        return;
      }
      setMaterialModal(null);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось сохранить материал');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteMaterial() {
    if (!pendingDeleteMat) return;
    setBusy(true);
    try {
      await deleteReferenceMaterial(pendingDeleteMat.id);
      if (materialModal?.mode !== 'create' && materialModal?.material.id === pendingDeleteMat.id) {
        setMaterialModal(null);
      }
      setPendingDeleteMat(null);
      await load();
      toast.success('Материал удалён');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось удалить материал');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !categories.length && !materials.length) {
    return <Loader label="Загружаем справочники…" />;
  }
  if (error && !categories.length && !materials.length) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="stack dashboard-page ai-reference-studio">
      <PageHeader
        title="Справочники"
        description="Категории услуг и текстовые материалы. Сценарии консультации настраиваются в отдельном разделе."
        actions={headerAction}
      />

      <div className="ai-reference-info" role="note">
        <p>
          <strong>Категории услуг</strong> — справочная метка для сессии консультации и отображения в карточках заявок.
          Публичный каталог услуг на сайте из другого источника; сценарии вопросов настраиваются в разделе «Сценарии
          консультации».
        </p>
        <ul>
          <li>
            <strong>Материалы</strong> — текстовые записи (здесь не показываются служебные записи CMS с префиксом
            [CMS_). Сейчас они <strong>не подмешиваются</strong> в запрос к языковой модели при ИИ-диагностике.
          </li>
          <li>
            Изменения сохраняются в базе и могут использоваться в админском CMS; для влияния на ответы ИИ нужна
            отдельная интеграция на сервере.
          </li>
        </ul>
      </div>

      {error ? (
        <div className="ai-reference-banner-error" role="alert">
          <span>{error}</span>
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Повторить
          </Button>
        </div>
      ) : null}

      <Tabs
        className="ai-reference-tabs"
        value={tab}
        onChange={(id) => setTab(id as 'categories' | 'materials')}
        items={[
          { id: 'categories', label: 'Категории услуг' },
          { id: 'materials', label: 'Материалы' },
        ]}
      />

      {tab === 'categories' ? (
        <section className="ai-reference-panel" aria-labelledby="tab-categories">
          <div className="ai-reference-toolbar">
            <div className="ai-reference-toolbar-filters">
              <FormField label="Поиск" htmlFor="ai-ref-cat-search">
                <Input
                  id="ai-ref-cat-search"
                  value={catSearch}
                  onChange={(e) => setCatSearch(e.target.value)}
                  placeholder="Название или описание"
                  autoComplete="off"
                />
              </FormField>
              <p className="ai-reference-count">
                {filteredCategories.length} из {categories.length}{' '}
                {categories.length === 1 ? 'категории' : 'категорий'}
              </p>
            </div>
          </div>

          {categories.length === 0 ? (
            <div className="ai-reference-panel-empty">
              <EmptyState
                title="Категорий пока нет"
                description="Создайте категорию, чтобы помечать сессии и привязывать к ней материалы."
                action={
                  <Button type="button" onClick={() => setCreateCatOpen(true)}>
                    Добавить категорию
                  </Button>
                }
              />
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="ai-reference-panel-empty">
              <EmptyState title="Ничего не найдено" description="Измените запрос поиска." />
            </div>
          ) : (
            <div className="ai-reference-table-wrap">
              <DataTable
                columns={[
                  { key: 'name', label: 'Название' },
                  { key: 'description', label: 'Описание' },
                  { key: 'linked', label: 'Материалы' },
                  { key: 'actions', label: '' },
                ]}
                rows={filteredCategories.map((c) => ({
                  name: <span className="ai-reference-cell-name">{c.name}</span>,
                  description: (
                    <span className="ai-reference-cell-muted">{c.description?.trim() || '—'}</span>
                  ),
                  linked: (
                    <span className="ai-reference-cell-muted">
                      {materialCountLabel(materialsByCategory.get(c.id) ?? 0)}
                    </span>
                  ),
                  actions: (
                    <div className="ai-reference-actions">
                      <button
                        type="button"
                        className="ai-reference-icon-btn"
                        aria-label={`Изменить «${c.name}»`}
                        disabled={busy}
                        onClick={() => setEditCat(c)}
                      >
                        <Pencil size={16} aria-hidden />
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="ai-reference-icon-btn"
                            aria-label={`Действия для «${c.name}»`}
                            disabled={busy}
                          >
                            <MoreHorizontal size={18} aria-hidden />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onSelect={() => setPendingDeleteCat(c)}
                          >
                            Удалить…
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ),
                }))}
              />
            </div>
          )}
        </section>
      ) : (
        <section className="ai-reference-panel" aria-labelledby="tab-materials">
          <div className="ai-reference-toolbar">
            <div className="ai-reference-toolbar-filters">
              <FormField label="Поиск" htmlFor="ai-ref-mat-search">
                <Input
                  id="ai-ref-mat-search"
                  value={matSearch}
                  onChange={(e) => setMatSearch(e.target.value)}
                  placeholder="Название или текст"
                  autoComplete="off"
                />
              </FormField>
              <FormField label="Категория" htmlFor="ai-ref-mat-cat">
                <Select
                  id="ai-ref-mat-cat"
                  value={matCategoryFilter}
                  onChange={(e) => setMatCategoryFilter(e.target.value)}
                >
                  <option value="">Все категории</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <p className="ai-reference-count">
                {filteredMaterials.length} из {materials.length}
              </p>
            </div>
          </div>

          {materials.length === 0 ? (
            <div className="ai-reference-panel-empty">
              <EmptyState
                title="Материалов пока нет"
                description="Добавьте текстовые записи для внутреннего справочника или будущей интеграции с ИИ."
                action={
                  <Button
                    type="button"
                    onClick={() => {
                      setMatTitle('');
                      setMatBody('');
                      setMatCategoryId('');
                      setMaterialModal({ mode: 'create' });
                    }}
                  >
                    Добавить материал
                  </Button>
                }
              />
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="ai-reference-panel-empty">
              <EmptyState title="Ничего не найдено" description="Измените поиск или фильтр по категории." />
            </div>
          ) : (
            <div className="ai-reference-table-wrap">
              <DataTable
                columns={[
                  { key: 'title', label: 'Название' },
                  { key: 'excerpt', label: 'Содержание' },
                  { key: 'category', label: 'Категория' },
                  { key: 'updated', label: 'Изменён' },
                  { key: 'actions', label: '' },
                ]}
                rows={filteredMaterials.map((m) => ({
                  title: (
                    <button
                      type="button"
                      className="ai-reference-row-btn"
                      onClick={() => openMaterialView(m)}
                    >
                      <span className="ai-reference-cell-name">{m.title}</span>
                    </button>
                  ),
                  excerpt: <span className="ai-reference-cell-excerpt">{excerptText(m.body)}</span>,
                  category: (
                    <span className="ai-reference-cell-muted">{m.category?.name ?? '—'}</span>
                  ),
                  updated: (
                    <span className="ai-reference-cell-muted tabular-nums">
                      {formatShortDateTime(m.updatedAt)}
                    </span>
                  ),
                  actions: (
                    <div className="ai-reference-actions">
                      <button
                        type="button"
                        className="ai-reference-icon-btn"
                        aria-label={`Изменить «${m.title}»`}
                        disabled={busy}
                        onClick={() => openMaterialEdit(m)}
                      >
                        <Pencil size={16} aria-hidden />
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="ai-reference-icon-btn"
                            aria-label={`Действия для «${m.title}»`}
                            disabled={busy}
                          >
                            <MoreHorizontal size={18} aria-hidden />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => openMaterialView(m)}>
                            Открыть
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onSelect={() => setPendingDeleteMat(m)}
                          >
                            Удалить…
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ),
                }))}
              />
            </div>
          )}
        </section>
      )}

      <AdminTextDialog
        open={createCatOpen}
        title="Новая категория услуг"
        submitLabel="Создать"
        fields={[
          { name: 'name', label: 'Название', value: '' },
          {
            name: 'description',
            label: 'Описание (необязательно)',
            value: '',
            multiline: true,
            required: false,
          },
        ]}
        onClose={() => setCreateCatOpen(false)}
        onSubmit={onCreateCategory}
      />

      <AdminTextDialog
        open={!!editCat}
        title="Изменить категорию"
        fields={
          editCat
            ? [
                { name: 'name', label: 'Название', value: editCat.name },
                {
                  name: 'description',
                  label: 'Описание',
                  value: editCat.description ?? '',
                  multiline: true,
                  required: false,
                },
              ]
            : []
        }
        onClose={() => setEditCat(null)}
        onSubmit={onUpdateCategory}
      />

      <ConfirmDialog
        open={!!pendingDeleteCat}
        title="Удалить категорию?"
        text={
          pendingDeleteCat
            ? `Категория «${pendingDeleteCat.name}» будет удалена. У связанных сессий консультации и материалов поле категории обнулится.`
            : ''
        }
        confirmLabel="Удалить"
        onCancel={() => setPendingDeleteCat(null)}
        onConfirm={() => void confirmDeleteCategory()}
      />

      <ConfirmDialog
        open={!!pendingDeleteMat}
        title="Удалить материал?"
        text={
          pendingDeleteMat
            ? `Материал «${pendingDeleteMat.title}» будет удалён без возможности восстановления.`
            : ''
        }
        confirmLabel="Удалить"
        onCancel={() => setPendingDeleteMat(null)}
        onConfirm={() => void confirmDeleteMaterial()}
      />

      {materialModal?.mode === 'view' ? (
        <Modal
          open
          title={materialModal.material.title}
          onClose={() => setMaterialModal(null)}
          className="ai-reference-material-modal"
        >
          <div className="ai-reference-material-view">
            <p className="ai-reference-material-meta">
              {materialModal.material.category?.name
                ? `Категория: ${materialModal.material.category.name} · `
                : ''}
              Изменён {formatShortDateTime(materialModal.material.updatedAt)}
            </p>
            <pre className="ai-reference-material-body">{materialModal.material.body}</pre>
            <div className="ai-reference-modal-actions">
              <Button
                type="button"
                onClick={() => openMaterialEdit(materialModal.material)}
                disabled={busy}
              >
                Редактировать
              </Button>
              <Button type="button" variant="ghost" onClick={() => setMaterialModal(null)}>
                Закрыть
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {materialModal && (materialModal.mode === 'create' || materialModal.mode === 'edit') ? (
        <Modal
          open
          title={materialModal.mode === 'create' ? 'Новый материал' : 'Редактирование материала'}
          onClose={() => setMaterialModal(null)}
        >
          <form
            className="stack compact"
            onSubmit={(e) => {
              e.preventDefault();
              void saveMaterial();
            }}
          >
            <FormField label="Название" htmlFor="ai-ref-mat-title" required>
              <Input
                id="ai-ref-mat-title"
                value={matTitle}
                onChange={(e) => setMatTitle(e.target.value)}
                placeholder="Краткий заголовок"
                required
                disabled={busy}
              />
            </FormField>
            <FormField label="Категория" htmlFor="ai-ref-mat-cat-edit" hint="Необязательно">
              <Select
                id="ai-ref-mat-cat-edit"
                value={matCategoryId}
                onChange={(e) => setMatCategoryId(e.target.value)}
                disabled={busy}
              >
                <option value="">Без категории</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Содержание" htmlFor="ai-ref-mat-body" required>
              <Textarea
                id="ai-ref-mat-body"
                value={matBody}
                onChange={(e) => setMatBody(e.target.value)}
                placeholder="Полный текст материала"
                rows={10}
                required
                disabled={busy}
              />
            </FormField>
            <div className="ai-reference-modal-actions">
              <Button type="submit" disabled={busy}>
                {busy ? 'Сохранение…' : materialModal.mode === 'create' ? 'Создать' : 'Сохранить'}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setMaterialModal(null)} disabled={busy}>
                Отмена
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}