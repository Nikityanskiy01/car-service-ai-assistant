import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  createSiteItem,
  deleteSiteItem,
  listSiteItems,
  reorderSiteItems,
  updateSiteItem,
  type SiteCmsItem,
} from '../../../api/adminSite';
import {
  SiteCmsItemEditorModal,
  emptySiteCmsForm,
  type SiteCmsFormState,
} from '../../../components/admin/site/SiteCmsItemEditorModal';
import { FormField } from '../../../components/forms/FormField';
import { PageHeader } from '../../../components/layout/dashboard/PageHeader';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../components/console/ui/dropdown-menu';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { DataTable } from '../../../components/ui/DataTable';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { Loader } from '../../../components/ui/Loader';
import { Modal } from '../../../components/ui/Modal';
import { Select } from '../../../components/ui/Select';
import { SiteImage } from '../../../components/ui/SiteImage';
import { Tabs } from '../../../components/ui/Tabs';
import { inferWorkCategory, parseWorkTitle, workCategoryLabel } from '../../../features/public-works/workCase';
import { usePageMeta } from '../../../hooks/usePageMeta';
import { CMS_IMAGE_URL_ERROR, isAllowedCmsImageUrl } from '../../../lib/cmsImageUrl';
import { toast } from '../../../lib/toast';

const PREVIEW_PATH: Record<SiteCmsItem['kind'], string> = {
  service: '/services',
  work: '/works',
  gallery: '/gallery',
};

const ADD_LABEL: Record<SiteCmsItem['kind'], string> = {
  service: 'Добавить услугу',
  work: 'Добавить работу',
  gallery: 'Добавить изображение',
};

type EditorState = { mode: 'create' } | { mode: 'edit'; item: SiteCmsItem };

function sortItems(items: SiteCmsItem[]) {
  return [...items].sort((a, b) => a.orderIndex - b.orderIndex || a.title.localeCompare(b.title, 'ru'));
}

function itemToPayload(kind: SiteCmsItem['kind'], form: SiteCmsFormState) {
  return {
    kind,
    title: form.title.trim(),
    description: form.description.trim(),
    price: form.price.trim(),
    category: form.category.trim(),
    imageUrl: form.imageUrl.trim(),
    problem: form.problem.trim(),
    result: form.result.trim(),
    term: form.term.trim(),
    published: form.published,
  };
}

export function AdminSiteItemsPage() {
  usePageMeta({
    title: 'Услуги и галерея',
    description: 'Управление карточками услуг, выполненных работ и фотографиями на публичном сайте.',
  });

  const [kind, setKind] = useState<SiteCmsItem['kind']>('service');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<SiteCmsItem[]>([]);
  const [counts, setCounts] = useState<Record<SiteCmsItem['kind'], number>>({
    service: 0,
    work: 0,
    gallery: 0,
  });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [publishedFilter, setPublishedFilter] = useState<'all' | 'published' | 'unpublished'>('all');

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editorBusy, setEditorBusy] = useState(false);
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SiteCmsItem | null>(null);
  const [galleryPreview, setGalleryPreview] = useState<SiteCmsItem | null>(null);

  const refreshCounts = useCallback(async () => {
    try {
      const all = await listSiteItems();
      setCounts({
        service: all.filter((x) => x.kind === 'service').length,
        work: all.filter((x) => x.kind === 'work').length,
        gallery: all.filter((x) => x.kind === 'gallery').length,
      });
    } catch {
      /* auxiliary */
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listSiteItems(kind);
      setItems(rows);
      setCounts((prev) => ({ ...prev, [kind]: rows.length }));
      await refreshCounts();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }, [kind, refreshCounts]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setEditor(null);
    setSearch('');
    setCategoryFilter('');
    setPublishedFilter('all');
    setItems([]);
  }, [kind]);

  const sorted = useMemo(() => sortItems(items), [items]);

  const serviceCategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.category?.trim()) set.add(item.category.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
  }, [items]);

  const filtersActive = Boolean(search.trim() || categoryFilter || publishedFilter !== 'all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter((item) => {
      if (publishedFilter === 'published' && !item.published) return false;
      if (publishedFilter === 'unpublished' && item.published) return false;
      if (kind === 'service' && categoryFilter && (item.category || '') !== categoryFilter) return false;
      if (!q) return true;
      const hay = [item.title, item.description, item.problem, item.result, item.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [sorted, search, categoryFilter, publishedFilter, kind]);

  async function saveEditor(form: SiteCmsFormState) {
    setEditorBusy(true);
    setError(null);
    try {
      if (!isAllowedCmsImageUrl(form.imageUrl)) {
        toast.error(CMS_IMAGE_URL_ERROR);
        setEditorBusy(false);
        return;
      }
      const payload = itemToPayload(kind, form);
      if (editor?.mode === 'edit') {
        await updateSiteItem(editor.item.id, payload);
        toast.success('Запись сохранена');
      } else {
        await createSiteItem(payload);
        toast.success('Запись создана');
      }
      setEditor(null);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось сохранить');
    } finally {
      setEditorBusy(false);
    }
  }

  async function togglePublished(item: SiteCmsItem) {
    setRowBusyId(item.id);
    try {
      await updateSiteItem(item.id, {
        ...itemToPayload(kind, {
          ...emptySiteCmsForm(),
          title: item.title,
          description: item.description || '',
          price: item.price || '',
          category: item.category || '',
          imageUrl: item.imageUrl || '',
          problem: item.problem || '',
          result: item.result || '',
          term: item.term || '',
          published: !item.published,
        }),
      });
      toast.success(item.published ? 'Снято с публикации' : 'Опубликовано');
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось изменить статус');
    } finally {
      setRowBusyId(null);
    }
  }

  async function moveItem(id: string, dir: -1 | 1) {
    if (filtersActive) {
      toast.error('Отключите поиск и фильтры, чтобы менять порядок');
      return;
    }
    const idx = sorted.findIndex((x) => x.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= sorted.length) return;
    const ids = sorted.map((x) => x.id);
    const a = ids[idx];
    const b = ids[target];
    if (!a || !b) return;
    ids[idx] = b;
    ids[target] = a;
    setRowBusyId(id);
    try {
      await reorderSiteItems(kind, ids);
      await load();
      toast.success('Порядок обновлён');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось сохранить порядок');
    } finally {
      setRowBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setRowBusyId(deleteTarget.id);
    try {
      await deleteSiteItem(deleteTarget.id);
      if (editor?.mode === 'edit' && editor.item.id === deleteTarget.id) setEditor(null);
      setDeleteTarget(null);
      toast.success('Запись удалена');
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось удалить');
    } finally {
      setRowBusyId(null);
    }
  }

  function tabLabel(id: SiteCmsItem['kind'], label: string) {
    const n = counts[id];
    return n > 0 ? `${label} (${n})` : label;
  }

  if (loading && !items.length && !error) {
    return <Loader label="Загружаем контент сайта…" />;
  }

  return (
    <div className="stack dashboard-page site-cms-studio">
      <PageHeader
        title="Услуги и галерея"
        description="Каталог услуг, витрина выполненных работ и фотогалерея публичного сайта. Неопубликованные записи видны только здесь."
        actions={
          <Link to={PREVIEW_PATH[kind]} className="btn btn-secondary" target="_blank" rel="noreferrer">
            <ExternalLink size={16} aria-hidden />
            Предпросмотр
          </Link>
        }
      />

      {error ? (
        <div className="site-cms-banner-error" role="alert">
          <span>{error}</span>
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Повторить
          </Button>
        </div>
      ) : null}

      <Tabs
        className="site-cms-tabs"
        value={kind}
        onChange={(v) => setKind(v as SiteCmsItem['kind'])}
        items={[
          { id: 'service', label: tabLabel('service', 'Услуги') },
          { id: 'work', label: tabLabel('work', 'Работы') },
          { id: 'gallery', label: tabLabel('gallery', 'Галерея') },
        ]}
      />

      <section className="site-cms-panel" aria-labelledby={`tab-${kind}`}>
        <div className="site-cms-toolbar">
          <div className="site-cms-toolbar-filters">
            <FormField label="Поиск" htmlFor="site-cms-search">
              <Input
                className="site-cms-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Название или описание"
                autoComplete="off"
              />
            </FormField>
            {kind === 'service' ? (
              <FormField label="Категория" htmlFor="site-cms-cat-filter">
                <Select
                  id="site-cms-cat-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="">Все категории</option>
                  {serviceCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </FormField>
            ) : null}
            <FormField label="Статус" htmlFor="site-cms-pub-filter">
              <Select
                id="site-cms-pub-filter"
                value={publishedFilter}
                onChange={(e) => setPublishedFilter(e.target.value as typeof publishedFilter)}
              >
                <option value="all">Все</option>
                <option value="published">Опубликовано</option>
                <option value="unpublished">Не опубликовано</option>
              </Select>
            </FormField>
            <p className="site-cms-count">
              {filtered.length} из {sorted.length}
            </p>
          </div>
          <Button type="button" onClick={() => setEditor({ mode: 'create' })}>
            <Plus size={16} aria-hidden />
            {ADD_LABEL[kind]}
          </Button>
        </div>

        {loading ? (
          <div className="site-cms-panel-empty">
            <Loader label="Обновляем список…" />
          </div>
        ) : !sorted.length ? (
          <div className="site-cms-panel-empty">
            <EmptyState
              title="Записей пока нет"
              description="Создайте первую запись для этой вкладки."
              action={
                <Button type="button" onClick={() => setEditor({ mode: 'create' })}>
                  {ADD_LABEL[kind]}
                </Button>
              }
            />
          </div>
        ) : !filtered.length ? (
          <div className="site-cms-panel-empty">
            <EmptyState title="Ничего не найдено" description="Измените поиск или фильтры." />
          </div>
        ) : kind === 'service' ? (
          <ServicesTable
            rows={filtered}
            busyId={rowBusyId}
            filtersActive={filtersActive}
            onEdit={(item) => setEditor({ mode: 'edit', item })}
            onDelete={setDeleteTarget}
            onTogglePublished={togglePublished}
            onMove={moveItem}
          />
        ) : kind === 'work' ? (
          <WorksGrid
            rows={filtered}
            busyId={rowBusyId}
            filtersActive={filtersActive}
            onEdit={(item) => setEditor({ mode: 'edit', item })}
            onDelete={setDeleteTarget}
            onTogglePublished={togglePublished}
            onMove={moveItem}
          />
        ) : (
          <GalleryGrid
            rows={filtered}
            busyId={rowBusyId}
            filtersActive={filtersActive}
            onEdit={(item) => setEditor({ mode: 'edit', item })}
            onOpen={setGalleryPreview}
            onDelete={setDeleteTarget}
            onTogglePublished={togglePublished}
            onMove={moveItem}
          />
        )}
      </section>

      <SiteCmsItemEditorModal
        key={editor?.mode === 'edit' ? `edit-${editor.item.id}` : `create-${kind}`}
        open={editor !== null}
        kind={kind}
        mode={editor?.mode ?? 'create'}
        item={editor?.mode === 'edit' ? editor.item : null}
        categoryOptions={serviceCategories}
        busy={editorBusy}
        onClose={() => setEditor(null)}
        onSubmit={saveEditor}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget ? `Удалить «${deleteTarget.title}»?` : 'Удалить запись?'}
        text="Запись исчезнет с публичного сайта. Действие необратимо."
        confirmLabel="Удалить"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />

      <Modal
        open={Boolean(galleryPreview)}
        title={galleryPreview?.title || 'Просмотр'}
        onClose={() => setGalleryPreview(null)}
        className="site-cms-gallery-lightbox"
      >
        {galleryPreview ? (
          <GalleryLightboxBody
            item={galleryPreview}
            onEdit={() => {
              const target = galleryPreview;
              setGalleryPreview(null);
              setEditor({ mode: 'edit', item: target });
            }}
          />
        ) : null}
      </Modal>
    </div>
  );
}

function PublishBadge({ published }: { published: boolean }) {
  return (
    <span className={`site-cms-pub ${published ? 'is-on' : 'is-off'}`}>
      {published ? 'Опубликовано' : 'Не опубликовано'}
    </span>
  );
}

function RowActions({
  item,
  busy,
  filtersActive,
  previewPath,
  onEdit,
  onDelete,
  onTogglePublished,
  onMove,
}: {
  item: SiteCmsItem;
  busy: boolean;
  filtersActive: boolean;
  previewPath: string;
  onEdit: () => void;
  onDelete: () => void;
  onTogglePublished: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  return (
    <div className="site-cms-actions">
      <button
        type="button"
        className="site-cms-icon-btn"
        aria-label={`Изменить «${item.title}»`}
        disabled={busy}
        onClick={(e) => {
          e.stopPropagation();
          onEdit();
        }}
      >
        <Pencil size={16} aria-hidden />
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="site-cms-icon-btn"
            aria-label={`Действия для «${item.title}»`}
            disabled={busy}
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal size={18} aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {item.published ? (
            <DropdownMenuItem asChild>
              <a href={previewPath} target="_blank" rel="noreferrer">
                <Eye size={14} aria-hidden />
                Предпросмотр на сайте
              </a>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem disabled>Предпросмотр (только для опубликованных)</DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={onTogglePublished}>
            {item.published ? 'Снять с публикации' : 'Опубликовать'}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={filtersActive} onSelect={() => onMove(-1)}>
            <ArrowUp size={14} aria-hidden />
            Переместить выше
          </DropdownMenuItem>
          <DropdownMenuItem disabled={filtersActive} onSelect={() => onMove(1)}>
            <ArrowDown size={14} aria-hidden />
            Переместить ниже
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={onDelete}>
            Удалить…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function ServicesTable({
  rows,
  busyId,
  filtersActive,
  onEdit,
  onDelete,
  onTogglePublished,
  onMove,
}: {
  rows: SiteCmsItem[];
  busyId: string | null;
  filtersActive: boolean;
  onEdit: (item: SiteCmsItem) => void;
  onDelete: (item: SiteCmsItem) => void;
  onTogglePublished: (item: SiteCmsItem) => void;
  onMove: (id: string, dir: -1 | 1) => void;
}) {
  return (
    <div className="site-cms-table-wrap">
      <DataTable
        columns={[
          { key: 'order', label: '#' },
          { key: 'thumb', label: '' },
          { key: 'title', label: 'Название' },
          { key: 'category', label: 'Категория' },
          { key: 'price', label: 'Стоимость' },
          { key: 'status', label: 'Статус' },
          { key: 'actions', label: '' },
        ]}
        rows={rows.map((item) => ({
          order: <span className="site-cms-cell-muted">{item.orderIndex}</span>,
          thumb: (
            <span className="site-cms-thumb">
              <SiteImage src={item.imageUrl || ''} alt="" width={48} height={48} />
            </span>
          ),
          title: (
            <button type="button" className="site-cms-row-title" onClick={() => onEdit(item)}>
              {item.title}
            </button>
          ),
          category: <span className="site-cms-cell-muted">{item.category?.trim() || '—'}</span>,
          price: <span className="site-cms-cell-muted">{item.price?.trim() || '—'}</span>,
          status: <PublishBadge published={item.published} />,
          actions: (
            <RowActions
              item={item}
              busy={busyId === item.id}
              filtersActive={filtersActive}
              previewPath={PREVIEW_PATH.service}
              onEdit={() => onEdit(item)}
              onDelete={() => onDelete(item)}
              onTogglePublished={() => void onTogglePublished(item)}
              onMove={(dir) => void onMove(item.id, dir)}
            />
          ),
        }))}
      />
    </div>
  );
}

function WorksGrid({
  rows,
  busyId,
  filtersActive,
  onEdit,
  onDelete,
  onTogglePublished,
  onMove,
}: {
  rows: SiteCmsItem[];
  busyId: string | null;
  filtersActive: boolean;
  onEdit: (item: SiteCmsItem) => void;
  onDelete: (item: SiteCmsItem) => void;
  onTogglePublished: (item: SiteCmsItem) => void;
  onMove: (id: string, dir: -1 | 1) => void;
}) {
  return (
    <ul className="site-cms-works-grid">
      {rows.map((item) => {
        const { vehicle } = parseWorkTitle(item.title);
        const cat = workCategoryLabel(inferWorkCategory(item));
        return (
          <li key={item.id} className="site-cms-work-card">
            <button type="button" className="site-cms-work-media" onClick={() => onEdit(item)}>
              <SiteImage src={item.imageUrl || ''} alt="" />
            </button>
            <div className="site-cms-work-body">
              <div className="site-cms-work-head">
                <button type="button" className="site-cms-row-title" onClick={() => onEdit(item)}>
                  {item.title}
                </button>
                <PublishBadge published={item.published} />
              </div>
              <p className="site-cms-work-meta">
                <span>{vehicle}</span>
                <span>{cat}</span>
                {item.term ? <span>{item.term}</span> : null}
              </p>
              {item.description?.trim() ? (
                <p className="site-cms-work-desc">{item.description.trim()}</p>
              ) : item.problem?.trim() ? (
                <p className="site-cms-work-desc">{item.problem.trim()}</p>
              ) : null}
              {item.price?.trim() ? <p className="site-cms-work-price">{item.price.trim()}</p> : null}
              <div className="site-cms-work-foot">
                <span className="site-cms-cell-muted">#{item.orderIndex}</span>
                <RowActions
                  item={item}
                  busy={busyId === item.id}
                  filtersActive={filtersActive}
                  previewPath={PREVIEW_PATH.work}
                  onEdit={() => onEdit(item)}
                  onDelete={() => onDelete(item)}
                  onTogglePublished={() => void onTogglePublished(item)}
                  onMove={(dir) => void onMove(item.id, dir)}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function GalleryGrid({
  rows,
  busyId,
  filtersActive,
  onEdit,
  onOpen,
  onDelete,
  onTogglePublished,
  onMove,
}: {
  rows: SiteCmsItem[];
  busyId: string | null;
  filtersActive: boolean;
  onEdit: (item: SiteCmsItem) => void;
  onOpen: (item: SiteCmsItem) => void;
  onDelete: (item: SiteCmsItem) => void;
  onTogglePublished: (item: SiteCmsItem) => void;
  onMove: (id: string, dir: -1 | 1) => void;
}) {
  return (
    <ul className="site-cms-gallery-grid">
      {rows.map((item) => (
        <li key={item.id} className="site-cms-gallery-card">
          <button type="button" className="site-cms-gallery-thumb" onClick={() => onOpen(item)}>
            <SiteImage src={item.imageUrl || ''} alt={item.title} />
          </button>
          <div className="site-cms-gallery-caption">
            <span className="site-cms-gallery-title">{item.title}</span>
            <div className="site-cms-gallery-meta">
              <span className="site-cms-cell-muted">#{item.orderIndex}</span>
              <PublishBadge published={item.published} />
            </div>
            <RowActions
              item={item}
              busy={busyId === item.id}
              filtersActive={filtersActive}
              previewPath={PREVIEW_PATH.gallery}
              onEdit={() => onEdit(item)}
              onDelete={() => onDelete(item)}
              onTogglePublished={() => void onTogglePublished(item)}
              onMove={(dir) => void onMove(item.id, dir)}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function GalleryLightboxBody({ item, onEdit }: { item: SiteCmsItem; onEdit: () => void }) {
  return (
    <div className="site-cms-lightbox-body">
      <div className="site-cms-lightbox-media">
        <SiteImage src={item.imageUrl || ''} alt={item.title} />
      </div>
      {item.description?.trim() ? <p>{item.description.trim()}</p> : null}
      <div className="row gap-sm">
        <Button type="button" onClick={onEdit}>
          Редактировать
        </Button>
        <Link to={PREVIEW_PATH.gallery} className="btn btn-secondary" target="_blank" rel="noreferrer">
          Галерея на сайте
        </Link>
      </div>
    </div>
  );
}