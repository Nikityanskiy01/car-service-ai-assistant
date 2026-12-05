import type { ManagerKpi } from '../../api/dashboard';

type Props = {
  kpi: ManagerKpi;
};

export function ServiceMetricsChart({ kpi }: Props) {
  const { funnel, periodDays, personal } = kpi;
  const max = Math.max(...funnel.steps.map((step) => step.count), 1);

  return (
    <div className="desk-service-chart">
      <p className="desk-service-chart-scope">
        Весь сервис · последние {periodDays} дн.
      </p>
      <ul className="desk-hbars" role="list" aria-label="Количества за период на одной шкале">
        {funnel.steps.map((step) => {
          const widthPct = step.count ? Math.max(2, (step.count / max) * 100) : 0;
          return (
            <li key={step.key} className="desk-hbar" role="listitem">
              <div className="desk-hbar-head">
                <span className="desk-hbar-label">{step.label}</span>
                <strong className="desk-hbar-value">{step.count}</strong>
              </div>
              <div className="desk-hbar-track" aria-hidden>
                <span className="desk-hbar-fill" style={{ width: `${widthPct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="desk-service-chart-foot">
        <span>Обращения с сайта стали заявками</span>
        <strong>{personal.contactsConverted}</strong>
      </p>
    </div>
  );
}