import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { FormField } from '../../forms/FormField';
import {
  DEFAULT_APPEARANCE_THEME,
  SITE_COLOR_PRESETS,
  normalizeHex,
  type SiteAppearanceForm,
  appearanceContrastWarning,
} from '../../../lib/siteAppearanceForm';
import { useState } from 'react';

const COLOR_HELP: Record<keyof SiteAppearanceForm['theme'], { label: string; hint: string }> = {
  primary: {
    label: 'Основной цвет',
    hint: 'Кнопки CTA, акценты публичного сайта (--fm-orange), выделения в CRM через --brand-primary.',
  },
  secondary: {
    label: 'Дополнительный цвет',
    hint: 'Тёмные плоскости, вторичные кнопки и градиенты (base-forms, карточки).',
  },
  accent: {
    label: 'Акцентный цвет',
    hint: 'Горячие акценты сайта (--fm-orange-hot), meta theme-color в тёмной теме.',
  },
};

type Props = {
  theme: SiteAppearanceForm['theme'];
  onChange: (theme: SiteAppearanceForm['theme']) => void;
};

export function SiteAppearanceColorEditor({ theme, onChange }: Props) {
  const [resetOpen, setResetOpen] = useState(false);
  const contrast = appearanceContrastWarning(theme);

  function setColor(key: keyof SiteAppearanceForm['theme'], value: string) {
    onChange({ ...theme, [key]: value });
  }

  function commitHex(key: keyof SiteAppearanceForm['theme'], raw: string) {
    const norm = normalizeHex(raw);
    if (norm) onChange({ ...theme, [key]: norm });
    else onChange({ ...theme, [key]: raw });
  }

  return (
    <div className="site-appearance-colors">
      <div className="site-appearance-presets">
        <p className="site-appearance-presets-label">Быстрые палитры</p>
        <div className="site-appearance-presets-row">
          {SITE_COLOR_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              variant="secondary"
              onClick={() => onChange({ ...preset.theme })}
            >
              {preset.label}
            </Button>
          ))}
        </div>
        <p className="form-hint">Палитра подставляется в форму. Сохранение — отдельной кнопкой внизу страницы.</p>
      </div>

      {(Object.keys(COLOR_HELP) as Array<keyof SiteAppearanceForm['theme']>).map((key) => {
        const { label, hint } = COLOR_HELP[key];
        const hex = theme[key];
        const swatchOk = Boolean(normalizeHex(hex));
        return (
          <FormField key={key} label={label} htmlFor={`site-color-${key}`} hint={hint}>
            <div className="site-appearance-color-row">
              <span
                className={`site-appearance-swatch${swatchOk ? '' : ' site-appearance-swatch--invalid'}`}
                style={{ background: swatchOk ? hex : 'transparent' }}
                aria-hidden
              />
              <input
                type="color"
                className="site-appearance-color-input"
                value={normalizeHex(hex) || '#000000'}
                onChange={(e) => setColor(key, e.target.value.toUpperCase())}
                aria-label={`${label}, выбор цвета`}
              />
              <Input
                id={`site-color-${key}`}
                value={hex}
                onChange={(e) => setColor(key, e.target.value)}
                onBlur={(e) => commitHex(key, e.target.value)}
                spellCheck={false}
                autoCapitalize="off"
                placeholder="#EA580C"
              />
            </div>
          </FormField>
        );
      })}

      {contrast ? (
        <p className="site-appearance-contrast-warn" role="note">
          {contrast.text}
        </p>
      ) : null}

      <Button type="button" variant="ghost" onClick={() => setResetOpen(true)}>
        Восстановить цвета по умолчанию
      </Button>

      <ConfirmDialog
        open={resetOpen}
        title="Восстановить стандартные цвета?"
        text="Три поля палитры будут заменены на значения по умолчанию. Изменения применятся после сохранения страницы."
        confirmLabel="Восстановить"
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          onChange({ ...DEFAULT_APPEARANCE_THEME });
          setResetOpen(false);
        }}
      />
    </div>
  );
}