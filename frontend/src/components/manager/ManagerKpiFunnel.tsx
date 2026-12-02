import type { ManagerKpi } from '../../api/dashboard';

type Props = {
  kpi: ManagerKpi;
};

export function ManagerKpiFunnel({ kpi }: Props) {
  const { funnel } = kpi;
  const max = Math.max(...funnel.steps.map((step) => step.count), 1);

  return (
    <div className="desk-period">
      <div className="desk-vbars" role="img" aria-label="Независимые количества за период, одна шкала">
        {funnel.steps.map((step) => (
          <div key={step.key} className="desk-vbar">
            <strong>{step.count}</strong>
            <div className="desk-vbar-track" aria-hidden>
              <i style={{ height: step.count ? `${Math.max(4, (step.count / max) * 100)}%` : '0%' }} />
            </div>
            <span>{step.label}</span>
          </div>
        ))}
      </div>
      <p className="desk-scope">
        Весь сервис, отдельные количества. Обращения с сайта стали заявками: {kpi.personal.contactsConverted}.
      </p>
    </div>
  );
}
