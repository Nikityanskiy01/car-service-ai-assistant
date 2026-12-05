import { useEffect, useMemo, useState } from 'react';
import {
  SITE_CONTENT_BLOCK_KEY_HINT,
  SITE_CONTENT_BLOCK_KEY_RE,
  SITE_CONTENT_SECTION_OPTIONS,
  SITE_CONTENT_SUGGESTED_KEYS,
} from '../../../lib/siteContentBlockRegistry';
import { FormField } from '../../forms/FormField';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Input } from '../../ui/Input';
import { Modal } from '../../ui/Modal';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';

export type SiteContentBlockCreateForm = {
  title: string;
  key: string;
  section: string;
  content: string;
  isPublished: boolean;
};

export function emptySiteContentBlockCreateForm(): SiteContentBlockCreateForm {
  return {
    title: '',
    key: '',
    section: 'general',
    content: '',
    isPublished: false,
  };
}

type Props = {
  open: boolean;
  busy: boolean;
  existingKeys: Set<string>;
  onClose: () => void;
  onSubmit: (form: SiteContentBlockCreateForm) => Promise<void>;
};

export function SiteContentBlockCreateModal({ open, busy, existingKeys, onClose, onSubmit }: Props) {
  const [form, setForm] = useState<SiteContentBlockCreateForm>(emptySiteContentBlockCreateForm);
  const [baseline, setBaseline] = useState<SiteContentBlockCreateForm>(emptySiteContentBlockCreateForm);
  const [discardConfirm, setDiscardConfirm] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const availableSuggested = useMemo(
    () => SITE_CONTENT_SUGGESTED_KEYS.filter((k) => !existingKeys.has(k)),
    [existingKeys],
  );

  useEffect(() => {
    if (!open) {
      setForm(emptySiteContentBlockCreateForm());
      setBaseline(emptySiteContentBlockCreateForm());
      setFieldError(null);
      return;
    }
    const empty = emptySiteContentBlockCreateForm();
    setForm(empty);
    setBaseline(empty);
    setFieldError(null);
  }, [open]);

  const dirty = useMemo(
    () =>
      form.title !== baseline.title ||
      form.key !== baseline.key ||
      form.section !== baseline.section ||
      form.content !== baseline.content ||
      form.isPublished !== baseline.isPublished,
    [form, baseline],
  );

  function requestClose() {
    if (dirty && !busy) {
      setDiscardConfirm(true);
      return;
    }
    onClose();
  }

  function validate(): string | null {
    if (!form.title.trim()) return 'Укажите название блока';
    const key = form.key.trim().toLowerCase();
    if (!key) return 'Укажите технический идентификатор';
    if (!SITE_CONTENT_BLOCK_KEY_RE.test(key)) return `Некорректный ключ. ${SITE_CONTENT_BLOCK_KEY_HINT}`;
    if (existingKeys.has(key)) return 'Блок с таким ключом уже существует';
    if (!form.content.trim()) return 'Укажите содержимое блока';
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const err = validate();
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    await onSubmit({
      ...form,
      key: form.key.trim().toLowerCase(),
      title: form.title.trim(),
      content: form.content.trim(),
      section: form.section.trim() || 'general',
    });
  }

  return (
    <>
      <Modal open={open} title="Создать текстовый блок" onClose={requestClose} className="site-blocks-create-modal">
        <form className="site-blocks-create-form" onSubmit={(e) => void handleSubmit(e)}>
          <p className="site-blocks-callout" role="note">
            Произвольный ключ сохраняется в базе, но <strong>не появится на публичном сайте</strong>, пока
            frontend не начнёт запрашивать его по API. Публичного endpoint для текстовых блоков сейчас нет.
          </p>

          {fieldError ? <p className="site-blocks-form-error">{fieldError}</p> : null}

          <FormField label="Название блока" htmlFor="site-block-create-title" required>
            <Input
              id="site-block-create-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Например: Режим работы"
              autoFocus
            />
          </FormField>

          <FormField
            label="Технический идентификатор (key)"
            htmlFor="site-block-create-key"
            hint="Уникальный ключ, по которому сайт мог бы получать содержимое. После создания изменить нельзя."
            required
          >
            {availableSuggested.length > 0 ? (
              <Select
                value={form.key || ''}
                onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
              >
                <option value="">Свой ключ…</option>
                {availableSuggested.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </Select>
            ) : null}
            <Input
              id="site-block-create-key"
              value={form.key}
              onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
              placeholder="home.hero"
              spellCheck={false}
              autoCapitalize="off"
            />
            <span className="form-hint">{SITE_CONTENT_BLOCK_KEY_HINT}</span>
          </FormField>

          <FormField label="Раздел сайта" htmlFor="site-block-create-section">
            <Select
              id="site-block-create-section"
              value={form.section}
              onChange={(e) => setForm((f) => ({ ...f, section: e.target.value }))}
            >
              {SITE_CONTENT_SECTION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
              <option value="legal">Юридические (произвольный)</option>
            </Select>
          </FormField>

          <FormField label="Содержимое" htmlFor="site-block-create-content" required>
            <Textarea
              id="site-block-create-content"
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              rows={6}
              placeholder="Текст блока (plain text)"
            />
          </FormField>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm((f) => ({ ...f, isPublished: e.target.checked }))}
            />
            Опубликовать сразу после создания
          </label>

          <div className="modal-actions">
            <Button type="button" variant="secondary" onClick={requestClose} disabled={busy}>
              Отмена
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Создаём…' : 'Создать блок'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={discardConfirm}
        title="Закрыть без сохранения?"
        text="Введённые данные будут потеряны."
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