import { fireEvent, render, screen } from '@testing-library/react';
import { I18nProvider } from '../../i18n/I18nProvider';
import { LocaleSwitcher } from './LocaleSwitcher';

beforeEach(() => {
  localStorage.removeItem('car-service-locale');
  document.documentElement.lang = 'ru';
});

test('cabinet locale switcher toggles ru and en', () => {
  render(
    <I18nProvider>
      <LocaleSwitcher />
    </I18nProvider>,
  );

  const group = screen.getByRole('group', { name: 'Язык' });
  const ru = screen.getByRole('button', { name: 'RU' });
  const en = screen.getByRole('button', { name: 'EN' });

  expect(group).toBeInTheDocument();
  expect(ru).toHaveAttribute('aria-pressed', 'true');
  expect(en).toHaveAttribute('aria-pressed', 'false');

  fireEvent.click(en);

  expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'RU' })).toHaveAttribute('aria-pressed', 'false');
});
