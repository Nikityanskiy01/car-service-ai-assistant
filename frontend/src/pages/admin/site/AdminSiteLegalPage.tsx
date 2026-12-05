import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAdminSiteSettings, patchAdminSiteSettings } from '../../../api/adminSite';
import { SiteLegalDocumentsPanel } from '../../../components/admin/site/SiteLegalDocumentsPanel';
import { FormField } from '../../../components/forms/FormField';
import { PageHeader } from '../../../components/layout/dashboard/PageHeader';
import { Button } from '../../../components/ui/Button';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Input } from '../../../components/ui/Input';
import { Loader } from '../../../components/ui/Loader';
import { Textarea } from '../../../components/ui/Textarea';
import { useProductConfigState } from '../../../config/ProductConfigProvider';
import { usePageMeta } from '../../../hooks/usePageMeta';
import { clearPublicContentCache } from '../../../lib/publicContentCache';
import {
  DEMO_LEGAL_BANNER_TEXT,
  formFromLegal,
  hasDemoLegalIndicators,
  legalFormsEqual,
  toLegalPatchPayload,
  validateLegalForm,
  type SiteLegalForm,
} from '../../../lib/siteLegalForm';
import { toast } from '../../../lib/toast';

export function AdminSiteLegalPage() {
  usePageMeta({
    title: 'Юридические данные',
    description: 'Реквизиты оператора персональных данных для публичных документов и подвала сайта.',
  });

  const { refresh } = useProductConfigState();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<SiteLegalForm | null>(null);
  const [baseline, setBaseline] = useState<SiteLegalForm | null>(null);

  const dirty = useMemo(() => {
    if (!form || !baseline) return false;
    return !legalFormsEqual(form, baseline);
  }, [form, baseline]);

  const validation = useMemo(() => (form ? validateLegalForm(form) : null), [form]);

  const showDemoBanner = useMemo(() => (form ? hasDemoLegalIndicators(form) : false), [form]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminSiteSettings();
      const next = formFromLegal(data.legal);
      setForm(next);
      setBaseline(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  function patchField<K extends keyof SiteLegalForm>(key: K, value: SiteLegalForm[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  }

  async function onSave() {
    if (!form || !validation?.ok) {
      toast.error(validation?.message || 'Проверьте поля формы');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await patchAdminSiteSettings(toLegalPatchPayload(form));
      clearPublicContentCache();
      await refresh();
      const data = await getAdminSiteSettings();
      const next = formFromLegal(data.legal);
      setForm(next);
      setBaseline(next);
      toast.success('Юридические реквизиты сохранены');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Ошибка сохранения';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  function onReset() {
    if (baseline) setForm({ ...baseline });
  }

  if (loading || !form) {
    return <Loader label="Загружаем юридические реквизиты…" />;
  }

  if (error && !baseline) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="stack dashboard-page site-legal-studio">
      <PageHeader
        title="Юридические данные"
        description="Сведения об организации как операторе персональных данных. Используются в подвале сайта, политике ПДн и пользовательском соглашении. Не заменяют публичные контакты из раздела «Оформление»."
      />

      {showDemoBanner ? (
        <p className="site-legal-demo-banner" role="status">
          {DEMO_LEGAL_BANNER_TEXT}
        </p>
      ) : null}

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      <div className="site-legal-layout">
        <div className="site-legal-form-panel">
          <FormField
            label="Полное наименование организации"
            htmlFor="legal-name"
            hint="Оператор ПДн в политике, соглашении и строке реквизитов в подвале"
            error={validation?.fieldErrors.legalName}
          >
            <Input
              value={form.legalName}
              onChange={(e) => patchField('legalName', e.target.value)}
              autoComplete="organization"
            />
          </FormField>

          <div className="site-legal-id-row">
            <FormField
              label="ИНН"
              htmlFor="legal-inn"
              hint="10 цифр (юрлицо) или 12 (ИП)"
              error={validation?.fieldErrors.inn}
            >
              <Input
                value={form.inn}
                onChange={(e) => patchField('inn', e.target.value)}
                inputMode="numeric"
                autoComplete="off"
              />
            </FormField>
            <FormField
              label="ОГРН или ОГРНИП"
              htmlFor="legal-ogrn"
              hint="13 цифр (ООО) или 15 (ИП)"
              error={validation?.fieldErrors.ogrn}
            >
              <Input
                value={form.ogrn}
                onChange={(e) => patchField('ogrn', e.target.value)}
                inputMode="numeric"
                autoComplete="off"
              />
            </FormField>
          </div>
          {validation?.formatHints.inn ? (
            <p className="site-legal-field-hint-warn">{validation.formatHints.inn}</p>
          ) : null}
          {validation?.formatHints.ogrn ? (
            <p className="site-legal-field-hint-warn">{validation.formatHints.ogrn}</p>
          ) : null}

          <FormField
            label="Юридический адрес"
            htmlFor="legal-address"
            hint="Адрес регистрации; фактический адрес сервиса — в «Оформление» → Контакты"
            error={validation?.fieldErrors.legalAddress}
          >
            <Textarea
              id="legal-address"
              rows={2}
              value={form.legalAddress}
              onChange={(e) => patchField('legalAddress', e.target.value)}
            />
          </FormField>

          <FormField
            label="Email для обращений по персональным данным"
            htmlFor="legal-privacy-email"
            hint="Отдельно от email поддержки клиентов (supportEmail)"
            error={validation?.fieldErrors.privacyEmail}
          >
            <Input
              type="email"
              value={form.privacyEmail}
              onChange={(e) => patchField('privacyEmail', e.target.value)}
              autoComplete="off"
            />
          </FormField>

          <p className="site-legal-cross-note" role="note">
            Название бренда (<code>productName</code>), телефон и почта для клиентов настраиваются в «Оформлении». Здесь —
            только юридическое наименование и контакт субъекта ПДн.
          </p>
        </div>

        <SiteLegalDocumentsPanel />
      </div>

      <footer className="site-legal-savebar">
        <p className="site-legal-save-hint" aria-live="polite">
          {dirty ? 'Есть несохранённые изменения' : 'Все изменения сохранены'}
          {dirty && !validation?.ok ? ` · ${validation?.message}` : ''}
        </p>
        <div className="site-legal-save-actions">
          <Button type="button" variant="secondary" onClick={onReset} disabled={!dirty || saving}>
            Отменить изменения
          </Button>
          <Button type="button" onClick={() => void onSave()} disabled={!dirty || saving || !validation?.ok}>
            {saving ? 'Сохраняем…' : 'Сохранить изменения'}
          </Button>
        </div>
      </footer>
    </div>
  );
}