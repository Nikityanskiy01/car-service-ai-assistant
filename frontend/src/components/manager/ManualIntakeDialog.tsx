import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createManualRequest, listClients } from '../../api/dashboard';
import { managerZonePaths } from '../../config/managerPaths';
import { Button } from '../ui/Button';

export function ManualIntakeDialog({ adminZone = false }: { adminZone?: boolean }) {
  const navigate = useNavigate();
  const paths = managerZonePaths(adminZone);
  const [open, setOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [staffNote, setStaffNote] = useState('');
  const [source, setSource] = useState<'phone' | 'walk_in'>('phone');
  const [clientId, setClientId] = useState('');
  const [clientQuery, setClientQuery] = useState('');
  const [clients, setClients] = useState<Array<{ clientId?: string | null; name: string; phone: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function searchClients() {
    const data = await listClients({ q: clientQuery, pageSize: 8 });
    setClients(
      (data.items || [])
        .filter((item) => item.clientId && !item.isGuest)
        .map((item) => ({ clientId: item.clientId, name: item.name, phone: item.phone })),
    );
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const created = await createManualRequest({
        clientId: clientId || null,
        guestName: clientId ? null : guestName,
        guestPhone: clientId ? null : guestPhone,
        make,
        model,
        symptoms,
        staffNote,
        source,
      });
      setOpen(false);
      navigate(`${paths.requests}/${created.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось создать заявку');
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Button type="button" className="desk-new" onClick={() => setOpen(true)}>
        + Новая заявка
      </Button>
    );
  }

  return (
    <form
      className="manual-intake"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <header>
        <strong>Приём без ИИ</strong>
        <button type="button" onClick={() => setOpen(false)}>
          Закрыть
        </button>
      </header>
      <p>Диагноз не подставляется. Заявка не попадёт в точность ИИ.</p>
      <label>
        Источник
        <select value={source} onChange={(event) => setSource(event.target.value as 'phone' | 'walk_in')}>
          <option value="phone">Телефон</option>
          <option value="walk_in">Визит</option>
        </select>
      </label>
      <label>
        Найти клиента
        <span className="manual-intake-search">
          <input value={clientQuery} onChange={(event) => setClientQuery(event.target.value)} placeholder="Имя или телефон" />
          <button type="button" onClick={() => void searchClients()}>
            Найти
          </button>
        </span>
      </label>
      {clients.length ? (
        <ul>
          {clients.map((client) => (
            <li key={client.clientId}>
              <button type="button" onClick={() => setClientId(client.clientId || '')}>
                {client.name} · {client.phone}
                {clientId === client.clientId ? ' · выбран' : ''}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {!clientId ? (
        <>
          <label>
            Имя гостя
            <input value={guestName} onChange={(event) => setGuestName(event.target.value)} />
          </label>
          <label>
            Телефон
            <input value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} />
          </label>
        </>
      ) : (
        <button type="button" onClick={() => setClientId('')}>
          Сбросить клиента
        </button>
      )}
      <label>
        Марка
        <input value={make} onChange={(event) => setMake(event.target.value)} />
      </label>
      <label>
        Модель
        <input value={model} onChange={(event) => setModel(event.target.value)} />
      </label>
      <label>
        Что нужно клиенту
        <textarea required minLength={3} value={symptoms} onChange={(event) => setSymptoms(event.target.value)} />
      </label>
      <label>
        Внутренняя заметка
        <textarea value={staffNote} onChange={(event) => setStaffNote(event.target.value)} />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      <Button type="submit" disabled={saving}>
        {saving ? 'Создаём…' : 'Создать заявку'}
      </Button>
    </form>
  );
}
