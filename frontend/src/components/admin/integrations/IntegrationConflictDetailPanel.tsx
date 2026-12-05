import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy } from 'lucide-react';
import { IntegrationConflictStatusBadge } from './IntegrationConflictStatusBadge';
import { Button } from '../../ui/Button';
import {
  CONFLICT_RESOLUTIONS,
  adminServiceRequestPath,
  conflictCanResolve,
  conflictHeadline,
  formatConflictDisplayValue,
  integrationConflictEntityLabel,
  integrationConflictFieldLabel,
  type ConflictResolutionId,
} from '../../../lib/integrationsConflictsUi';
import { INTEGRATION_PROVIDER_LABELS } from '../../../lib/labels';
import type { IntegrationConflict, IntegrationConflictDetail, IntegrationProvider } from '../../../types/integration';

function formatWhen(iso: string | null | undefined) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function ComparePanel({
  label,
  value,
  fieldName,
}: {
  label: string;
  value: string | null;
  fieldName: string;
}) {
  const formatted = formatConflictDisplayValue(value, fieldName);
  return (
    <div className="integrations-conflicts-compare-panel">
      <h4>{label}</h4>
      <pre className="integrations-conflicts-compare-value" title={formatted.title}>
        {formatted.display}
      </pre>
      {formatted.raw && formatted.display !== formatted.raw ? (
        <code className="integrations-conflicts-compare-raw muted">{formatted.raw}</code>
      ) : null}
    </div>
  );
}

export function IntegrationConflictDetailPanel({
  conflict,
  loading,
  resolveBusy,
  selectedResolution,
  onSelectResolution,
  onResolve,
}: {
  conflict: IntegrationConflict | IntegrationConflictDetail | null;
  loading?: boolean;
  resolveBusy?: boolean;
  selectedResolution: ConflictResolutionId | null;
  onSelectResolution: (id: ConflictResolutionId) => void;
  onResolve: () => void;
}) {
  const [idsOpen, setIdsOpen] = useState(false);

  if (loading) {
    return <div className="integrations-conflicts-detail integrations-conflicts-detail--empty">Загрузка…</div>;
  }

  if (!conflict) {
    return (
      <div className="integrations-conflicts-detail integrations-conflicts-detail--empty">
        <p className="muted">Выберите конфликт в списке слева, чтобы сравнить значения и принять решение.</p>
      </div>
    );
  }

  const provider = (conflict as IntegrationConflictDetail).connectionProvider;
  const externalLabel =
    (provider && INTEGRATION_PROVIDER_LABELS[provider as IntegrationProvider]) ||
    conflict.connectionName ||
    'Внешняя система';

  const requestPath = conflict.entityType === 'service_request' ? adminServiceRequestPath(conflict.entityId) : null;
  const canResolve = conflictCanResolve(conflict.status);

  async function copyId(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="integrations-conflicts-detail">
      <header className="integrations-conflicts-detail-head">
        <div>
          <h2>{conflictHeadline(conflict.fieldName)}</h2>
          <p className="muted">
            {conflict.connectionName} · {integrationConflictEntityLabel(conflict.entityType)} · поле{' '}
            <code>{conflict.fieldName}</code>
          </p>
        </div>
        <IntegrationConflictStatusBadge status={conflict.status} />
      </header>

      <dl className="integrations-conflicts-meta-grid">
        <div>
          <dt>Создан</dt>
          <dd>{formatWhen(conflict.createdAt)}</dd>
        </div>
        <div>
          <dt>Обновлён</dt>
          <dd>{formatWhen(conflict.updatedAt)}</dd>
        </div>
        <div>
          <dt>Разрешён</dt>
          <dd>{formatWhen(conflict.resolvedAt)}</dd>
        </div>
        <div>
          <dt>Поле</dt>
          <dd>{integrationConflictFieldLabel(conflict.fieldName)}</dd>
        </div>
      </dl>

      <section className="integrations-conflicts-compare" aria-label="Сравнение значений">
        <ComparePanel label="Наша система" value={conflict.localValue} fieldName={conflict.fieldName} />
        <ComparePanel label={externalLabel} value={conflict.externalValue} fieldName={conflict.fieldName} />
      </section>

      {canResolve ? (
        <section className="integrations-conflicts-resolution" aria-label="Способ разрешения">
          <h3>Способ разрешения</h3>
          <p className="muted integrations-conflicts-resolution-note">
            Текущий backend только меняет статус записи конфликта. Локальные сущности и внешние CRM автоматически не
            обновляются.
          </p>
          <div className="integrations-conflicts-resolution-options" role="radiogroup">
            {CONFLICT_RESOLUTIONS.map((opt) => (
              <label
                key={opt.id}
                className={`integrations-conflicts-resolution-option${selectedResolution === opt.id ? ' is-selected' : ''}`}
              >
                <input
                  type="radio"
                  name="conflict-resolution"
                  value={opt.id}
                  checked={selectedResolution === opt.id}
                  onChange={() => onSelectResolution(opt.id)}
                />
                <span className="integrations-conflicts-resolution-option-title">{opt.title}</span>
                <span className="integrations-conflicts-resolution-option-hint">{opt.hint}</span>
              </label>
            ))}
          </div>
          <Button
            variant="primary"
            disabled={!selectedResolution || resolveBusy}
            onClick={onResolve}
          >
            Разрешить конфликт
          </Button>
        </section>
      ) : (
        <section className="integrations-conflicts-resolution is-readonly">
          <h3>Решение зафиксировано</h3>
          {conflict.resolutionNote ? (
            <p>
              <strong>Комментарий:</strong> {conflict.resolutionNote}
            </p>
          ) : (
            <p className="muted">Автор решения и полная история изменений в системе не сохраняются.</p>
          )}
        </section>
      )}

      <section className="integrations-conflicts-related">
        <h3>Связанные объекты</h3>
        <ul className="integrations-conflicts-related-links">
          <li>
            <Link to={`/dashboard/admin/integrations/${conflict.connectionId}`}>Подключение</Link>
          </li>
          {requestPath ? (
            <li>
              <Link to={requestPath}>Исходная заявка</Link>
            </li>
          ) : null}
          {conflict.entityType === 'contact' ? (
            <li>
              <Link to="/dashboard/admin/operations/clients">Список клиентов</Link>
              <span className="muted"> (детальная карточка по ID в кабинете недоступна)</span>
            </li>
          ) : null}
        </ul>

        <button
          type="button"
          className="integrations-conflicts-ids-toggle"
          onClick={() => setIdsOpen((v) => !v)}
          aria-expanded={idsOpen}
        >
          Технические идентификаторы
        </button>
        {idsOpen ? (
          <ul className="integrations-conflicts-ids-list muted">
            <li>
              Конфликт: <code>{conflict.id}</code>{' '}
              <button type="button" className="integrations-conflicts-copy" onClick={() => void copyId(conflict.id)} aria-label="Копировать ID">
                <Copy size={14} />
              </button>
            </li>
            <li>
              Сущность: <code>{conflict.entityId}</code>
            </li>
            {conflict.externalEntityId ? (
              <li>
                Внешний ID: <code>{conflict.externalEntityId}</code>
              </li>
            ) : null}
          </ul>
        ) : null}
      </section>
    </div>
  );
}