import { useState } from 'react';
import { SERVICE_REQUEST_STATUS_LABELS } from '../../lib/labels';
import { allowedNextStatuses } from '../../lib/requestStatus';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import type { ServiceRequestStatus } from '../../types/serviceRequest';

export function RequestStatusSelector({
  value,
  onChange,
  disabled,
  id,
}: {
  value: ServiceRequestStatus;
  onChange: (value: ServiceRequestStatus) => void;
  disabled?: boolean;
  id?: string;
}) {
  const [pendingCancel, setPendingCancel] = useState(false);
  const options = [value, ...allowedNextStatuses(value).filter((status) => status !== value)];

  function handleChange(next: ServiceRequestStatus) {
    if (next === value) return;
    if (next === 'CANCELLED') {
      setPendingCancel(true);
      return;
    }
    onChange(next);
  }

  return (
    <>
      <select
        id={id}
        className={`select status-select status-select-${value.toLowerCase().replace(/_/g, '-')}`}
        aria-label={id ? undefined : 'Изменить статус заявки'}
        value={value}
        disabled={disabled}
        onChange={(event) => handleChange(event.target.value as ServiceRequestStatus)}
        onClick={(event) => event.stopPropagation()}
      >
        {options.map((status) => (
          <option key={status} value={status}>
            {SERVICE_REQUEST_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      <ConfirmDialog
        open={pendingCancel}
        title="Отменить заявку"
        text="Клиент больше не сможет писать в переписку по этому обращению."
        confirmLabel="Отменить заявку"
        onCancel={() => setPendingCancel(false)}
        onConfirm={() => {
          setPendingCancel(false);
          onChange('CANCELLED');
        }}
      />
    </>
  );
}
