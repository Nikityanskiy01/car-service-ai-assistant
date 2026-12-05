import { useId, useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { FormField } from '../../forms/FormField';
import { Textarea } from '../../ui/Textarea';

export type ScenarioTextItem = {
  id: string;
  order: number;
  text: string;
};

type Props = {
  title: string;
  countLabel: string;
  items: ScenarioTextItem[];
  emptyMessage: string;
  emptyActionLabel: string;
  addButtonLabel: string;
  submitAddLabel: string;
  placeholder: string;
  busy?: boolean;
  onAdd: (text: string) => Promise<void>;
  onEdit: (item: ScenarioTextItem) => void;
  onDelete: (id: string) => Promise<void>;
  onMove?: (id: string, direction: 'up' | 'down') => Promise<void>;
};

export function ScenarioTextItemsSection({
  title,
  countLabel,
  items,
  emptyMessage,
  emptyActionLabel,
  addButtonLabel,
  submitAddLabel,
  placeholder,
  busy = false,
  onAdd,
  onEdit,
  onDelete,
  onMove,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fieldId = useId();

  const sorted = [...items].sort((a, b) => a.order - b.order);

  async function submitAdd(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) {
      setAddError('Введите текст');
      return;
    }
    setAddError(null);
    await onAdd(text);
    setDraft('');
    setAdding(false);
  }

  function cancelAdd() {
    setAdding(false);
    setDraft('');
    setAddError(null);
  }

  return (
    <section className="ai-scenarios-section" aria-labelledby={`${fieldId}-heading`}>
      <header className="ai-scenarios-section-head">
        <div>
          <h3 id={`${fieldId}-heading`}>{title}</h3>
          <p className="ai-scenarios-section-meta">{countLabel}</p>
        </div>
        {!adding ? (
          <Button type="button" variant="secondary" onClick={() => setAdding(true)} disabled={busy}>
            <Plus size={16} aria-hidden />
            {addButtonLabel}
          </Button>
        ) : null}
      </header>

      {adding ? (
        <form className="ai-scenarios-add-form" onSubmit={(e) => void submitAdd(e)}>
          <FormField
            label="Текст"
            htmlFor={`${fieldId}-add`}
            error={addError}
            required
          >
            <Textarea
              id={`${fieldId}-add`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={placeholder}
              rows={4}
              disabled={busy}
              required
            />
          </FormField>
          <div className="ai-scenarios-add-actions">
            <Button type="submit" disabled={busy || !draft.trim()}>
              {busy ? 'Сохранение…' : submitAddLabel}
            </Button>
            <Button type="button" variant="secondary" onClick={cancelAdd} disabled={busy}>
              Отмена
            </Button>
          </div>
        </form>
      ) : null}

      {sorted.length === 0 && !adding ? (
        <div className="ai-scenarios-empty-block">
          <p>{emptyMessage}</p>
          <Button type="button" variant="secondary" onClick={() => setAdding(true)} disabled={busy}>
            {emptyActionLabel}
          </Button>
        </div>
      ) : null}

      {sorted.length > 0 ? (
        <ul className="ai-scenarios-item-list">
          {sorted.map((item, index) => (
            <li key={item.id} className="ai-scenarios-item-row">
              <span className="ai-scenarios-item-order tnum" aria-hidden>
                {index + 1}
              </span>
              <p className="ai-scenarios-item-text">{item.text}</p>
              <div className="ai-scenarios-item-actions">
                {onMove ? (
                  <>
                    <button
                      type="button"
                      className="ai-scenarios-icon-btn"
                      aria-label="Поднять выше"
                      disabled={busy || index === 0}
                      onClick={() => void onMove(item.id, 'up')}
                    >
                      <ChevronUp size={16} />
                    </button>
                    <button
                      type="button"
                      className="ai-scenarios-icon-btn"
                      aria-label="Опустить ниже"
                      disabled={busy || index === sorted.length - 1}
                      onClick={() => void onMove(item.id, 'down')}
                    >
                      <ChevronDown size={16} />
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className="ai-scenarios-icon-btn"
                  aria-label="Изменить"
                  disabled={busy}
                  onClick={() => onEdit(item)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  className="ai-scenarios-icon-btn is-danger"
                  aria-label="Удалить"
                  disabled={busy || deletingId === item.id}
                  onClick={() => {
                    setDeletingId(item.id);
                    void onDelete(item.id).finally(() => setDeletingId(null));
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}