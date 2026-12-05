import { AlertCircle, CheckCircle2, Clock, Search, Wrench, X } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { SiteImage } from '../ui/SiteImage';
import { workImageAt } from '../../content/siteImages';
import {
  inferWorkCategory,
  parseWorkTitle,
  workCategoryLabel,
  workDiagnosticsText,
  type WorkItem,
} from '../../features/public-works/workCase';
import { useDialogA11y } from '../../hooks/useDialogA11y';

function DetailBlock({
  icon,
  title,
  text,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  className: string;
}) {
  return (
    <div className={`fm-works-modal-block ${className}`}>
      {icon}
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}

export function WorkDetailModal({ item, onClose }: { item: WorkItem | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const pressedBackdrop = useRef(false);
  const open = Boolean(item);
  useDialogA11y(open, onClose, dialogRef);

  if (!item) return null;

  const category = inferWorkCategory(item);
  const { vehicle, symptom, year } = parseWorkTitle(item.title);
  const diagnostics = workDiagnosticsText(item);
  const vehicleLine = [vehicle, year && !vehicle.includes(year) ? `год ${year}` : ''].filter(Boolean).join(' · ');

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
        className="fm-works-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="work-modal-title"
        tabIndex={-1}
      >
        <button type="button" className="fm-works-modal-close" onClick={onClose} aria-label="Закрыть">
          <X size={20} />
        </button>

        <div className="fm-works-modal-grid">
          <div className="fm-works-modal-media">
            <SiteImage src={workImageAt(item.imageUrl)} alt="" priority />
            <div className="fm-works-modal-badges">
              <span className="fm-tag">{workCategoryLabel(category)}</span>
              {item.term ? (
                <span className="fm-works-term fm-works-term-inline">
                  <Clock size={13} aria-hidden="true" />
                  {item.term}
                </span>
              ) : null}
            </div>
          </div>

          <div className="fm-works-modal-content">
            <h2 id="work-modal-title">{vehicleLine || item.title}</h2>
            {symptom ? <p className="fm-works-modal-symptom">{symptom}</p> : null}

            {item.price?.trim() || item.term ? (
              <dl className="fm-works-modal-meta">
                {item.term ? (
                  <div>
                    <dt>Срок выполнения</dt>
                    <dd>{item.term}</dd>
                  </div>
                ) : null}
                {item.price?.trim() ? (
                  <div>
                    <dt>Стоимость</dt>
                    <dd>{item.price.trim()}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            <div className="fm-works-modal-blocks">
              {item.problem?.trim() ? (
                <DetailBlock
                  className="fm-works-modal-block-problem"
                  icon={<AlertCircle size={18} aria-hidden="true" />}
                  title="Причина обращения клиента"
                  text={item.problem.trim()}
                />
              ) : null}
              {diagnostics ? (
                <DetailBlock
                  className="fm-works-modal-block-result"
                  icon={<Search size={18} aria-hidden="true" />}
                  title="Результаты диагностики"
                  text={diagnostics}
                />
              ) : null}
              {item.description?.trim() ? (
                <DetailBlock
                  className="fm-works-modal-block-result"
                  icon={<Wrench size={18} aria-hidden="true" />}
                  title="Выполненные работы"
                  text={item.description.trim()}
                />
              ) : null}
              {item.result?.trim() ? (
                <DetailBlock
                  className="fm-works-modal-block-outcome"
                  icon={<CheckCircle2 size={18} aria-hidden="true" />}
                  title="Итог для клиента"
                  text={item.result.trim()}
                />
              ) : null}
            </div>

            <div className="fm-works-modal-actions">
              <Link className="fm-btn fm-btn-primary" to="/booking" onClick={onClose}>
                Записаться в сервис
              </Link>
              <Link className="fm-btn fm-btn-outline" to="/consult" onClick={onClose}>
                ИИ-диагностика
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}