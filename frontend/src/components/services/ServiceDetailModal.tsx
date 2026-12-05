import { Banknote, Clock, MessageSquare, X } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { SiteImage } from '../ui/SiteImage';
import { getCategoryMeta } from '../../features/services/categoryConfig';
import { prefillService } from '../../features/services/prefill';
import type { ServiceItem } from '../../features/services/types';
import { estimateDuration, isFeaturedService, resolveServiceImage } from '../../features/services/utils';
import { useDialogA11y } from '../../hooks/useDialogA11y';

export function ServiceDetailModal({ item, onClose }: { item: ServiceItem | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const pressedBackdrop = useRef(false);
  const open = Boolean(item);
  useDialogA11y(open, onClose, dialogRef);

  if (!item) return null;
  const service = item;

  const featured = isFeaturedService(service);
  const meta = getCategoryMeta(service.category);
  const Icon = meta.icon;
  const image = resolveServiceImage(service);
  const duration = estimateDuration(service.category);
  const description = service.description?.trim() || 'Описание уточняется у мастера при записи.';
  const priceLabel = service.price?.trim() || null;

  function book() {
    if (!featured) prefillService(service);
    onClose();
  }

  return (
    <div
      className="fm-works-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onMouseUp={(event) => {
        if (pressedBackdrop.current && event.target === event.currentTarget) onClose();
        pressedBackdrop.current = false;
      }}
    >
      <div
        ref={dialogRef}
        className="fm-works-modal fm-svc-detail-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="service-modal-title"
        tabIndex={-1}
      >
        <button type="button" className="fm-works-modal-close" onClick={onClose} aria-label="Закрыть">
          <X size={20} />
        </button>

        <div className="fm-works-modal-grid">
          <div className="fm-works-modal-media">
            <SiteImage src={image} alt="" priority />
            <div className="fm-works-modal-badges">
              {service.category ? <span className="fm-tag">{service.category}</span> : null}
              <span className="fm-works-term fm-works-term-inline">
                <Clock size={13} aria-hidden="true" />
                {duration}
              </span>
            </div>
          </div>

          <div className="fm-works-modal-content">
            <p className="fm-svc-detail-modal__icon" aria-hidden="true">
              <Icon size={18} />
            </p>
            <h2 id="service-modal-title">{service.title}</h2>

            <dl className="fm-works-modal-meta">
              <div>
                <dt>Ориентировочный срок</dt>
                <dd>{duration}</dd>
              </div>
              {priceLabel ? (
                <div>
                  <dt>Стоимость</dt>
                  <dd>{priceLabel}</dd>
                </div>
              ) : null}
            </dl>

            <div className="fm-works-modal-blocks">
              <div className="fm-works-modal-block fm-works-modal-block-result">
                <MessageSquare size={18} aria-hidden="true" />
                <div>
                  <strong>Описание и состав работ</strong>
                  <p>{description}</p>
                </div>
              </div>
              {priceLabel ? (
                <div className="fm-works-modal-block fm-works-modal-block-price">
                  <Banknote size={18} aria-hidden="true" />
                  <div>
                    <strong>Стоимость</strong>
                    <p>{priceLabel}</p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="fm-works-modal-actions">
              {featured ? (
                <Link className="fm-btn fm-btn-primary" to="/consult" onClick={onClose}>
                  Начать ИИ-консультацию
                </Link>
              ) : (
                <Link className="fm-btn fm-btn-primary" to="/booking" onClick={book}>
                  Записаться в сервис
                </Link>
              )}
              {!featured ? (
                <Link className="fm-btn fm-btn-outline" to="/consult" onClick={onClose}>
                  Сначала ИИ-диагностика
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}