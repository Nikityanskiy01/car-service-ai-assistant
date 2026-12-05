import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';

/** Синхронизировано с hardcoded датами в публичных компонентах (тексты не в CMS). */
const DOCUMENTS = [
  {
    id: 'privacy',
    title: 'Политика обработки персональных данных',
    description:
      'Шаблон по 152-ФЗ. Текст в коде; реквизиты оператора, контакты и название сайта подставляются из site-settings.',
    to: '/privacy',
    meta: 'Версия согласия: 2026-08-15 · опубликовано 15.08.2026',
  },
  {
    id: 'terms',
    title: 'Пользовательское соглашение',
    description:
      'Условия использования сервисов сайта. Текст статический; в документе — legal.*, supportEmail, productName.',
    to: '/terms',
    meta: 'Опубликовано 29.07.2026',
  },
] as const;

export function SiteLegalDocumentsPanel() {
  return (
    <aside className="site-legal-docs" aria-labelledby="site-legal-docs-title">
      <h2 id="site-legal-docs-title" className="site-legal-docs-title">
        Юридические документы
      </h2>
      <p className="site-legal-docs-intro">
        В этом разделе редактируются только реквизиты организации. Тексты политики и соглашения заданы в компонентах{' '}
        <code>PrivacyPage</code> и <code>TermsPage</code> и не меняются из админки.
      </p>
      <ul className="site-legal-docs-list">
        {DOCUMENTS.map((doc) => (
          <li key={doc.id} className="site-legal-doc-card">
            <h3 className="site-legal-doc-name">{doc.title}</h3>
            <p className="site-legal-doc-desc">{doc.description}</p>
            {doc.meta ? <p className="site-legal-doc-meta">{doc.meta}</p> : null}
            <Link to={doc.to} className="site-legal-doc-link" target="_blank" rel="noreferrer">
              Открыть документ
              <ExternalLink size={14} aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <p className="site-legal-docs-foot">
        В подвале сайта — ссылки на оба документа. Чекбоксы согласия в формах ведут на те же маршруты.
      </p>
    </aside>
  );
}