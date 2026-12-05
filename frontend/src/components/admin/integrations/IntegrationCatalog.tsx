import { ArrowRight } from 'lucide-react';
import { INTEGRATION_PROVIDER_LABELS } from '../../../lib/labels';
import {
  filterCatalogByCategory,
  INTEGRATION_CATEGORY_LABELS,
  type IntegrationCatalogCategory,
} from '../../../lib/integrationsUi';
import type { IntegrationProvider } from '../../../types/integration';
import { IntegrationProviderMark } from './IntegrationProviderMark';

type Props = {
  category: IntegrationCatalogCategory;
  onCategoryChange: (c: IntegrationCatalogCategory) => void;
  onConfigure: (provider: IntegrationProvider) => void;
};

const CATEGORY_ORDER = Object.keys(INTEGRATION_CATEGORY_LABELS) as IntegrationCatalogCategory[];

export function IntegrationCatalog({ category, onCategoryChange, onConfigure }: Props) {
  const items = filterCatalogByCategory(category);

  return (
    <section className="integrations-catalog-section" aria-labelledby="integrations-catalog-heading">
      <header className="integrations-catalog-intro">
        <div>
          <h2 id="integrations-catalog-heading">Каталог интеграций</h2>
          <p className="integrations-catalog-lead">
            Выберите внешнюю систему и настройте исходящую передачу заявок. Двусторонняя синхронизация в
            проекте не реализована.
          </p>
        </div>
      </header>

      <div
        className="integrations-catalog-tabs"
        role="tablist"
        aria-label="Категории интеграций"
      >
        {CATEGORY_ORDER.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={category === key}
            className={`integrations-catalog-tab${category === key ? ' is-active' : ''}`}
            onClick={() => onCategoryChange(key)}
          >
            {INTEGRATION_CATEGORY_LABELS[key]}
          </button>
        ))}
      </div>

      <div className="integrations-catalog-grid">
        {items.map((entry) => (
          <article key={entry.provider} className="integrations-catalog-card">
            <div className="integrations-catalog-card-top">
              <IntegrationProviderMark provider={entry.provider} size="lg" />
              <div className="integrations-catalog-card-titles">
                <h3>{INTEGRATION_PROVIDER_LABELS[entry.provider]}</h3>
                <p className="integrations-catalog-card-category">
                  {INTEGRATION_CATEGORY_LABELS[entry.category]}
                </p>
              </div>
            </div>
            <p className="integrations-catalog-card-desc">{entry.description}</p>
            <div className="integrations-catalog-card-footer">
              <button
                type="button"
                className="integrations-catalog-setup"
                onClick={() => onConfigure(entry.provider)}
              >
                <span>Настроить</span>
                <ArrowRight size={18} aria-hidden />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}