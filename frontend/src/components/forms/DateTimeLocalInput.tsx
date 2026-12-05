import { CalendarDays } from 'lucide-react';
import { useEffect, useId, useRef, useState, type InputHTMLAttributes } from 'react';
import {
  formatDatetimeDisplay,
  parseDatetimeInput,
  parseDatetimeLocalValue,
  toDatetimeLocalValue,
  validateDatetimeLocal,
} from '../../lib/datetimeLocal';
import { DatePickerPopover } from './DatePickerPopover';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
};

export function DateTimeLocalInput({
  value,
  onChange,
  min,
  max,
  required,
  disabled,
  className = '',
  id,
  name,
  'aria-label': ariaLabel,
  ...rest
}: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const popoverSuffix = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const parsed = parseDatetimeLocalValue(value);
  const selectedDate = parsed ? new Date(parsed.y, parsed.m - 1, parsed.d) : null;
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  useEffect(() => {
    if (!open) return;
    const parts = parseDatetimeLocalValue(value);
    const anchor = parts ? new Date(parts.y, parts.m - 1, parts.d) : new Date();
    setViewYear(anchor.getFullYear());
    setViewMonth(anchor.getMonth());
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      const root = rootRef.current;
      if (!root || root.contains(event.target as Node)) return;
      setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function commit(next: string, opts?: { announce?: boolean }) {
    const validation = validateDatetimeLocal(next, { required, min, max });
    setFieldError(validation);
    if (!validation) {
      onChange(next);
      if (opts?.announce && next) setOpen(false);
    }
  }

  function pickDay(date: Date) {
    const h = parsed?.h ?? 10;
    const minValue = parsed?.min ?? 0;
    const next = toDatetimeLocalValue(
      new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, minValue),
    );
    commit(next);
  }

  function pickTime(hour: number, minute: number) {
    const anchor = parsed
      ? new Date(parsed.y, parsed.m - 1, parsed.d, hour, minute)
      : new Date(viewYear, viewMonth, new Date().getDate(), hour, minute);
    commit(toDatetimeLocalValue(anchor));
  }

  const visibleValue = editing ? editText : value ? formatDatetimeDisplay(value) : '';

  return (
    <div className={`dtl-field${open ? ' is-open' : ''}`} ref={rootRef} lang="ru">
      <p className="visually-hidden" id={`${inputId}-format`}>
        Формат: день, месяц, год и время 24 часа, например 12.07.2026, 14:30
      </p>
      <div className="dtl-control">
        <input
          {...rest}
          id={inputId}
          name={name}
          className={`input dtl-input ${className}`.trim()}
          value={visibleValue}
          placeholder="ДД.ММ.ГГГГ, ЧЧ:ММ"
          disabled={disabled}
          required={required && !value}
          aria-label={ariaLabel}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? `${inputId}-error` : `${inputId}-format`}
          autoComplete="off"
          onFocus={() => {
            setEditing(true);
            setEditText(value || '');
          }}
          onBlur={() => {
            setEditing(false);
            if (editText === value) return;
            const next = parseDatetimeInput(editText);
            if (next === null) {
              if (editText.trim()) {
                setFieldError('Введите дату в формате ДД.ММ.ГГГГ, ЧЧ:ММ');
              }
              return;
            }
            commit(next);
          }}
          onChange={(event) => {
            const text = event.target.value;
            setEditText(text);
            const next = parseDatetimeInput(text);
            if (next !== null) {
              const validation = validateDatetimeLocal(next, { required, min, max });
              if (!validation) onChange(next);
            }
          }}
        />
        <button
          type="button"
          className="dtl-trigger"
          aria-label="Открыть календарь"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen((state) => !state)}
        >
          <CalendarDays size={18} aria-hidden />
        </button>
      </div>
      {fieldError ? (
        <small id={`${inputId}-error`} className="field-error" aria-live="polite">
          {fieldError}
        </small>
      ) : null}
      {open ? (
        <DatePickerPopover
          idSuffix={popoverSuffix}
          viewYear={viewYear}
          viewMonth={viewMonth}
          onViewChange={(year, month) => {
            setViewYear(year);
            setViewMonth(month);
          }}
          selectedDate={selectedDate}
          onPickDay={pickDay}
          timeParts={parsed}
          onTimeChange={pickTime}
        />
      ) : null}
    </div>
  );
}