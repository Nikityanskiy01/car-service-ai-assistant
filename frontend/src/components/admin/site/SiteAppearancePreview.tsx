import { Wrench } from 'lucide-react';
import type { SiteAppearanceForm } from '../../../lib/siteAppearanceForm';
import { contrastRatio } from '../../../lib/siteAppearanceForm';

type Props = {
  form: SiteAppearanceForm;
  previewTheme: 'light' | 'dark';
};

export function SiteAppearancePreview({ form, previewTheme }: Props) {
  const primary = form.theme.primary;
  const secondary = form.theme.secondary;
  const accent = form.theme.accent;
  const lowContrastBtn = contrastRatio(primary, '#FFFFFF') < 4.5;

  const cssVars = {
    '--brand-primary': primary,
    '--brand-secondary': secondary,
    '--brand-accent': accent,
    '--fm-orange': primary,
    '--fm-orange-hot': accent,
  } as React.CSSProperties;

  return (
    <div
      className="site-appearance-preview-shell fm-shell"
      data-theme={previewTheme}
      style={cssVars}
      aria-label="Предпросмотр публичного сайта"
    >
      <header className="fm-header site-appearance-preview-header">
        <div className="fm-header-inner">
          <div className="fm-logo">
            <span className="fm-logo-icon" aria-hidden>
              <Wrench size={18} />
            </span>
            <span className="fm-logo-text">{form.shortName || 'Название'}</span>
          </div>
          <nav className="fm-nav site-appearance-preview-nav" aria-hidden>
            <span className="is-active">Главная</span>
            <span>Услуги</span>
            <span>Запись</span>
          </nav>
        </div>
      </header>

      <div className="site-appearance-preview-main">
        <section className="site-appearance-preview-hero">
          <p className="fm-brand-hero site-appearance-preview-title">
            {form.productName || 'Название автосервиса'}
          </p>
          <p className="site-appearance-preview-desc">{form.description || 'Описание сервиса'}</p>
          <div className="site-appearance-preview-actions">
            <button
              type="button"
              className="btn btn-primary site-appearance-preview-btn-primary"
              style={{ background: primary, borderColor: primary }}
            >
              ИИ-диагностика
            </button>
            <button type="button" className="btn btn-secondary">
              Записаться
            </button>
          </div>
          {lowContrastBtn ? (
            <p className="site-appearance-preview-contrast-inline" role="note">
              Низкий контраст основной кнопки
            </p>
          ) : null}
        </section>

        <article className="site-appearance-preview-card">
          <p className="site-appearance-preview-card-kicker">Пример услуги</p>
          <h3 className="site-appearance-preview-card-title">Диагностика подвески</h3>
          <p className="site-appearance-preview-card-text">
            Осмотр узлов, замер люфтов, рекомендации по ремонту.
          </p>
          <span className="site-appearance-preview-card-price" style={{ color: accent }}>
            от 2 500 ₽
          </span>
        </article>

        <p className="site-appearance-preview-foot">
          Ассистент: <strong>{form.assistantName || 'ИИ-ассистент'}</strong>
          {form.footerCaption ? ` · ${form.footerCaption}` : null}
        </p>
      </div>
    </div>
  );
}