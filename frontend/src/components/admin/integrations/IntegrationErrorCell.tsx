import { useId } from 'react';

const SHORT_MAX = 96;

export function IntegrationErrorCell({ message }: { message: string | null | undefined }) {
  if (!message?.trim()) return <span className="integrations-error-text muted">—</span>;
  const text = message.trim();
  const id = useId();
  if (text.length <= SHORT_MAX) {
    return (
      <span className="integrations-error-text" title={text}>
        {text}
      </span>
    );
  }
  return (
    <details className="integrations-error-details">
      <summary aria-describedby={id}>
        <span className="integrations-error-text integrations-error-text--clamp">{text}</span>
      </summary>
      <p id={id} className="integrations-error-full">
        {text}
      </p>
    </details>
  );
}