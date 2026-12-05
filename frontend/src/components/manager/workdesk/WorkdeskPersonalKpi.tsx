import { Briefcase, CheckCircle2, ClipboardList, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type Card = {
  id: string;
  label: string;
  hint: string;
  value: number;
  icon: ReactNode;
  accent?: boolean;
  to?: string;
};

type Props = {
  assigned: number;
  inProgressMine: number;
  startedToday: number;
  completedToday: number;
  requestsPath: string;
};

export function WorkdeskPersonalKpi({
  assigned,
  inProgressMine,
  startedToday,
  completedToday,
  requestsPath,
}: Props) {
  const cards: Card[] = [
    {
      id: 'assigned',
      label: 'Назначено мне',
      hint: 'Открытые заявки, где вы указаны ответственным',
      value: assigned,
      icon: <ClipboardList size={18} strokeWidth={1.75} aria-hidden />,
      accent: true,
      to: `${requestsPath}?scope=mine`,
    },
    {
      id: 'in-progress',
      label: 'В работе у меня',
      hint: 'Заявки в статусе «В работе» на вас',
      value: inProgressMine,
      icon: <Wrench size={18} strokeWidth={1.75} aria-hidden />,
      to: `${requestsPath}?scope=mine&status=IN_PROGRESS`,
    },
    {
      id: 'started',
      label: 'Начато сегодня',
      hint: 'Сколько раз сегодня вы перевели заявку в «В работе»',
      value: startedToday,
      icon: <Briefcase size={18} strokeWidth={1.75} aria-hidden />,
    },
    {
      id: 'completed',
      label: 'Завершено сегодня',
      hint: 'Заявки, которые вы завершили сегодня',
      value: completedToday,
      icon: <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden />,
    },
  ];

  return (
    <div className="desk-personal-kpi" role="list">
      {cards.map((card) => {
        const body = (
          <>
            <span className="desk-personal-kpi-icon">{card.icon}</span>
            <span className="desk-personal-kpi-label">{card.label}</span>
            <strong className="desk-personal-kpi-value">{card.value}</strong>
          </>
        );
        const className = [
          'desk-personal-kpi-card',
          card.accent ? 'is-accent' : '',
          card.value === 0 ? 'is-zero' : '',
          card.to ? 'is-clickable' : '',
        ]
          .filter(Boolean)
          .join(' ');

        const aria = `${card.label}: ${card.value}`;

        return card.to ? (
          <Link
            key={card.id}
            to={card.to}
            className={className}
            role="listitem"
            title={card.hint}
            aria-label={aria}
          >
            {body}
          </Link>
        ) : (
          <div key={card.id} className={className} role="listitem" title={card.hint} aria-label={aria}>
            {body}
          </div>
        );
      })}
    </div>
  );
}