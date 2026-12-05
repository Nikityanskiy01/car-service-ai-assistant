import { CalendarDays } from 'lucide-react';
import { useEffect, useId, useRef, useState, type InputHTMLAttributes } from 'react';
import {
  formatDateDisplay,
  parseDateInput,
  parseDateLocalValue,
  toDateLocalValue,
  validateDateLocal,
} from '../../lib/datetimeLocal';
import { DatePickerPopover } from './DatePickerPopover';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
};

export function DateLocalInput({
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

  const parsed = parseDateLocalValue(value);
  const selectedDate = parsed ? new Date(parsed.y, parsed.m - 1, parsed.d) : null;
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  useEffect(() => {
    if (!open) return;
    const parts = parseDateLocalValue(value);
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

  function commit(next: string) {
    const validation = validateDateLocal(next, { required, min, max });
    setFieldError(validation);
    if (!validation) {
      onChange(next);
      if (next) setOpen(false);
    }
  }

  function pickDay(date: Date) {
    commit(toDateLocalValue(date));
  }

  const visibleValue = editing ? editText : value ? formatDateDisplay(value) : '';

  return (
    <div className={`dtl-field${open ? ' is-open' : ''}`} ref={rootRef} lang="ru">
      <p className="visually-hidden" id={`${inputId}-format`}>
        Формат: день, месяц и год, например 12.07.2026
      </p>
      <div className="dtl-control">
        <input
          {...rest}
          id={inputId}
          name={name}
          className={`input dtl-input ${className}`.trim()}
          value={visibleValue}
          placeholder="ДД.ММ.ГГГГ"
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
            const next = parseDateInput(editText);
            if (next === null) {
              if (editText.trim()) {
                setFieldError('Введите дату в формате ДД.ММ.ГГГГ');
              }
              return;
            }
            commit(next);
          }}
          onChange={(event) => {
            const text = event.target.value;
            setEditText(text);
            const next = parseDateInput(text);
            if (next !== null) {
              const validation = validateDateLocal(next, { required, min, max });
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
        />
      ) : null}
    </div>
  );
}