import { ArrowRight, Clock, Sparkles } from 'lucide-react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { SiteImage } from '../ui/SiteImage';
import { getCategoryMeta } from '../../features/services/categoryConfig';
import type { ServiceItem } from '../../features/services/types';
import { estimateDuration, isFeaturedService, resolveServiceImage } from '../../features/services/utils';

interface ServiceCardProps {
  item: ServiceItem;
  variant?: 'default' | 'compact' | 'featured';
  index?: number;
  onOpen?: (item: ServiceItem) => void;
}

export function ServiceCard({ item, variant = 'default', index = 0, onOpen }: ServiceCardProps) {
  const meta = getCategoryMeta(item.category);
  const Icon = meta.icon;
  const featured = isFeaturedService(item);
  const image = resolveServiceImage(item);
  const duration = estimateDuration(item.category);
  const interactive = Boolean(onOpen);

  const cardClass = [
    'fm-svc-card',
    variant === 'featured' ? 'fm-svc-card--featured' : '',
    variant === 'compact' ? 'fm-svc-card--compact' : '',
    featured ? 'fm-svc-card--ai' : '',
    interactive ? 'fm-svc-card--interactive' : '',
  ]
    .filter(Boolean)
    .join(' ');

  function openDetails() {
    onOpen?.(item);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!onOpen) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openDetails();
    }
  }

  return (
    <article
      className={cardClass}
      style={{ '--svc-accent': meta.accent, '--svc-delay': `${index * 60}ms` } as CSSProperties}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Услуга: ${item.title}` : undefined}
      onClick={interactive ? openDetails : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
    >
      <div className="fm-svc-card__media">
        <SiteImage src={image} alt={item.title} />
        <span className="fm-svc-card__icon" aria-hidden="true">
          <Icon size={18} />
        </span>
        {featured ? (
          <span className="fm-svc-card__badge">
            <Sparkles size={12} aria-hidden="true" />
            Популярно
          </span>
        ) : null}
      </div>

      <div className="fm-svc-card__body">
        <div className="fm-svc-card__top">
          {item.category ? <span className="fm-tag">{item.category}</span> : null}
          <span className="fm-svc-card__time">
            <Clock size={13} aria-hidden="true" />
            {duration}
          </span>
        </div>

        <h3 className="fm-svc-card__title">{item.title}</h3>
        <p className="fm-svc-card__desc">{item.description || 'Описание уточняется у мастера.'}</p>

        <div className="fm-svc-card__footer">
          <span className="fm-price">{item.price || 'Стоимость по осмотру'}</span>
          {interactive ? (
            <span className="fm-svc-card__more">
              Подробнее
              <ArrowRight size={14} aria-hidden="true" />
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}