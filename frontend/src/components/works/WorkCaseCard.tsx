import { ArrowRight, Clock } from 'lucide-react';
import { SiteImage } from '../ui/SiteImage';
import { workImageAt } from '../../content/siteImages';
import {
  inferWorkCategory,
  parseWorkTitle,
  workCategoryLabel,
  type WorkItem,
} from '../../features/public-works/workCase';

export function WorkCaseCard({
  item,
  onOpen,
}: {
  item: WorkItem;
  onOpen: (item: WorkItem) => void;
}) {
  const category = inferWorkCategory(item);
  const { vehicle, symptom } = parseWorkTitle(item.title);
  const excerpt = item.problem || item.description || '';

  return (
    <article
      className="fm-works-card"
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`Кейс: ${item.title}`}
    >
      <div className="fm-works-card-media">
        <SiteImage src={workImageAt(item.imageUrl)} alt="" />
        <div className="fm-works-card-overlay" aria-hidden="true" />
        <span className="fm-tag">{workCategoryLabel(category)}</span>
      </div>

      <div className="fm-works-card-body">
        <div className="fm-works-card-head">
          <h3>{vehicle}</h3>
          {symptom ? <p className="fm-works-symptom">{symptom}</p> : null}
        </div>

        {excerpt ? <p className="fm-works-excerpt">{excerpt}</p> : null}

        <footer className="fm-works-card-foot">
          {item.term ? (
            <span className="fm-works-term-chip">
              <Clock size={13} aria-hidden="true" />
              {item.term}
            </span>
          ) : (
            <span />
          )}
          <span className="fm-works-more">
            Подробнее
            <ArrowRight size={14} aria-hidden="true" />
          </span>
        </footer>
      </div>
    </article>
  );
}