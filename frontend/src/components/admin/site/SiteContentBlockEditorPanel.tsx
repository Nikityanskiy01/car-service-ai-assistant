import { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { SiteContentBlock, SiteContentVersion } from '../../../api/adminSite';
import {
  placementForKey,
  siteContentSectionLabel,
  SITE_CONTENT_SECTION_OPTIONS,
} from '../../../lib/siteContentBlockRegistry';
import { FormField } from '../../forms/FormField';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { Input } from '../../ui/Input';
import { Modal } from '../../ui/Modal';
import { Select } from '../../ui/Select';
import { Tabs } from '../../ui/Tabs';
import { Textarea } from '../../ui/Textarea';

export type SiteContentBlockEditForm = {
  title: string;
  section: string;
  content: string;
  isPublished: boolean;
};

export function blockToEditForm(block: SiteContentBlock): SiteContentBlockEditForm {
  return {
    title: block.title,
    section: block.section,
    content: block.content,
    isPublished: block.isPublished,
  };
}

export function editFormsEqual(a: SiteContentBlockEditForm, b: SiteContentBlockEditForm) {
  return a.title === b.title && a.section === b.section && a.content === b.content && a.isPublished === b.isPublished;
}

type Props = {
  block: SiteContentBlock;
  form: SiteContentBlockEditForm;
  baseline: SiteContentBlockEditForm;
  saving: boolean;
  rollingBack: boolean;
  onChange: (next: SiteContentBlockEditForm) => void;
  onReset: () => void;
  onSave: () => void;
  onRollback: (version: SiteContentVersion) => Promise<void>;
};

function formatRuDateTime(iso: string) {
  return new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SiteContentBlockEditorPanel({
  block,
  form,
  baseline,
  saving,
  rollingBack,
  onChange,
  onReset,
  onSave,
  onRollback,
}: Props) {
  const [tab, setTab] = useState<'editor' | 'history'>('editor');
  const [viewVersion, setViewVersion] = useState<SiteContentVersion | null>(null);
  const [compareVersion, setCompareVersion] = useState<SiteContentVersion | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<SiteContentVersion | null>(null);

  const dirty = !editFormsEqual(form, baseline);
  const placement = placementForKey(block.key);
  const versions = block.versions ?? [];

  const statusLabel = form.isPublished ? 'Опубликован' : 'Не опубликован';
  const statusClass = form.isPublished ? 'site-blocks-pill site-blocks-pill--pub' : 'site-blocks-pill site-blocks-pill--draft';

  const extraSections = useMemo(() => {
    const known = new Set(SITE_CONTENT_SECTION_OPTIONS.map((o) => o.value));
    if (!known.has(block.section) && block.section) return [block.section];
    return [];
  }, [block.section]);

  return (
    <div className="site-blocks-editor">
      <header className="site-blocks-editor-head">
        <div className="site-blocks-editor-head__main">
          <h2 className="site-blocks-editor-title">{block.title}</h2>
          <p className="site-blocks-editor-meta">
            <span>{siteContentSectionLabel(form.section)}</span>
            <span className={statusClass}>{statusLabel}</span>
          </p>
        </div>
        <Tabs
          className="site-blocks-tabs"
          value={tab}
          onChange={(id) => setTab(id as 'editor' | 'history')}
          items={[
            { id: 'editor', label: 'Редактор' },
            { id: 'history', label: 'История версий' },
          ]}
        />
      </header>

      {placement ? (
        <PlacementBanner placement={placement} block={block} />
      ) : (
        <p className="site-blocks-placement site-blocks-placement--muted" role="note">
          Место на публичном сайте для ключа «{block.key}» в коде не зафиксировано. Сохранённые изменения хранятся в
          базе; отображение на сайте потребует доработки frontend и публичного API.
        </p>
      )}

      {tab === 'editor' ? (
        <div className="site-blocks-editor-body" role="tabpanel" id="tabpanel-editor">
          <div className="site-blocks-editor-fields">
            <FormField label="Название" htmlFor="site-block-edit-title" required>
              <Input
                id="site-block-edit-title"
                value={form.title}
                onChange={(e) => onChange({ ...form, title: e.target.value })}
              />
            </FormField>

            <FormField label="Раздел сайта" htmlFor="site-block-edit-section">
              <Select
                id="site-block-edit-section"
                value={form.section}
                onChange={(e) => onChange({ ...form, section: e.target.value })}
              >
                {SITE_CONTENT_SECTION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
                {extraSections.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Содержимое" htmlFor="site-block-edit-content" required>
              <Textarea
                id="site-block-edit-content"
                value={form.content}
                onChange={(e) => onChange({ ...form, content: e.target.value })}
                rows={12}
                className="site-blocks-content-area"
              />
              <span className="form-hint">Только plain text. HTML и разметка на публичной части сейчас не интерпретируются.</span>
            </FormField>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => onChange({ ...form, isPublished: e.target.checked })}
              />
              Опубликован на сайте (флаг в базе; публичная выдача зависит от интеграции)
            </label>

            <details className="site-blocks-tech">
              <summary>Техническая информация</summary>
              <dl className="site-blocks-tech-dl">
                <dt>Ключ</dt>
                <dd>{block.key}</dd>
                <dt>Последнее изменение</dt>
                <dd>{formatRuDateTime(block.updatedAt)}</dd>
                <dt>Создан</dt>
                <dd>{formatRuDateTime(block.createdAt)}</dd>
              </dl>
            </details>
          </div>

          <footer className="site-blocks-editor-foot">
            <p className="site-blocks-save-hint" aria-live="polite">
              {dirty ? 'Есть несохранённые изменения' : 'Все изменения сохранены'}
            </p>
            <div className="site-blocks-editor-actions">
              <Button type="button" variant="secondary" onClick={onReset} disabled={!dirty || saving}>
                Отменить
              </Button>
              <Button type="button" onClick={() => void onSave()} disabled={!dirty || saving}>
                {saving ? 'Сохраняем…' : 'Сохранить'}
              </Button>
            </div>
          </footer>
        </div>
      ) : (
        <div className="site-blocks-history" role="tabpanel" id="tabpanel-history">
          {!versions.length ? (
            <EmptyState title="История пуста" description="Версии появляются при изменении содержимого блока." />
          ) : (
            <ol className="site-blocks-version-list">
              {versions.map((v, index) => {
                const matchesCurrent = v.content === block.content;
                const versionLabel = versions.length - index;
                return (
                  <li key={v.id} className="site-blocks-version-item">
                    <div className="site-blocks-version-main">
                      <div className="site-blocks-version-head">
                        <time dateTime={v.createdAt}>{formatRuDateTime(v.createdAt)}</time>
                        <span className="site-blocks-version-num">v{versionLabel}</span>
                        {matchesCurrent ? <span className="site-blocks-pill site-blocks-pill--current">Текущий текст</span> : null}
                      </div>
                      <p className="site-blocks-version-by">
                        {v.actor?.fullName || 'Система'}
                        {v.note ? ` · ${v.note}` : ''}
                      </p>
                      <p className="site-blocks-version-snippet">
                        {v.content.slice(0, 160)}
                        {v.content.length > 160 ? '…' : ''}
                      </p>
                    </div>
                    <div className="site-blocks-version-actions">
                      <Button type="button" variant="ghost" onClick={() => setViewVersion(v)}>
                        Просмотр
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => setCompareVersion(v)}>
                        Сравнить
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={rollingBack}
                        onClick={() => setRollbackTarget(v)}
                      >
                        Восстановить
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {versions.length >= 50 ? (
            <p className="form-hint site-blocks-history-cap">Показаны последние 50 версий.</p>
          ) : null}
        </div>
      )}

      <Modal
        open={viewVersion != null}
        title="Содержимое версии"
        onClose={() => setViewVersion(null)}
        className="site-blocks-version-modal"
      >
        {viewVersion ? (
          <>
            <p className="muted-text">{formatRuDateTime(viewVersion.createdAt)}</p>
            <pre className="site-blocks-version-pre">{viewVersion.content}</pre>
          </>
        ) : null}
      </Modal>

      <Modal
        open={compareVersion != null}
        title="Сравнение с текущим текстом"
        onClose={() => setCompareVersion(null)}
        className="site-blocks-version-modal site-blocks-compare-modal"
      >
        {compareVersion ? (
          <div className="site-blocks-compare">
            <CompareColumn title="Текущий текст в редакторе" text={block.content} />
            <div className="site-blocks-compare-col">
              <h4>Версия от {formatRuDateTime(compareVersion.createdAt)}</h4>
              <pre className="site-blocks-version-pre">{compareVersion.content}</pre>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={rollbackTarget != null}
        title="Восстановить версию?"
        onClose={() => setRollbackTarget(null)}
        className="modal-confirm site-blocks-restore-modal"
      >
        {rollbackTarget ? (
          <div className="site-blocks-restore-copy">
            <p>
              <strong>Блок:</strong> {block.title}
            </p>
            <p>
              <strong>Версия:</strong> {formatRuDateTime(rollbackTarget.createdAt)}
            </p>
            {rollbackTarget.actor?.fullName ? (
              <p>
                <strong>Автор:</strong> {rollbackTarget.actor.fullName}
              </p>
            ) : null}
            <ul className="site-blocks-restore-list">
              <li>Восстанавливается только содержимое (plain text).</li>
              <li>Название, раздел и статус публикации не меняются.</li>
              <li>В истории появится новая запись; старые версии сохраняются.</li>
            </ul>
            <p className="site-blocks-restore-warn">
              {block.isPublished
                ? 'Блок опубликован: текст в базе изменится. Публичный сайт сейчас не читает эти блоки автоматически.'
                : 'Блок не опубликован: изменение видно только в админке.'}
            </p>
          </div>
        ) : null}
        <div className="modal-actions">
          <Button type="button" variant="secondary" onClick={() => setRollbackTarget(null)}>
            Отмена
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={rollingBack}
            onClick={() => {
              const target = rollbackTarget;
              setRollbackTarget(null);
              if (target) void onRollback(target);
            }}
          >
            Восстановить версию
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function PlacementBanner({
  placement,
  block,
}: {
  placement: NonNullable<ReturnType<typeof placementForKey>>;
  block: SiteContentBlock;
}) {
  if (!placement.wiredToPublicSite) {
    return (
      <div className="site-blocks-placement site-blocks-placement--warn" role="note">
        <p>
          <strong>{placement.intendedPage ?? 'Публичная страница'}</strong> — ключ «{block.key}» в seed задуман для этой
          зоны, но <strong>публичный frontend его не загружает</strong>
          {placement.fallback ? ` (сейчас: ${placement.fallback})` : ''}.
        </p>
        {placement.duplicates ? <p>{placement.duplicates}</p> : null}
        {placement.publicPath ? (
          <Link className="site-blocks-page-link" to={placement.publicPath} target="_blank" rel="noreferrer">
            Открыть страницу <ExternalLink size={14} aria-hidden />
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div className="site-blocks-placement">
      <p>
        Размещение: {placement.intendedPage}
        {placement.component ? ` (${placement.component})` : ''}
      </p>
      {placement.publicPath ? (
        <Link className="site-blocks-page-link" to={placement.publicPath} target="_blank" rel="noreferrer">
          Открыть страницу <ExternalLink size={14} aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

function CompareColumn({ title, text }: { title: string; text: string }) {
  return (
    <div className="site-blocks-compare-col">
      <h4>{title}</h4>
      <pre className="site-blocks-version-pre">{text}</pre>
    </div>
  );
}