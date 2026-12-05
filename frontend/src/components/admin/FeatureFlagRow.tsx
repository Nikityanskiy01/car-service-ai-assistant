import { Info, Lock } from 'lucide-react';
import type { AdminFeatureFlag } from '../../api/schemas';
import {
  effectiveStateLabel,
  envLockDetail,
  flagUiMeta,
  isFlagEditable,
  sourceLabel,
} from '../../lib/featureFlagsUi';
import { HintTooltip } from '../manager/help/HintLabel';

type Props = {
  row: AdminFeatureFlag;
  busy: boolean;
  gridArea?: string;
  onRequestToggle: (row: AdminFeatureFlag, nextEnabled: boolean) => void;
};

export function FeatureFlagRow({ row, busy, gridArea, onRequestToggle }: Props) {
  const meta = flagUiMeta(row.key);
  const editable = isFlagEditable(row);
  const stateClass = row.enabled ? 'is-on' : 'is-off';
  const inputId = `flag-${row.key}`;
  return (
    <article
      className={`feature-flag-row${editable ? '' : ' is-locked'}`}
      style={gridArea ? { gridArea } : undefined}
    >
      <div className="feature-flag-row-top">
        <h3 className="feature-flag-row-title">{meta.title}</h3>
        <label
          className={`feature-flag-switch${!editable || busy ? ' is-disabled' : ''}`}
          htmlFor={inputId}
        >
          <input
            id={inputId}
            type="checkbox"
            className="feature-flag-switch-input"
            checked={row.dbEnabled}
            disabled={!editable || busy}
            aria-label={`${meta.title}, ${effectiveStateLabel(row.enabled)}`}
            onChange={(e) => onRequestToggle(row, e.target.checked)}
          />
          <span className="feature-flag-switch-track" aria-hidden>
            <span className="feature-flag-switch-thumb" />
          </span>
        </label>
      </div>

      <p className="feature-flag-row-desc">{meta.description}</p>
      <p className="feature-flag-row-key">
        <code>{row.key}</code>
      </p>

      <hr className="feature-flag-row-divider" />

      <div className="feature-flag-row-footer">
        <span className={`feature-flag-state-pill ${stateClass}`} aria-live="polite">
          {effectiveStateLabel(row.enabled)}
        </span>
        {editable ? (
          <span className="feature-flag-source">{sourceLabel(row)}</span>
        ) : (
          <span className="feature-flag-server-lock">
            <Lock size={14} aria-hidden />
            <span>Управляется сервером</span>
            <HintTooltip hint={envLockDetail(row.key)} side="top">
              <button
                type="button"
                className="feature-flag-info-btn"
                aria-label={`Подробнее: ${envLockDetail(row.key)}`}
              >
                <Info size={14} aria-hidden />
              </button>
            </HintTooltip>
          </span>
        )}
        {row.dbEnabled !== row.enabled ? (
          <span className="feature-flag-db-note">В базе: {effectiveStateLabel(row.dbEnabled)}</span>
        ) : null}
      </div>
    </article>
  );
}