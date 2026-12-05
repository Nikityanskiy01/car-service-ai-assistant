import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, MessageSquare, Plug, Sparkles, UserPlus } from 'lucide-react';
import type { ActivityItem } from '../../api/dashboard';
import { formatRelativeTime } from '../../lib/managerRequestHelpers';

type Props = {
  items: ActivityItem[];
  requestBasePath?: string;
  messagesPath?: string;
  compact?: boolean;
  initial?: number;
  loading?: boolean;
  error?: string | null;
};

const ICONS = {
  REQUEST_CREATED: UserPlus,
  MESSAGE_SENT: MessageSquare,
  FEEDBACK_SAVED: Sparkles,
  CONTACT_CONVERTED: UserPlus,
  CRM_EXPORTED: Plug,
  CRM_FAILED: AlertTriangle,
} as const;

function readable(title: string) {
  return title
    .replace(/\bCORRECT\b/g, 'Диагноз подтверждён')
    .replace(/\bPARTIAL\b/g, 'Диагноз частично подтверждён')
    .replace(/\bINCORRECT\b/g, 'Диагноз не подтвердился');
}

function present(item: ActivityItem) {
  const raw = readable(item.title);
  if (item.type === 'FEEDBACK_SAVED') return { title: 'Диагноз оценён', client: raw.replace(/^Оценка ИИ:\s*/, '') };
  if (item.type === 'CONTACT_CONVERTED') return { title: 'Обращение стало заявкой', client: raw.replace(/^Входящее → заявка:\s*/, '') };
  if (item.type === 'CRM_FAILED') return { title: 'Ошибка передачи в CRM', client: raw.replace(/^Ошибка CRM\s*/, '') };
  if (item.type === 'CRM_EXPORTED') return { title: 'Передано в CRM', client: raw.replace(/^Экспорт в CRM\s*/, '') };
  if (item.type === 'REQUEST_CREATED') return { title: 'Новая заявка', client: raw.replace(/^Новая заявка:\s*/, '') };
  if (item.type === 'MESSAGE_SENT') {
    const fromClient = raw.startsWith('Сообщение клиента');
    return {
      title: fromClient ? 'Сообщение клиента' : 'Сообщение клиенту',
      client: raw.replace(/^Сообщение клиент[ау]\s*·\s*/, ''),
    };
  }
  return { title: raw, client: '' };
}

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return 'Сегодня';
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function activityHref(
  item: ActivityItem,
  requestBasePath: string,
  messagesPath: string,
): string | null {
  if (!item.requestId) return null;
  if (item.type === 'MESSAGE_SENT') return `${messagesPath}?request=${item.requestId}`;
  return `${requestBasePath}/${item.requestId}`;
}

export function ActivityFeed({
  items,
  requestBasePath = '/dashboard/manager/requests',
  messagesPath = '/dashboard/manager/messages',
  initial = 8,
  loading = false,
  error = null,
}: Props) {
  const [shown, setShown] = useState(initial);

  if (loading) {
    return (
      <div className="desk-activity-feed" aria-busy="true">
        <div className="desk-activity-skeleton" aria-hidden>
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <p className="desk-activity-state is-error" role="alert">
        {error}
      </p>
    );
  }

  const convertedRequestIds = new Set(
    items.filter((item) => item.type === 'CONTACT_CONVERTED' && item.requestId).map((item) => item.requestId),
  );
  const visible = items.filter(
    (item) => !(item.type === 'REQUEST_CREATED' && item.requestId && convertedRequestIds.has(item.requestId)),
  );

  if (!visible.length) {
    return <p className="desk-activity-state">Событий за последнее время нет.</p>;
  }

  const slice = visible.slice(0, shown);
  const hidden = Math.max(0, visible.length - slice.length);

  const groups: { label: string; items: ActivityItem[] }[] = [];
  for (const item of slice) {
    const label = dayLabel(item.at);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }

  return (
    <div className="desk-activity-feed">
      {groups.map((group) => (
        <section key={group.label} className="desk-activity-day">
          <h3 className="desk-activity-day-label">{group.label}</h3>
          <ul className="desk-activity-list">
            {group.items.map((item) => {
              const Icon = ICONS[item.type] || CheckCircle2;
              const view = present(item);
              const href = activityHref(item, requestBasePath, messagesPath);
              const main = (
                <>
                  <span className="desk-activity-title">{view.title}</span>
                  {view.client ? <span className="desk-activity-client">{view.client}</span> : null}
                </>
              );
              return (
                <li key={item.id} className="desk-activity-row">
                  <Icon size={16} aria-hidden />
                  {href ? (
                    <Link className="desk-activity-main" to={href}>
                      {main}
                    </Link>
                  ) : (
                    <div className="desk-activity-main">{main}</div>
                  )}
                  <time className="desk-activity-time" dateTime={item.at}>
                    {formatRelativeTime(item.at)}
                  </time>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {hidden > 0 ? (
        <button
          type="button"
          className="desk-activity-more"
          onClick={() => setShown((count) => count + initial)}
        >
          Показать ещё {hidden}
        </button>
      ) : null}
    </div>
  );
}