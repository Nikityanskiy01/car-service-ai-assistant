import { useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { SiteCmsItem } from '../../../api/adminSite';
import { FormField } from '../../forms/FormField';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Input } from '../../ui/Input';
import { Modal } from '../../ui/Modal';
import { Select } from '../../ui/Select';
import { SiteImage } from '../../ui/SiteImage';
import { Textarea } from '../../ui/Textarea';
import { CMS_IMAGE_URL_HINT } from '../../../lib/cmsImageUrl';

export type SiteCmsFormState = {
  title: string;
  description: string;
  price: string;
  category: string;
  imageUrl: string;
  problem: string;
  result: string;
  term: string;
  published: boolean;
};

export function emptySiteCmsForm(): SiteCmsFormState {
  return {
    title: '',
    description: '',
    price: '',
    category: '',
    imageUrl: '',
    problem: '',
    result: '',
    term: '',
    published: false,
  };
}

export function siteCmsFormFromItem(item: SiteCmsItem): SiteCmsFormState {
  return {
    title: item.title || '',
    description: item.description || '',
    price: item.price || '',
    category: item.category || '',
    imageUrl: item.imageUrl || '',
    problem: item.problem || '',
    result: item.result || '',
    term: item.term || '',
    published: item.published,
  };
}

function formsEqual(a: SiteCmsFormState, b: SiteCmsFormState) {
  return (Object.keys(a) as Array<keyof SiteCmsFormState>).every((k) => a[k] === b[k]);
}

const PREVIEW_PATH: Record<SiteCmsItem['kind'], string> = {
  service: '/services',
  work: '/works',
  gallery: '/gallery',
};

type Props = {
  open: boolean;
  kind: SiteCmsItem['kind'];
  mode: 'create' | 'edit';
  item: SiteCmsItem | null;
  categoryOptions: string[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (form: SiteCmsFormState) => Promise<void>;
};

export function SiteCmsItemEditorModal({
  open,
  kind,
  mode,
  item,
  categoryOptions,
  busy,
  onClose,
  onSubmit,
}: Props) {
  const [form, setForm] = useState<SiteCmsFormState>(emptySiteCmsForm);
  const [baseline, setBaseline] = useState<SiteCmsFormState>(emptySiteCmsForm);
  const [discardConfirm, setDiscardConfirm] = useState(false);

  useEffect(() => {
    if (!open) {
      setForm(emptySiteCmsForm());
      setBaseline(emptySiteCmsForm());
      return;
    }
    const next = mode === 'edit' && item ? siteCmsFormFromItem(item) : emptySiteCmsForm();
    setForm(next);
    setBaseline(next);
    setDiscardConfirm(false);
    const t = window.setTimeout(() => {
      document.getElementById('site-cms-title')?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, [open, mode, item]);

  const dirty = useMemo(() => !formsEqual(form, baseline), [form, baseline]);
  const title = mode === 'edit' ? 'Редактирование записи' : createTitle(kind);

  function requestClose() {
    if (busy) return;
    if (dirty) {
      setDiscardConfirm(true);
      return;
    }
    onClose();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.title.trim() || busy) return;
    await onSubmit(form);
  }

  const previewHref = PREVIEW_PATH[kind];
  const canPreviewPublished = mode === 'edit' && item?.published;

  return (
    <>
      <Modal open={open} title={title} onClose={requestClose} className="site-cms-editor-modal">
        <form className="site-cms-editor-form" onSubmit={(e) => void handleSubmit(e)}>
          <section className="site-cms-form-section">
            <h4>Основная информация</h4>
            <FormField label="Название" htmlFor="site-cms-title" required>
              <Input
                id="site-cms-title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                required
                autoComplete="off"
                disabled={busy}
              />
            </FormField>
            <FormField label="Описание" htmlFor="site-cms-description">
              <Textarea
                id="site-cms-description"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={4}
                disabled={busy}
              />
            </FormField>
            {kind === 'service' ? (
              <>
                <FormField label="Категория" htmlFor="site-cms-category" hint="Отображается в каталоге услуг на сайте.">
                  {categoryOptions.length ? (
                    <Select
                      id="site-cms-category"
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      disabled={busy}
                    >
                      <option value="">Без категории</option>
                      {categoryOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Input
                      id="site-cms-category"
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      placeholder="Например: Диагностика"
                      disabled={busy}
                    />
                  )}
                </FormField>
                <FormField label="Стоимость от" htmlFor="site-cms-price">
                  <Input
                    id="site-cms-price"
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    placeholder="от 2 500 ₽"
                    disabled={busy}
                  />
                </FormField>
              </>
            ) : null}
            {kind === 'work' ? (
              <>
                <FormField
                  label="Проблема"
                  htmlFor="site-cms-problem"
                  hint="Кратко — жалоба клиента. В заголовке укажите авто и симптом (например: Toyota Camry — стук в подвеске)."
                >
                  <Textarea
                    id="site-cms-problem"
                    value={form.problem}
                    onChange={(e) => setForm((f) => ({ ...f, problem: e.target.value }))}
                    rows={2}
                    disabled={busy}
                  />
                </FormField>
                <FormField label="Результат" htmlFor="site-cms-result">
                  <Textarea
                    id="site-cms-result"
                    value={form.result}
                    onChange={(e) => setForm((f) => ({ ...f, result: e.target.value }))}
                    rows={2}
                    disabled={busy}
                  />
                </FormField>
                <div className="site-cms-form-grid-2">
                  <FormField label="Срок выполнения" htmlFor="site-cms-term">
                    <Input
                      id="site-cms-term"
                      value={form.term}
                      onChange={(e) => setForm((f) => ({ ...f, term: e.target.value }))}
                      placeholder="1 рабочий день"
                      disabled={busy}
                    />
                  </FormField>
                  <FormField label="Стоимость" htmlFor="site-cms-work-price">
                    <Input
                      id="site-cms-work-price"
                      value={form.price}
                      onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                      placeholder="По согласованию"
                      disabled={busy}
                    />
                  </FormField>
                </div>
              </>
            ) : null}
          </section>

          <section className="site-cms-form-section">
            <h4>Изображение</h4>
            <SiteCmsImagePreview url={form.imageUrl} />
            <FormField
              label="URL изображения"
              htmlFor="site-cms-image"
              hint={CMS_IMAGE_URL_HINT}
            >
              <Input
                id="site-cms-image"
                value={form.imageUrl}
                onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                placeholder="/placeholders/… или https://…"
                inputMode="url"
                disabled={busy}
              />
            </FormField>
          </section>

          <section className="site-cms-form-section">
            <h4>Публикация</h4>
            <label className="site-cms-publish-toggle">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))}
                disabled={busy}
              />
              <span>
                <strong>{form.published ? 'Опубликовано' : 'Не опубликовано'}</strong>
                <small>
                  {form.published
                    ? 'Запись видна посетителям на публичном сайте.'
                    : 'Запись скрыта с сайта, доступна только в админке.'}
                </small>
              </span>
            </label>
            {canPreviewPublished ? (
              <p className="site-cms-preview-hint">
                <Link to={previewHref} target="_blank" rel="noreferrer" className="site-cms-link">
                  <ExternalLink size={14} aria-hidden />
                  Открыть публичный раздел
                </Link>
                <span className="muted"> (отдельный предпросмотр записи не поддерживается)</span>
              </p>
            ) : null}
          </section>

          <footer className="site-cms-editor-footer">
            <Button type="button" variant="ghost" onClick={requestClose} disabled={busy}>
              Отмена
            </Button>
            <Button type="submit" disabled={busy || !form.title.trim()}>
              {busy ? 'Сохранение…' : mode === 'edit' ? 'Сохранить изменения' : createSubmitLabel(kind)}
            </Button>
          </footer>
        </form>
      </Modal>

      <ConfirmDialog
        open={discardConfirm}
        title="Закрыть без сохранения?"
        text="Несохранённые изменения будут потеряны."
        confirmLabel="Закрыть"
        onCancel={() => setDiscardConfirm(false)}
        onConfirm={() => {
          setDiscardConfirm(false);
          onClose();
        }}
      />
    </>
  );
}

function createTitle(kind: SiteCmsItem['kind']) {
  if (kind === 'service') return 'Новая услуга';
  if (kind === 'work') return 'Новая работа';
  return 'Новое изображение';
}

function createSubmitLabel(kind: SiteCmsItem['kind']) {
  if (kind === 'service') return 'Создать услугу';
  if (kind === 'work') return 'Создать работу';
  return 'Добавить изображение';
}

function SiteCmsImagePreview({ url, className }: { url: string; className?: string }) {
  const trimmed = url.trim();
  if (!trimmed) {
    return (
      <div className={`site-cms-image-preview site-cms-image-preview--empty ${className ?? ''}`.trim()} aria-hidden>
        <span>Нет изображения</span>
      </div>
    );
  }
  return (
    <div className={`site-cms-image-preview ${className ?? ''}`.trim()}>
      <SiteImage src={trimmed} alt="" />
    </div>
  );
}