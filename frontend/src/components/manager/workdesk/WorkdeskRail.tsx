import { Link } from 'react-router-dom';
import { AlertTriangle, BrainCircuit, ChevronRight } from 'lucide-react';
import type { ServiceBooking } from '../../../types/dashboard';
import { DeskSchedule } from './schedule/DeskSchedule';

type Props = {
  todayBookings: ServiceBooking[];
  crmFailures: number;
  pendingFeedback: number;
  aiPath: string;
  calendarPath: string;
  canManage: boolean;
  loadError?: string | null;
  onOpenBooking: (booking: ServiceBooking) => void;
  onBookingChanged?: (booking: ServiceBooking) => void;
};

export function WorkdeskRail({
  todayBookings,
  crmFailures,
  pendingFeedback,
  aiPath,
  calendarPath,
  canManage,
  loadError,
  onOpenBooking,
  onBookingChanged,
}: Props) {
  return (
    <div className="desk-side">
      <DeskSchedule
        todayBookings={todayBookings}
        calendarPath={calendarPath}
        canManage={canManage}
        loadError={loadError}
        onOpenBooking={onOpenBooking}
        onBookingChanged={onBookingChanged}
      />

      <section className="desk-panel desk-tasks" aria-labelledby="desk-tasks-title">
        <h2 id="desk-tasks-title">Дополнительные задачи</h2>
        <Link className="desk-task" to={aiPath}>
          <BrainCircuit size={16} aria-hidden />
          <span>Оценить диагностику ИИ</span>
          <strong>{pendingFeedback}</strong>
          <ChevronRight size={16} aria-hidden />
        </Link>
        <a
          className="desk-task"
          href="#desk-activity"
          onClick={() => {
            const node = document.getElementById('desk-activity');
            if (node instanceof HTMLDetailsElement) node.open = true;
          }}
        >
          <AlertTriangle size={16} aria-hidden />
          <span>Ошибки CRM за сутки</span>
          <strong className={crmFailures ? 'is-hot' : ''}>{crmFailures}</strong>
          <ChevronRight size={16} aria-hidden />
        </a>
      </section>
    </div>
  );
}
