import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Plus } from 'lucide-react';
import {
  createSiteContentBlock,
  listSiteContentBlocks,
  patchSiteContentBlock,
  rollbackSiteContentBlock,
  type SiteContentBlock,
  type SiteContentVersion,
} from '../../../api/adminSite';
import {
  SiteContentBlockCreateModal,
  type SiteContentBlockCreateForm,
} from '../../../components/admin/site/SiteContentBlockCreateModal';
import {
  SiteContentBlockEditorPanel,
  blockToEditForm,
  editFormsEqual,
  type SiteContentBlockEditForm,
} from '../../../components/admin/site/SiteContentBlockEditorPanel';
import { FormField } from '../../../components/forms/FormField';
import { PageHeader } from '../../../components/layout/dashboard/PageHeader';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Input } from '../../../components/ui/Input';
import { Loader } from '../../../components/ui/Loader';
import { Select } from '../../../components/ui/Select';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { usePageMeta } from '../../../hooks/usePageMeta';
import { siteContentSectionLabel } from '../../../lib/siteContentBlockRegistry';
import { toast } from '../../../lib/toast';

type PublishFilter = 'all' | 'published' | 'unpublished';

function groupBlocksBySection(blocks: SiteContentBlock[]) {
  const map = new Map<string, SiteContentBlock[]>();
  for (const block of blocks) {
    const section = block.section || 'general';
    const list = map.get(section) ?? [];
    list.push(block);
    map.set(section, list);
  }
  for (const [, list] of map) {
    list.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'ru'));
}

export function AdminSiteBlocksPage() {
  usePageMeta({
    title: 'Текстовые блоки',
    description: 'Версионируемые текстовые фрагменты сайта: редактирование, публикация и история изменений.',
  });

  const narrow = useMediaQuery('(max-width: 768px)');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<SiteContentBlock[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<'list' | 'editor'>('list');

  const [search, setSearch] = useState('');
  const [publishFilter, setPublishFilter] = useState<PublishFilter>('all');

  const [form, setForm] = useState<SiteContentBlockEditForm | null>(null);
  const [baseline, setBaseline] = useState<SiteContentBlockEditForm | null>(null);

  const [saving, setSaving] = useState(false);
  const [rollingBack, setRollingBack] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);

  const [pendingSelectId, setPendingSelectId] = useState<string | null>(null);
  const [discardSwitch, setDiscardSwitch] = useState(false);

  const selected = useMemo(() => blocks.find((b) => b.id === selectedId) ?? null, [blocks, selectedId]);

  const dirty = useMemo(() => {
    if (!form || !baseline) return false;
    return !editFormsEqual(form, baseline);
  }, [form, baseline]);

  const existingKeys = useMemo(() => new Set(blocks.map((b) => b.key)), [blocks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return blocks.filter((b) => {
      if (publishFilter === 'published' && !b.isPublished) return false;
      if (publishFilter === 'unpublished' && b.isPublished) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.key.toLowerCase().includes(q) ||
        b.content.toLowerCase().includes(q) ||
        b.section.toLowerCase().includes(q)
      );
    });
  }, [blocks, search, publishFilter]);

  const groups = useMemo(() => groupBlocksBySection(filtered), [filtered]);

  const load = useCallback(async (preserveId?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listSiteContentBlocks();
      setBlocks(rows);
      setSelectedId((prev) => {
        const want = preserveId ?? prev;
        if (want && rows.some((r) => r.id === want)) return want;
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

  useEffect(() => {
    if (!selected) {
      setForm(null);
      setBaseline(null);
      return;
    }
    const next = blockToEditForm(selected);
    setForm(next);
    setBaseline(next);
  }, [selected?.id, selected?.updatedAt, selected?.content, selected?.title, selected?.section, selected?.isPublished]);

  function applySelection(id: string) {
    setSelectedId(id);
    const row = blocks.find((b) => b.id === id);
    if (row) {
      const next = blockToEditForm(row);
      setForm(next);
      setBaseline(next);
    }
    if (narrow) setMobilePane('editor');
  }

  function requestSelect(id: string) {
    if (id === selectedId) return;
    if (dirty) {
      setPendingSelectId(id);
      setDiscardSwitch(true);
      return;
    }
    applySelection(id);
  }

  async function onCreate(formCreate: SiteContentBlockCreateForm) {
    setCreateBusy(true);
    try {
      const row = await createSiteContentBlock({
        key: formCreate.key,
        title: formCreate.title,
        section: formCreate.section,
        content: formCreate.content,
        isPublished: formCreate.isPublished,
      });
      setCreateOpen(false);
      await load(row.id);
      setSelectedId(row.id);
      if (narrow) setMobilePane('editor');
      toast.success('Блок создан');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось создать блок');
      throw e;
    } finally {
      setCreateBusy(false);
    }
  }

  async function onSave() {
    if (!selected || !form) return;
    if (!form.title.trim() || !form.content.trim()) {
      toast.error('Заполните название и содержимое');
      return;
    }
    setSaving(true);
    try {
      const contentChanged = form.content.trim() !== baseline?.content;
      await patchSiteContentBlock(selected.id, {
        title: form.title.trim(),
        section: form.section.trim() || 'general',
        content: form.content.trim(),
        isPublished: form.isPublished,
        ...(contentChanged ? { note: 'Редактирование в панели' } : {}),
      });
      await load(selected.id);
      toast.success('Изменения сохранены');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  }

  async function onRollback(version: SiteContentVersion) {
    if (!selected) return;
    setRollingBack(true);
    try {
      await rollbackSiteContentBlock(selected.id, version.id);
      await load(selected.id);
      toast.success('Версия восстановлена');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Не удалось восстановить версию');
    } finally {
      setRollingBack(false);
    }
  }

  function onResetForm() {
    if (baseline) setForm({ ...baseline });
  }

  const showList = !narrow || mobilePane === 'list';
  const showEditor = !narrow || mobilePane === 'editor';

  if (loading && !blocks.length) {
    return <Loader label="Загружаем текстовые блоки…" />;
  }

  return (
    <div className="stack dashboard-page site-blocks-studio">
      <PageHeader
        title="Текстовые блоки"
        description="Редактируйте короткие тексты для сайта с историей версий. Ключи известных блоков привязаны к страницам в коде; произвольный ключ сам по себе не появится на публичном сайте."
        actions={
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus size={16} aria-hidden />
            Создать блок
          </Button>
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      <div className="site-blocks-workspace">
        {showList ? (
          <aside className="site-blocks-catalog" aria-label="Каталог блоков">
            <header className="site-blocks-catalog-head">
              <div>
                <h2 className="site-blocks-catalog-title">Все блоки</h2>
                <p className="site-blocks-catalog-count">{blocks.length} записей</p>
              </div>
            </header>

            <div className="site-blocks-catalog-filters">
              <FormField label="Поиск" htmlFor="site-blocks-search">
                <Input
                  id="site-blocks-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Название, ключ или текст"
                />
              </FormField>
              <FormField label="Публикация" htmlFor="site-blocks-publish-filter">
                <Select
                  id="site-blocks-publish-filter"
                  value={publishFilter}
                  onChange={(e) => setPublishFilter(e.target.value as PublishFilter)}
                >
                  <option value="all">Все</option>
                  <option value="published">Опубликованные</option>
                  <option value="unpublished">Не опубликованные</option>
                </Select>
              </FormField>
            </div>

            {!blocks.length ? (
              <EmptyState title="Блоков пока нет" description="Создайте первый текстовый блок." />
            ) : !filtered.length ? (
              <EmptyState title="Ничего не найдено" description="Измените поиск или фильтр." />
            ) : (
              <div className="site-blocks-groups">
                {groups.map(([section, items]) => (
                  <section key={section} className="site-blocks-group">
                    <h3 className="site-blocks-group-title">{siteContentSectionLabel(section)}</h3>
                    <ul className="site-blocks-list">
                      {items.map((block) => {
                        const active = block.id === selectedId;
                        return (
                          <li key={block.id}>
                            <button
                              type="button"
                              className={`site-blocks-list-item${active ? ' is-active' : ''}`}
                              onClick={() => requestSelect(block.id)}
                            >
                              <span className="site-blocks-list-item__title">{block.title}</span>
                              <span className="site-blocks-list-item__meta">
                                <span
                                  className={
                                    block.isPublished
                                      ? 'site-blocks-pill site-blocks-pill--pub'
                                      : 'site-blocks-pill site-blocks-pill--draft'
                                  }
                                >
                                  {block.isPublished ? 'Опубликован' : 'Черновик'}
                                </span>
                                <span className="site-blocks-list-item__key">{block.key}</span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </aside>
        ) : null}

        {showEditor ? (
          <div className="site-blocks-main">
            {narrow ? (
              <Button
                type="button"
                variant="ghost"
                className="site-blocks-back"
                onClick={() => setMobilePane('list')}
              >
                <ChevronLeft size={18} aria-hidden />
                К списку блоков
              </Button>
            ) : null}

            {!selected || !form || !baseline ? (
              <div className="site-blocks-panel site-blocks-panel--empty">
                <EmptyState title="Выберите блок" description="Слева выберите запись для редактирования." />
              </div>
            ) : (
              <div className="site-blocks-panel">
                <SiteContentBlockEditorPanel
                  key={selected.id}
                  block={selected}
                  form={form}
                  baseline={baseline}
                  saving={saving}
                  rollingBack={rollingBack}
                  onChange={setForm}
                  onReset={onResetForm}
                  onSave={() => void onSave()}
                  onRollback={onRollback}
                />
              </div>
            )}
          </div>
        ) : null}
      </div>

      <SiteContentBlockCreateModal
        open={createOpen}
        busy={createBusy}
        existingKeys={existingKeys}
        onClose={() => setCreateOpen(false)}
        onSubmit={onCreate}
      />

      <ConfirmDialog
        open={discardSwitch}
        title="Несохранённые изменения"
        text="Переключиться на другой блок? Текущие правки будут потеряны."
        confirmLabel="Переключить"
        onCancel={() => {
          setDiscardSwitch(false);
          setPendingSelectId(null);
        }}
        onConfirm={() => {
          const next = pendingSelectId;
          setDiscardSwitch(false);
          setPendingSelectId(null);
          if (next) applySelection(next);
        }}
      />
    </div>
  );
}