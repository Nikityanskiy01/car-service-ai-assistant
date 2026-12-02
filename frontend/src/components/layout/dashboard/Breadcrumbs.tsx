import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nProvider';

export type BreadcrumbItem = {
  label: string;
  to?: string;
};

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const { t } = useI18n();
  if (!items.length) return null;
  return (
    <nav className="breadcrumbs" aria-label={t('breadcrumbsNav')}>
      <ol>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`}>
              {item.to && !isLast ? (
                <Link to={item.to}>{item.label}</Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined}>{item.label}</span>
              )}
              {!isLast && (
                <ChevronRight size={14} aria-hidden className="breadcrumb-sep" />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
