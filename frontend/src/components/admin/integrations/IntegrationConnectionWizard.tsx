import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { Alert } from '../../ui/Alert';
import { FormField } from '../../forms/FormField';
import { Input } from '../../ui/Input';
import { INTEGRATION_PROVIDER_LABELS } from '../../../lib/labels';
import {
  buildCreatePayload,
  catalogEntry,
  filterCatalogByCategory,
  INTEGRATION_CATEGORY_LABELS,
  type IntegrationCatalogCategory,
  wizardFieldsForProvider,
} from '../../../lib/integrationsUi';
import type { IntegrationProvider } from '../../../types/integration';
import { IntegrationProviderMark } from './IntegrationProviderMark';

type Props = {
  open: boolean;
  initialProvider?: IntegrationProvider | null;
  onClose: () => void;
  onCreate: (payload: ReturnType<typeof buildCreatePayload>) => Promise<void>;
};

export function IntegrationConnectionWizard({ open, initialProvider, onClose, onCreate }: Props) {
  const [step, setStep] = useState<1 | 2>(initialProvider ? 2 : 1);
  const [provider, setProvider] = useState<IntegrationProvider | null>(initialProvider ?? null);
  const [category, setCategory] = useState<IntegrationCatalogCategory>('ALL');
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const catalog = useMemo(() => filterCatalogByCategory(category), [category]);

  useEffect(() => {
    if (open && initialProvider) {
      setProvider(initialProvider);
      setStep(2);
    }
  }, [open, initialProvider]);

  function reset(nextProvider: IntegrationProvider | null) {
    setStep(nextProvider ? 2 : 1);
    setProvider(nextProvider);
    setValues({});
    setError(null);
    setBusy(false);
  }

  function handleClose() {
    reset(null);
    onClose();
  }

  async function submit() {
    if (!provider) return;
    setError(null);
    setBusy(true);
    try {
      await onCreate(buildCreatePayload(provider, values));
      handleClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось создать подключение');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Подключение внешней системы"
      onClose={handleClose}
      className="integrations-wizard-modal"
    >
      <div className="integrations-wizard">
        <ol className="integrations-wizard-steps" aria-label="Шаги мастера">
          <li className={step >= 1 ? 'is-active' : ''}>
            <span>1</span> Система
          </li>
          <li className={step >= 2 ? 'is-active' : ''}>
            <span>2</span> Параметры
          </li>
        </ol>

        {error ? <Alert kind="error">{error}</Alert> : null}

        {step === 1 ? (
          <div className="integrations-wizard-body stack">
            <div className="integrations-catalog-filters" role="tablist" aria-label="Категории">
              {(Object.keys(INTEGRATION_CATEGORY_LABELS) as IntegrationCatalogCategory[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={category === key}
                  className={`integrations-filter-chip${category === key ? ' is-active' : ''}`}
                  onClick={() => setCategory(key)}
                >
                  {INTEGRATION_CATEGORY_LABELS[key]}
                </button>
              ))}
            </div>
            <div className="integrations-catalog-grid integrations-catalog-grid--wizard">
              {catalog.map((entry) => (
                <button
                  key={entry.provider}
                  type="button"
                  className="integrations-catalog-card"
                  onClick={() => {
                    setProvider(entry.provider);
                    setStep(2);
                  }}
                >
                  <IntegrationProviderMark provider={entry.provider} />
                  <strong>{INTEGRATION_PROVIDER_LABELS[entry.provider]}</strong>
                  <p>{entry.description}</p>
                </button>
              ))}
            </div>
            <p className="integrations-wizard-note muted">
              Проверка соединения выполняется отдельно после сохранения, через API «Проверить».
            </p>
          </div>
        ) : null}

        {step === 2 && provider ? (
          <div className="integrations-wizard-body stack">
            <header className="integrations-wizard-selected">
              <IntegrationProviderMark provider={provider} />
              <div>
                <h3>{INTEGRATION_PROVIDER_LABELS[provider]}</h3>
                <p className="muted">{catalogEntry(provider).description}</p>
              </div>
            </header>
            <div className="integrations-wizard-fields stack">
              {wizardFieldsForProvider(provider).map((field) => (
                <FormField key={field.key} label={field.label} hint={field.hint} htmlFor={`wiz-${field.key}`}>
                  <Input
                    id={`wiz-${field.key}`}
                    type={field.kind === 'password' ? 'password' : 'text'}
                    autoComplete={field.kind === 'password' ? 'new-password' : 'off'}
                    placeholder={field.placeholder}
                    value={values[field.key] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                  />
                </FormField>
              ))}
            </div>
            <div className="integrations-wizard-actions row gap-sm">
              <Button variant="ghost" onClick={() => setStep(1)} disabled={busy}>
                Назад
              </Button>
              <Button onClick={() => void submit()} disabled={busy}>
                {busy ? 'Сохранение…' : 'Создать подключение'}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}