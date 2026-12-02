import { I18nProvider } from './I18nProvider';
import { render, screen } from '@testing-library/react';
import { translate } from './messages';

test('ru and en dictionaries share keys', () => {
  expect(translate('en', 'navHome')).toBe('Home');
  expect(translate('ru', 'navHome')).toBe('Главная');
});

test('cabinet chrome keys exist in both locales', () => {
  expect(translate('ru', 'dashMgrDesk')).toBe('Рабочий стол');
  expect(translate('en', 'dashMgrDesk')).toBe('Desk');
  expect(translate('ru', 'dashAdminTitle')).toBe('Администрирование');
  expect(translate('en', 'openMenu')).toBe('Open menu');
});

test('provider renders children', () => {
  render(
    <I18nProvider>
      <span>ok</span>
    </I18nProvider>,
  );
  expect(screen.getByText('ok')).toBeInTheDocument();
});
