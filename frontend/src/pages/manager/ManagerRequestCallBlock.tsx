import { useMemo, useState } from 'react';
import { CalendarClock, Check, Phone, PhoneMissed } from 'lucide-react';
import { formatShortDateTime } from '../../lib/clientMeta';
import type { LoadedManagerRequest } from './useManagerRequestDetail';

const CALL_OPTIONS = [
  {
    id: 'DID_NOT_REACH' as const,
    label: 'Не дозвонились',
    icon: PhoneMissed,
    tone: 'miss' as const,
  },
  {
    id: 'AGREED' as const,
    label: 'Договорились',
    icon: Check,
    tone: 'ok' as const,
  },
  {
    id: 'RESCHEDULE' as const,
    label: 'Перенос звонка',
    icon: CalendarClock,
    tone: 'shift' as const,
  },
];

export function ManagerRequestCallBlock({ d }: { d: LoadedManagerRequest }) {
  const [callBusy, setCallBusy] = useState<string | null>(null);
  const [savePulse, setSavePulse] = useState(false);

  const log = useMemo(
    () =>
      [...(d.request.callLog || [])].sort(
        (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
      ),
    [d.request.callLog],
  );

  const latest = log[0];

  async function onCall(outcome: (typeof CALL_OPTIONS)[number]['id']) {
    if (callBusy) return;
    setCallBusy(outcome);
    try {
      await d.logCall(outcome);
      setSavePulse(true);
      window.setTimeout(() => setSavePulse(false), 2400);
    } finally {
      setCallBusy(null);
    }
  }

  const latestLabel =
    latest &&
    (CALL_OPTIONS.find((row) => row.id === latest.outcome)?.label || latest.outcome);

  return (
    <section className="request-section" aria-labelledby="request-call-title">
      <header className="request-section-head">
        <h3 id="request-call-title">
          <Phone size={15} aria-hidden />
          Исход звонка
        </h3>
        {savePulse ? (
          <span className="request-save-ok" role="status">
            <Check size={14} aria-hidden />
            Сохранено
          </span>
        ) : null}
      </header>

      {latest ? (
        <p className="request-call-latest" role="status">
          Последний результат: <strong>{latestLabel}</strong>
          <time className="tnum" dateTime={latest.at}>
            {formatShortDateTime(latest.at)}
          </time>
        </p>
      ) : null}

      <div className="request-call-actions" role="group" aria-label="Зафиксировать результат звонка">
        {CALL_OPTIONS.map((option) => {
          const Icon = option.icon;
          const busy = callBusy === option.id;
          return (
            <button
              key={option.id}
              type="button"
              className={`crm-call-btn crm-call-btn--${option.tone}`}
              disabled={Boolean(callBusy)}
              aria-busy={busy}
              onClick={() => void onCall(option.id)}
            >
              <Icon size={16} aria-hidden />
              {busy ? 'Сохранение…' : option.label}
            </button>
          );
        })}
      </div>

      {log.length > 1 ? (
        <details className="request-call-history">
          <summary>Ранние звонки ({log.length - 1})</summary>
          <ol className="request-call-log">
            {log.slice(1).map((entry, index) => {
              const label =
                CALL_OPTIONS.find((row) => row.id === entry.outcome)?.label || entry.outcome;
              return (
                <li key={`${entry.at}-${index}`}>
                  <span>{label}</span>
                  <time className="tnum" dateTime={entry.at}>
                    {formatShortDateTime(entry.at)}
                  </time>
                </li>
              );
            })}
          </ol>
        </details>
      ) : log.length === 0 ? (
        <p className="request-muted">Результат звонка ещё не фиксировали.</p>
      ) : null}
    </section>
  );
}