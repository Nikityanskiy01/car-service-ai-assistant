import { useEffect, useState } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import type { LoadedManagerRequest } from './useManagerRequestDetail';

export function ManagerRequestNoteBlock({ d }: { d: LoadedManagerRequest }) {
  const [note, setNote] = useState(d.request.staffNote || '');
  const [lastSavedNote, setLastSavedNote] = useState(d.request.staffNote || '');
  const [noteDirty, setNoteDirty] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    setNote(d.request.staffNote || '');
    setLastSavedNote(d.request.staffNote || '');
    setNoteDirty(false);
    setNoteError(null);
  }, [d.request.id, d.request.staffNote]);

  async function saveNote() {
    if (!noteDirty || noteSaving) return;
    setNoteSaving(true);
    setNoteError(null);
    try {
      await d.saveStaffNote(note);
      setLastSavedNote(note);
      setNoteDirty(false);
      setSavedFlash(true);
      window.setTimeout(() => setSavedFlash(false), 2400);
    } catch (e) {
      setNoteError(e instanceof Error ? e.message : 'Не удалось сохранить');
    } finally {
      setNoteSaving(false);
    }
  }

  return (
    <section className="request-section" aria-labelledby="request-note-title">
      <header className="request-section-head">
        <div>
          <h3 id="request-note-title">Внутренняя заметка</h3>
          <p className="request-muted request-note-scope">Видна только сотрудникам сервиса</p>
        </div>
        {savedFlash && !noteDirty ? (
          <span className="request-save-ok" role="status">
            <Check size={14} aria-hidden />
            Сохранено
          </span>
        ) : noteDirty ? (
          <span className="request-note-dirty" role="status">
            Есть несохранённые изменения
          </span>
        ) : null}
      </header>

      <textarea
        className="request-note-input"
        rows={3}
        maxLength={4000}
        value={note}
        onChange={(event) => {
          setNote(event.target.value);
          setNoteDirty(event.target.value !== lastSavedNote);
          setNoteError(null);
        }}
        placeholder="Кратко для смены: договорённости, нюансы, риски"
      />

      <footer className="request-note-footer">
        <span className="request-muted tnum">{note.length}/4000</span>
        <button
          type="button"
          className="crm-btn crm-btn--secondary crm-btn--sm"
          disabled={!noteDirty || noteSaving}
          aria-busy={noteSaving}
          onClick={() => void saveNote()}
        >
          {noteSaving ? 'Сохранение…' : 'Сохранить'}
        </button>
      </footer>

      {noteError ? (
        <p className="request-note-error" role="alert">
          <AlertCircle size={14} aria-hidden />
          {noteError}
        </p>
      ) : null}
    </section>
  );
}