import { ArrowRight } from 'lucide-react';
import { SiteImage } from '../ui/SiteImage';
import { workImageAt } from '../../content/siteImages';
import { parseWorkTitle, type WorkItem } from '../../features/public-works/workCase';

export function HomeWorkCaseCard({
  item,
  onOpen,
}: {
  item: WorkItem;
  onOpen: (item: WorkItem) => void;
}) {
  const { vehicle } = parseWorkTitle(item.title);
  const meta = [item.problem, item.term].filter(Boolean).join(' · ') || 'Кейс из сервиса';

  return (
    <article
      className="fm-work-card fm-work-card--interactive"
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
      <SiteImage src={workImageAt(item.imageUrl)} alt="" />
      <div className="fm-work-body">
        <p>{vehicle || item.title}</p>
        <span>{meta}</span>
        <span className="fm-work-more">
          Подробнее
          <ArrowRight size={14} aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}