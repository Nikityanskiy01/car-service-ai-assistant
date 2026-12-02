import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, MessageSquare, Plug, Sparkles, UserPlus } from 'lucide-react';
import type { ActivityItem } from '../../api/dashboard';
import { formatRelativeTime } from '../../lib/managerRequestHelpers';

type Props = {
  items: ActivityItem[];
  requestBasePath?: string;
  compact?: boolean;
  initial?: number;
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
  if (item.type === 'FEEDBACK_SAVED') return { title: 'Диагноз оценён', context: raw.replace(/^Оценка ИИ:\s*/, '') };
  if (item.type === 'CONTACT_CONVERTED') return { title: 'Обращение стало заявкой', context: raw.replace(/^Входящее → заявка:\s*/, '') };
  if (item.type === 'CRM_FAILED') return { title: 'Ошибка передачи в CRM', context: raw.replace(/^Ошибка CRM\s*/, '') };
  if (item.type === 'CRM_EXPORTED') return { title: 'Передано в CRM', context: raw.replace(/^Экспорт в CRM\s*/, '') };
  if (item.type === 'REQUEST_CREATED') return { title: 'Новая заявка', context: raw.replace(/^Новая заявка:\s*/, '') };
  if (item.type === 'MESSAGE_SENT') {
    const fromClient = raw.startsWith('Сообщение клиента');
    return {
      title: fromClient ? 'Сообщение клиента' : 'Сообщение клиенту',
      context: raw.replace(/^Сообщение клиент[ау]\s*·\s*/, ''),
    };
  }
  return { title: raw, context: '' };
}

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return 'Сегодня';
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

export function ActivityFeed({ items, requestBasePath = '/dashboard/manager/requests', initial = 5 }: Props) {
  const [expanded, setExpanded] = useState(false);
  const source = expanded ? items : items.slice(0, initial);
  const convertedRequestIds = new Set(
    items.filter((item) => item.type === 'CONTACT_CONVERTED' && item.requestId).map((item) => item.requestId),
  );
  const visible = source.filter(
    (item) => !(item.type === 'REQUEST_CREATED' && item.requestId && convertedRequestIds.has(item.requestId)),
  );
  if (!visible.length) return <p className="desk-empty">Событий за последнее время нет.</p>;
  const groups: { label: string; items: ActivityItem[] }[] = [];
  for (const item of visible) {
    const label = dayLabel(item.at);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }

  return (
    <div className="desk-timeline">
      {groups.map((group) => (
        <section key={group.label}>
          <h3>{group.label}</h3>
          <ul>
            {group.items.map((item) => {
              const Icon = ICONS[item.type] || CheckCircle2;
              const view = present(item);
              const body = (
                <>
                  <strong>{view.title}</strong>
                  {view.context ? <span>{view.context}</span> : null}
                  <time dateTime={item.at}>{formatRelativeTime(item.at)}</time>
                </>
              );
              return (
                <li key={item.id} className={`is-${item.type.toLowerCase()}`}>
                  <Icon size={16} aria-hidden />
                  {item.requestId ? <Link to={`${requestBasePath}/${item.requestId}`}>{body}</Link> : <div>{body}</div>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {items.length > initial ? (
        <button type="button" className="desk-more" onClick={() => setExpanded((value) => !value)}>
          {expanded ? 'Свернуть' : `Ещё ${items.length - initial}`}
        </button>
      ) : null}
    </div>
  );
}
