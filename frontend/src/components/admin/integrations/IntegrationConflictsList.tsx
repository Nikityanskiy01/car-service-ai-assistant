import { IntegrationConflictStatusBadge } from './IntegrationConflictStatusBadge';
import { conflictListSubtitle } from '../../../lib/integrationsConflictsUi';
import type { IntegrationConflict } from '../../../types/integration';

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function IntegrationConflictsList({
  conflicts,
  selectedId,
  onSelect,
}: {
  conflicts: IntegrationConflict[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="integrations-conflicts-list" role="listbox" aria-label="Конфликты">
      {conflicts.map((c) => {
        const active = c.id === selectedId;
        return (
          <li key={c.id} role="presentation">
            <button
              type="button"
              role="option"
              aria-selected={active}
              className={`integrations-conflicts-list-item${active ? ' is-active' : ''}`}
              onClick={() => onSelect(c.id)}
            >
              <span className="integrations-conflicts-list-conn">{c.connectionName || 'Подключение'}</span>
              <span className="integrations-conflicts-list-title">{conflictListSubtitle(c)}</span>
              <span className="integrations-conflicts-list-meta">
                <IntegrationConflictStatusBadge status={c.status} />
                <time dateTime={c.createdAt}>{formatWhen(c.createdAt)}</time>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}