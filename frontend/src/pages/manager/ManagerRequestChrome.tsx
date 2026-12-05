import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  MoreHorizontal,
  Phone,
  RefreshCw,
  Send,
  UserCheck,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '../../components/console/ui/alert';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../components/console/ui/dropdown-menu';
import { RequestStatusSelector } from '../../components/requests/RequestStatusSelector';
import { formatRequestNumber } from '../../lib/labels';
import { copyText } from '../../lib/clipboard';
import { formatDateTime } from '../../lib/clientMeta';
import { toast } from '../../lib/toast';
import type { LoadedManagerRequest } from './useManagerRequestDetail';

export function ManagerRequestChrome({ d }: { d: LoadedManagerRequest }) {
  const { request } = d;

  async function copyPhone() {
    if (!d.phone) return;
    const ok = await copyText(d.phone);
    if (ok) toast.success('Телефон скопирован');
    else toast.error('Не удалось скопировать номер');
  }

  return (
    <header className="request-chrome request-chrome-v2">
      <div className="request-chrome-row request-chrome-row--nav">
        <Link to={d.paths.requests} className="crm-btn crm-btn--tertiary crm-btn--sm request-chrome-back">
          <ArrowLeft size={16} aria-hidden />
          К списку заявок
        </Link>
        {d.neighbors.total > 1 ? (
          <nav className="request-chrome-neighbors" aria-label="Соседние заявки">
            {d.neighbors.prevId ? (
              <Link
                to={`${d.paths.requests}/${d.neighbors.prevId}`}
                className="crm-btn crm-btn--secondary crm-btn--icon"
                aria-label="Предыдущая заявка"
              >
                <ChevronLeft size={16} />
              </Link>
            ) : (
              <span className="request-chrome-neighbor-slot" aria-hidden />
            )}
            <span className="request-chrome-pos tnum">
              {d.neighbors.index + 1} / {d.neighbors.total}
            </span>
            {d.neighbors.nextId ? (
              <Link
                to={`${d.paths.requests}/${d.neighbors.nextId}`}
                className="crm-btn crm-btn--secondary crm-btn--icon"
                aria-label="Следующая заявка"
              >
                <ChevronRight size={16} />
              </Link>
            ) : (
              <span className="request-chrome-neighbor-slot" aria-hidden />
            )}
          </nav>
        ) : null}
      </div>

      <div className="request-chrome-row request-chrome-row--identity">
        <div className="request-chrome-identity">
          <h1 className="request-chrome-number tnum">№{formatRequestNumber(request.id)}</h1>
          <p className="request-chrome-created tnum">
            Создана {formatDateTime(request.createdAt)}
          </p>
        </div>
        <div className="request-chrome-statusfield">
          <label className="request-chrome-status-label" htmlFor="request-status">
            Статус
          </label>
          <RequestStatusSelector
            id="request-status"
            value={request.status}
            onChange={(next) => void d.changeStatus(next)}
          />
        </div>
      </div>

      <div className="request-chrome-row request-chrome-row--actions">
        {d.phone ? (
          <a href={`tel:${d.phone}`} className="crm-btn crm-btn--primary">
            <Phone size={16} aria-hidden />
            Позвонить
          </a>
        ) : (
          <span className="crm-btn crm-btn--primary is-disabled" aria-disabled="true">
            <Phone size={16} aria-hidden />
            Нет телефона
          </span>
        )}
        <button
          type="button"
          className="crm-btn crm-btn--secondary"
          onClick={() => d.openBooking()}
        >
          <CalendarPlus size={16} aria-hidden />
          {request.bookings?.length ? 'Запись в сервис' : 'Назначить запись'}
        </button>
        <button
          type="button"
          className="crm-btn crm-btn--secondary"
          disabled={d.assigning}
          aria-busy={d.assigning}
          onClick={() => void d.handleAssignToMe()}
        >
          {d.assigning ? <Loader2 size={16} className="crm-spin" aria-hidden /> : <UserCheck size={16} aria-hidden />}
          На себя
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="crm-btn crm-btn--secondary crm-btn--icon" aria-label="Дополнительные действия">
              <MoreHorizontal size={16} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {d.phone ? (
              <DropdownMenuItem onClick={() => void copyPhone()}>
                <Copy />
                Скопировать телефон
              </DropdownMenuItem>
            ) : null}
            {d.exportableConnections.length ? (
              <DropdownMenuItem
                onClick={() => {
                  const only = d.exportableConnections[0];
                  d.setExportConnectionId(
                    d.exportableConnections.length === 1 && only ? only.id : '',
                  );
                  d.setExportOpen(true);
                }}
              >
                <Send />
                Передать в учёт
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onClick={() => void d.load()}>
              <RefreshCw />
              Обновить
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {d.actionError ? (
        <Alert variant="destructive" className="request-chrome-error">
          <AlertTitle>Действие не выполнено</AlertTitle>
          <AlertDescription className="flex flex-col gap-2">
            <span>{d.actionError}</span>
            <button
              type="button"
              className="crm-btn crm-btn--secondary crm-btn--sm w-fit"
              onClick={() => d.setActionError(null)}
            >
              Скрыть
            </button>
          </AlertDescription>
        </Alert>
      ) : null}
    </header>
  );
}