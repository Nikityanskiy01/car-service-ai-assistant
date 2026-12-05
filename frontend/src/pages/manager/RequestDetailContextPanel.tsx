import { Copy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/console/ui/button';
import { ManagerPicker } from '../../components/manager/ManagerPicker';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { copyText } from '../../lib/clipboard';
import { formatDateTime } from '../../lib/clientMeta';
import {
  formatMileageKm,
  getIntegrationSummary,
  requestSourceLabel,
} from '../../lib/managerRequestHelpers';
import { formatPhoneDisplay } from '../../lib/phone';
import { toast } from '../../lib/toast';
import type { LoadedManagerRequest } from './useManagerRequestDetail';

export function RequestDetailContextPanel({ d }: { d: LoadedManagerRequest }) {
  const { request } = d;
  const extracted = request.consultationSession?.extracted;
  const year =
    extracted && typeof extracted === 'object' && 'year' in extracted
      ? (extracted.year as number | null)
      : null;
  const mileage =
    extracted && typeof extracted === 'object' && 'mileage' in extracted
      ? (extracted.mileage as number | null)
      : null;
  const vin =
    extracted && typeof extracted === 'object' && 'vin' in extracted
      ? String(extracted.vin || '').trim()
      : '';
  const plate =
    extracted && typeof extracted === 'object' && 'licensePlate' in extracted
      ? String(extracted.licensePlate || '').trim()
      : '';
  const email = request.client?.email || request.guestEmail || '';
  const accounting = getIntegrationSummary(d.integrations);
  const accountingWarn = accounting.startsWith('Ошибка');
  const source = requestSourceLabel(request.consultationSession, request.clientId);

  async function copyPhone() {
    if (!d.phone) return;
    const ok = await copyText(d.phone);
    if (ok) toast.success('Телефон скопирован');
    else toast.error('Не удалось скопировать номер');
  }

  return (
    <aside className="request-context" aria-label="Контекст заявки">
      <section className="request-context-section">
        <h3>Клиент</h3>
        <dl className="request-context-dl">
          <div>
            <dt>Имя</dt>
            <dd>{d.owner}</dd>
          </div>
          {d.phone ? (
            <div>
              <dt>Телефон</dt>
              <dd className="request-context-phone">
                <a href={`tel:${d.phone}`}>{formatPhoneDisplay(d.phone)}</a>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label="Скопировать телефон"
                  onClick={() => void copyPhone()}
                >
                  <Copy size={14} />
                </Button>
              </dd>
            </div>
          ) : null}
          {email ? (
            <div>
              <dt>Почта</dt>
              <dd className="request-context-wrap">{email}</dd>
            </div>
          ) : null}
          <div>
            <dt>Источник</dt>
            <dd>{source}</dd>
          </div>
        </dl>
      </section>

      <section className="request-context-section">
        <h3>Автомобиль</h3>
        <dl className="request-context-dl">
          <div>
            <dt>Модель</dt>
            <dd>
              {[d.car, year ? `${year} г.` : null].filter(Boolean).join(', ') || 'Не указано'}
            </dd>
          </div>
          {vin ? (
            <div>
              <dt>VIN</dt>
              <dd className="request-context-mono">{vin}</dd>
            </div>
          ) : null}
          {plate ? (
            <div>
              <dt>Госномер</dt>
              <dd className="request-context-mono">{plate}</dd>
            </div>
          ) : null}
          {mileage ? (
            <div>
              <dt>Пробег</dt>
              <dd>{formatMileageKm(mileage)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className="request-context-section">
        <h3>Ответственный</h3>
        <ManagerPicker
          id="request-context-manager"
          value={request.assignedManagerId || ''}
          onChange={(nextId) => void d.handleAssignManager(nextId)}
          allowEmpty
          placeholder="Не назначен"
          disabled={d.assigning}
        />
      </section>

      <section className="request-context-section">
        <h3>Запись в сервис</h3>
        {request.bookings?.length ? (
          <ul className="request-context-bookings">
            {request.bookings.map((booking) => (
              <li key={booking.id}>
                <StatusBadge status={booking.status} />
                <span className="tnum">{formatDateTime(booking.preferredAt)}</span>
                {booking.notes ? <small>{booking.notes}</small> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="request-panel-muted">Запись не назначена.</p>
        )}
        <Link className="request-context-link" to={d.paths.calendar}>
          Открыть календарь
        </Link>
      </section>

      <section className="request-context-section">
        <h3>Учёт</h3>
        <p className={accountingWarn ? 'request-context-warn' : 'request-context-accounting'}>
          {accounting}
        </p>
        {d.exportableConnections.length ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => {
              const only = d.exportableConnections[0];
              d.setExportConnectionId(
                d.exportableConnections.length === 1 && only ? only.id : '',
              );
              d.setExportOpen(true);
            }}
          >
            Передать в учёт
          </Button>
        ) : null}
      </section>
    </aside>
  );
}