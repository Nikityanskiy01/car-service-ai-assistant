import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  buildCalendarMonth,
  formatMonthTitle,
  pad2,
  RU_WEEKDAYS_SHORT,
  sameLocalDay,
  type DatetimeLocalParts,
} from '../../lib/datetimeLocal';

type Props = {
  viewYear: number;
  viewMonth: number;
  onViewChange: (year: number, month: number) => void;
  selectedDate: Date | null;
  onPickDay: (date: Date) => void;
  timeParts?: DatetimeLocalParts | null;
  onTimeChange?: (hour: number, minute: number) => void;
  idSuffix: string;
};

export function DatePickerPopover({
  viewYear,
  viewMonth,
  onViewChange,
  selectedDate,
  onPickDay,
  timeParts,
  onTimeChange,
  idSuffix,
}: Props) {
  const today = new Date();
  const cells = buildCalendarMonth(viewYear, viewMonth);
  const hour = timeParts?.h ?? 10;
  const minute = timeParts?.min ?? 0;

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    onViewChange(next.getFullYear(), next.getMonth());
  }

  return (
    <div className="dtl-popover" role="dialog" aria-label="Выбор даты" lang="ru">
      <div className="dtl-popover-head">
        <button
          type="button"
          className="dtl-nav-btn"
          aria-label="Предыдущий месяц"
          onClick={() => shiftMonth(-1)}
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <div className="dtl-month-title" aria-live="polite">
          {formatMonthTitle(viewYear, viewMonth)}
        </div>
        <button
          type="button"
          className="dtl-nav-btn"
          aria-label="Следующий месяц"
          onClick={() => shiftMonth(1)}
        >
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>

      <p className="visually-hidden" id={`dtl-cal-${idSuffix}`}>
        Календарь
      </p>
      <div className="dtl-calendar">
        <div className="dtl-weekdays" aria-hidden="true">
          {RU_WEEKDAYS_SHORT.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="dtl-days" role="grid" aria-labelledby={`dtl-cal-${idSuffix}`}>
          {cells.map((cell, index) => {
            if (!cell.inMonth) {
              return (
                <span key={`pad-${index}`} className="dtl-day dtl-day-muted" role="gridcell" aria-hidden />
              );
            }
            const { date } = cell;
            const isToday = sameLocalDay(date, today);
            const isSelected = selectedDate ? sameLocalDay(date, selectedDate) : false;
            const label = date.toLocaleDateString('ru-RU', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            });
            return (
              <button
                key={`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`}
                type="button"
                className={`dtl-day${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}`}
                role="gridcell"
                aria-label={label}
                aria-selected={isSelected}
                onClick={() => onPickDay(date)}
              >
                {date.getDate()}
              </button>
            );
          })}
        </div>
      </div>

      {onTimeChange ? (
        <div className="dtl-time">
          <span className="dtl-time-label" id={`dtl-time-${idSuffix}`}>
            Время
          </span>
          <div className="dtl-time-row" role="group" aria-labelledby={`dtl-time-${idSuffix}`}>
            <label className="dtl-time-field">
              <span className="visually-hidden">Часы</span>
              <select
                className="select dtl-time-select"
                value={pad2(hour)}
                aria-label="Часы"
                onChange={(event) => onTimeChange(Number(event.target.value), minute)}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={pad2(h)}>
                    {pad2(h)}
                  </option>
                ))}
              </select>
            </label>
            <span className="dtl-time-sep" aria-hidden>
              :
            </span>
            <label className="dtl-time-field">
              <span className="visually-hidden">Минуты</span>
              <select
                className="select dtl-time-select"
                value={pad2(minute)}
                aria-label="Минуты"
                onChange={(event) => onTimeChange(hour, Number(event.target.value))}
              >
                {Array.from({ length: 60 }, (_, m) => (
                  <option key={m} value={pad2(m)}>
                    {pad2(m)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      ) : null}
    </div>
  );
}