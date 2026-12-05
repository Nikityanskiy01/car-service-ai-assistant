import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  BadgeCheck,
  CirclePlus,
  Database,
  MessageSquare,
  Phone,
} from 'lucide-react';
import { formatRelativeTime } from '../../lib/clientMeta';
import {
  buildRequestHistoryEvents,
  type RequestHistoryKind,
} from '../../lib/managerRequestHelpers';
import type { LoadedManagerRequest } from './useManagerRequestDetail';

const KIND_ICON: Record<RequestHistoryKind, typeof CirclePlus> = {
  created: CirclePlus,
  status: ArrowLeftRight,
  message: MessageSquare,
  feedback: BadgeCheck,
  crm: Database,
  call: Phone,
  note: MessageSquare,
};

export function ManagerRequestRecentActivity({ d }: { d: LoadedManagerRequest }) {
  const events = buildRequestHistoryEvents({
    createdAt: d.request.createdAt,
    statusHistory: d.statusHistory,
    messages: d.messages,
    feedbackUpdatedAt: d.session?.feedback?.updatedAt,
    succeededJobs: d.integrations?.jobs?.filter((job) => job.status === 'SUCCEEDED'),
    callLog: d.request.callLog,
  }).slice(0, 6);

  return (
    <section className="request-section request-recent" aria-labelledby="request-recent-title">
      <header className="request-section-head">
        <h3 id="request-recent-title">Последние действия</h3>
        <Link
          className="request-context-link"
          to={`${d.paths.requests}/${d.request.id}?tab=history`}
          onClick={(event) => {
            event.preventDefault();
            d.setTab('history');
          }}
        >
          Вся история
        </Link>
      </header>
      {events.length ? (
        <ol className="request-recent-list">
          {events.map((event) => {
            const Icon = KIND_ICON[event.kind];
            return (
              <li key={event.id}>
                <span className="request-recent-mark" aria-hidden>
                  <Icon size={13} />
                </span>
                <div>
                  <p>{event.title}</p>
                  {event.detail ? <small>{event.detail}</small> : null}
                </div>
                <time className="tnum" dateTime={event.at}>
                  {formatRelativeTime(event.at)}
                </time>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="request-muted">Событий пока нет.</p>
      )}
    </section>
  );
}