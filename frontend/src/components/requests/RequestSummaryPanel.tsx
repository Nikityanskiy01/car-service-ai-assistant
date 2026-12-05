import { CriticalSafetyBanner } from '../consultation/CriticalSafetyBanner';
import { RequestAiBrief } from './RequestAiBrief';
import {
  buildDiagnosisRecommendations,
  formatExtractedFields,
  getRequestConfidence,
  getSessionDiagnosis,
} from '../../lib/managerRequestHelpers';
import { formatUrgencyLabel, isUrgentLevel } from '../../lib/labels';
import type { ServiceRequestDetail } from '../../types/serviceRequest';

type Props = {
  request: ServiceRequestDetail;
  onOpenConsultation?: () => void;
};

const EXTRACT_CHIP_LABEL: Record<string, string> = {
  problemConditions: 'Когда',
  problem_conditions: 'Когда',
  obdCodes: 'OBD',
  obd_codes: 'OBD',
};

type Meter = {
  key: string;
  kicker?: string;
  value: string;
  urgent?: boolean;
  accent?: boolean;
};

function costLabel(amount?: number | null) {
  if (typeof amount === 'number' && amount > 0) return `от ${amount.toLocaleString('ru-RU')} ₽`;
  return null;
}

function topCauseLabel(request: ServiceRequestDetail) {
  const item = buildDiagnosisRecommendations(request)[0];
  if (!item) return null;
  const title = String(item.title || '').trim();
  if (!title) return null;
  const name = title.split(/\s+[—–-]\s+/)[0]?.trim() || title;
  const percent = typeof item.probabilityPercent === 'number' ? Math.round(item.probabilityPercent) : null;
  return { name, percent };
}

export function RequestSummaryPanel({ request, onOpenConsultation }: Props) {
  const session = request.consultationSession;
  const diagnosis = getSessionDiagnosis(session);
  const extractedFields = formatExtractedFields(session?.extracted ?? null, {
    omit: ['make', 'model', 'year', 'mileage', 'symptoms'],
  });
  const confidence = getRequestConfidence(session);
  const urgencyLabel = formatUrgencyLabel(diagnosis?.urgency);
  const cost = costLabel(diagnosis?.estimated_cost_from);
  const isCritical = String(diagnosis?.urgency || '').toLowerCase() === 'critical';
  const hypothesis = topCauseLabel(request);
  const recommendations = buildDiagnosisRecommendations(request);
  const summary = String(diagnosis?.summary || '').trim();
  const hasAiBrief = recommendations.length > 0 || Boolean(summary);
  const meters = [
    ...extractedFields.map((field) => ({
      key: `${field.key}-${field.value}`,
      kicker: EXTRACT_CHIP_LABEL[field.key],
      value: field.value,
    })),
    urgencyLabel
      ? {
          key: 'urgency',
          kicker: 'Срочность',
          value: urgencyLabel,
          urgent: isUrgentLevel(diagnosis?.urgency),
        }
      : null,
    confidence != null ? { key: 'ai', kicker: 'ИИ', value: `${confidence}%` } : null,
    cost ? { key: 'cost', kicker: 'Ориентир', value: cost, accent: true } : null,
  ].filter(Boolean) as Meter[];

  return (
    <div className="request-summary-main">
      {isCritical ? <CriticalSafetyBanner /> : null}

      <section className="request-problem" aria-labelledby="request-problem-title">
        <header className="request-problem-head">
          <h2 id="request-problem-title">Описание проблемы</h2>
          {urgencyLabel ? (
            <span
              className={`request-urgency-chip${isUrgentLevel(diagnosis?.urgency) ? ' is-hot' : ''}`}
            >
              {urgencyLabel}
            </span>
          ) : null}
        </header>
        <p className="request-problem-text">{request.snapshotSymptoms || 'Симптомы не указаны'}</p>
      </section>

      {meters.length ? (
        <ul className="request-meters">
          {meters.map((meter) => (
            <li
              key={meter.key}
              className={meter.urgent ? 'is-urgent' : meter.accent ? 'is-accent' : undefined}
            >
              {meter.kicker ? <small>{meter.kicker}</small> : null}
              <strong className="tnum">{meter.value}</strong>
            </li>
          ))}
        </ul>
      ) : null}

      {hasAiBrief ? (
        <div className="request-summary-ai">
          <RequestAiBrief
            recommendations={recommendations}
            overallConfidence={diagnosis?.confidence}
            summary={summary}
          />
          {onOpenConsultation ? (
            <button type="button" className="request-inline-link" onClick={onOpenConsultation}>
              Полный диалог ИИ
            </button>
          ) : null}
        </div>
      ) : hypothesis ? (
        <p className="request-diag-teaser">
          <span>
            Гипотеза ИИ: {hypothesis.name}
            {hypothesis.percent != null ? (
              <>
                , <strong className="tnum">{hypothesis.percent}%</strong>
              </>
            ) : null}
          </span>
          {onOpenConsultation ? (
            <button type="button" className="request-inline-link" onClick={onOpenConsultation}>
              Открыть диалог
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
