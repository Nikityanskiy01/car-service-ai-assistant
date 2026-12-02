import { locales } from '../../i18n/messages';
import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../lib/utils';

export function LocaleSwitcher({
  variant = 'cabinet',
  className,
}: {
  variant?: 'cabinet' | 'site';
  className?: string;
}) {
  const { t, locale, setLocale } = useI18n();
  const site = variant === 'site';

  return (
    <div
      className={cn(site ? 'fm-header-lang' : 'locale-switcher', className)}
      role="group"
      aria-label={t('langSwitcher')}
    >
      {locales.map((code) => (
        <button
          key={code}
          type="button"
          className={cn(site ? 'fm-btn fm-btn-ghost' : 'locale-switcher-btn', locale === code && 'is-active')}
          aria-pressed={locale === code}
          onClick={() => setLocale(code)}
        >
          {t(code === 'ru' ? 'langRu' : 'langEn')}
        </button>
      ))}
    </div>
  );
}
