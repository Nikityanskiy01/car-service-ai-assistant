import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getAdminSiteSettings, patchAdminSiteSettings } from '../../../api/adminSite';
import { SiteAppearanceColorEditor } from '../../../components/admin/site/SiteAppearanceColorEditor';
import { SiteAppearancePreview } from '../../../components/admin/site/SiteAppearancePreview';
import { FormField } from '../../../components/forms/FormField';
import { PageHeader } from '../../../components/layout/dashboard/PageHeader';
import { Button } from '../../../components/ui/Button';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Input } from '../../../components/ui/Input';
import { Loader } from '../../../components/ui/Loader';
import { Tabs } from '../../../components/ui/Tabs';
import { Textarea } from '../../../components/ui/Textarea';
import { useProductConfigState } from '../../../config/ProductConfigProvider';
import { usePageMeta } from '../../../hooks/usePageMeta';
import {
  appearanceFormsEqual,
  formFromSiteSettings,
  normalizeHex,
  toPatchPayload,
  validateAppearanceForm,
  type SiteAppearanceForm,
} from '../../../lib/siteAppearanceForm';
import { clearPublicContentCache } from '../../../lib/publicContentCache';
import { toast } from '../../../lib/toast';

type TabId = 'brand' | 'contacts' | 'appearance' | 'ops';

const TABS = [
  { id: 'brand', label: 'Бренд' },
  { id: 'contacts', label: 'Контакты' },
  { id: 'appearance', label: 'Внешний вид' },
  { id: 'ops', label: 'Работа сервиса' },
] as const;

function isHttpUrl(value: string) {
  const t = value.trim();
  if (!t) return false;
  try {
    const u = new URL(t);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function AdminSiteAppearancePage() {
  usePageMeta({
    title: 'Оформление',
    description: 'Бренд, контакты и цвета публичного сайта; операционные параметры CRM.',
  });

  const { refresh } = useProductConfigState();
  const [tab, setTab] = useState<TabId>('brand');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<SiteAppearanceForm | null>(null);
  const [baseline, setBaseline] = useState<SiteAppearanceForm | null>(null);
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('dark');

  const dirty = useMemo(() => {
    if (!form || !baseline) return false;
    return !appearanceFormsEqual(form, baseline);
  }, [form, baseline]);

  const validation = useMemo(() => (form ? validateAppearanceForm(form) : null), [form]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminSiteSettings();
      const next = formFromSiteSettings(data);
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

  async function onSave() {
    if (!form || !validation?.ok) {
      toast.error(validation?.message || 'Проверьте поля формы');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = toPatchPayload(form);
      for (const k of ['primary', 'secondary', 'accent'] as const) {
        const norm = normalizeHex(payload.theme![k] || '');
        if (!norm) throw new Error('Некорректные цвета палитры');
        payload.theme![k] = norm;
      }
      await patchAdminSiteSettings(payload);
      clearPublicContentCache();
      await refresh();
      const data = await getAdminSiteSettings();
      const next = formFromSiteSettings(data);
      setForm(next);
      setBaseline(next);
      toast.success('Настройки сохранены');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Ошибка сохранения';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  function onReset() {
    if (baseline) setForm({ ...baseline, theme: { ...baseline.theme } });
  }

  const mapHref = form?.mapUrl?.trim();

  if (loading || !form) {
    return <Loader label="Загружаем настройки оформления…" />;
  }

  if (error && !baseline) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }

  return (
    <div className="stack dashboard-page site-appearance-studio">
      <PageHeader
        title="Оформление"
        description="Название, контакты и цвета бренда для публичного сайта и кабинетов. Изменения применяются без пересборки — через API site-settings."
        actions={
          <Link to="/" className="btn btn-secondary site-appearance-open-site" target="_blank" rel="noreferrer">
            Открыть сайт
            <ExternalLink size={16} aria-hidden />
          </Link>
        }
      />

      <Tabs className="site-appearance-tabs" items={[...TABS]} value={tab} onChange={(id) => setTab(id as TabId)} />

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      <div className="site-appearance-panel">
        {tab === 'brand' ? (
          <div className="site-appearance-fields" role="tabpanel">
            <FormField label="Название автосервиса" htmlFor="site-brand-name" hint="Шапка, подвал, SEO, боковые меню кабинетов">
              <Input
                id="site-brand-name"
                value={form.productName}
                onChange={(e) => setForm((f) => ({ ...f!, productName: e.target.value }))}
              />
            </FormField>
            <FormField label="Краткое название" htmlFor="site-brand-short" hint="Текст рядом с логотипом на публичном сайте, копирайт">
              <Input
                id="site-brand-short"
                value={form.shortName}
                onChange={(e) => setForm((f) => ({ ...f!, shortName: e.target.value }))}
              />
            </FormField>
            <FormField label="Описание автосервиса" htmlFor="site-brand-desc" hint="Подвал сайта, meta description на главной">
              <Textarea
                id="site-brand-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f!, description: e.target.value }))}
              />
            </FormField>
            <FormField
              label="Имя ИИ-ассистента"
              htmlFor="site-brand-assistant"
              hint="Подпись в UI консультации и на главной; не меняет системные промпты backend"
            >
              <Input
                id="site-brand-assistant"
                value={form.assistantName}
                onChange={(e) => setForm((f) => ({ ...f!, assistantName: e.target.value }))}
              />
            </FormField>
            <FormField
              label="Дополнительный текст в подвале"
              htmlFor="site-brand-footer"
              hint="Короткий слоган (footerCaption), не юридический текст"
            >
              <Textarea
                id="site-brand-footer"
                rows={2}
                value={form.footerCaption}
                onChange={(e) => setForm((f) => ({ ...f!, footerCaption: e.target.value }))}
              />
            </FormField>
            <FormField
              label="URL логотипа"
              htmlFor="site-brand-logo"
              hint="Сохраняется в БД; шапка сайта пока не подставляет logoUrl"
            >
              <Input
                id="site-brand-logo"
                value={form.logoUrl}
                onChange={(e) => setForm((f) => ({ ...f!, logoUrl: e.target.value }))}
                placeholder="https://…"
              />
            </FormField>
            <p className="form-hint site-appearance-debt">
              Favicon и соц. превью заданы статически в <code>index.html</code> и PWA-manifest.
            </p>
          </div>
        ) : null}

        {tab === 'contacts' ? (
          <div className="site-appearance-fields" role="tabpanel">
            <FormField label="Телефон" htmlFor="site-contact-phone" hint="Подвал, главная, страница «О сервисе»">
              <Input
                id="site-contact-phone"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f!, phone: e.target.value }))}
                placeholder="+7 …"
              />
            </FormField>
            <FormField label="Email для клиентов" htmlFor="site-contact-email" hint="Подвал сайта (mailto)">
              <Input
                id="site-contact-email"
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm((f) => ({ ...f!, supportEmail: e.target.value }))}
              />
            </FormField>
            <FormField label="Адрес" htmlFor="site-contact-address" hint="Контакты на главной и в подвале">
              <Input
                id="site-contact-address"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f!, address: e.target.value }))}
              />
            </FormField>
            <FormField
              label="Режим работы"
              htmlFor="site-contact-hours"
              hint="Строка текста; на сайте используется это поле, а не SiteContentBlock contacts.hours"
            >
              <Input
                id="site-contact-hours"
                value={form.workingHours}
                onChange={(e) => setForm((f) => ({ ...f!, workingHours: e.target.value }))}
              />
            </FormField>
            <FormField label="Ссылка на карту" htmlFor="site-contact-map" hint="Ссылка с главной на карту">
              <Input
                id="site-contact-map"
                value={form.mapUrl}
                onChange={(e) => setForm((f) => ({ ...f!, mapUrl: e.target.value }))}
                placeholder="https://yandex.ru/maps/…"
              />
            </FormField>
            {mapHref && isHttpUrl(mapHref) ? (
              <a className="site-appearance-map-link" href={mapHref} target="_blank" rel="noreferrer">
                Открыть карту <ExternalLink size={14} aria-hidden />
              </a>
            ) : null}
            <p className="form-hint">
              Реквизиты ООО/ИП — в разделе «Юридические данные» (поле legal в site-settings).
            </p>
          </div>
        ) : null}

        {tab === 'appearance' ? (
          <div className="site-appearance-appearance-layout" role="tabpanel">
            <div className="site-appearance-colors-col">
              <SiteAppearanceColorEditor
                theme={form.theme}
                onChange={(theme) => setForm((f) => (f ? { ...f, theme } : f))}
              />
            </div>
            <div className="site-appearance-preview-col">
              <div className="site-appearance-preview-toolbar">
                <span className="site-appearance-preview-label">Предпросмотр сайта</span>
                <div className="site-appearance-preview-theme-toggle" role="group" aria-label="Тема предпросмотра">
                  <Button
                    type="button"
                    variant={previewTheme === 'light' ? 'primary' : 'secondary'}
                    onClick={() => setPreviewTheme('light')}
                  >
                    Светлая
                  </Button>
                  <Button
                    type="button"
                    variant={previewTheme === 'dark' ? 'primary' : 'secondary'}
                    onClick={() => setPreviewTheme('dark')}
                  >
                    Тёмная
                  </Button>
                </div>
              </div>
              <SiteAppearancePreview form={form} previewTheme={previewTheme} />
              <p className="form-hint">
                Несохранённые цвета видны только здесь. После сохранения ThemeProvider обновит --brand-* на всём приложении,
                включая CRM.
              </p>
            </div>
          </div>
        ) : null}

        {tab === 'ops' ? (
          <div className="site-appearance-fields" role="tabpanel">
            <FormField
              label="Порог ожидания ответа"
              htmlFor="site-ops-sla"
              hint="Минуты без firstResponseAt для NEW/IN_PROGRESS: очередь менеджера, палитра команд, SLA jobs"
            >
              <NumberField
                id="site-ops-sla"
                value={form.slaMinutes}
                min={5}
                max={120}
                unit="мин"
                onChange={(n) => setForm((f) => ({ ...f!, slaMinutes: n }))}
              />
            </FormField>
            <FormField
              label="Рабочих постов в сервисе"
              htmlFor="site-ops-bays"
              hint="Лимит одновременных записей на интервал ±30 мин (assertSlotAvailable)"
            >
              <NumberField
                id="site-ops-bays"
                value={form.serviceBays}
                min={1}
                max={12}
                unit="постов"
                onChange={(n) => setForm((f) => ({ ...f!, serviceBays: n }))}
              />
            </FormField>
            <p className="site-appearance-ops-note" role="note">
              Посты ограничивают слоты записи (HTTP 409 SLOT_FULL). SLA не меняет расписание, только подсветку просроченных
              заявок.
            </p>
          </div>
        ) : null}
      </div>

      <footer className="site-appearance-savebar">
        <p className="site-appearance-save-hint" aria-live="polite">
          {dirty ? 'Есть несохранённые изменения' : 'Все изменения сохранены'}
          {dirty && !validation?.ok ? ` · ${validation?.message}` : ''}
        </p>
        <div className="site-appearance-save-actions">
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

function NumberField({
  id,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="site-appearance-number-row">
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(Math.round(n));
        }}
      />
      <span className="site-appearance-number-unit">{unit}</span>
    </div>
  );
}