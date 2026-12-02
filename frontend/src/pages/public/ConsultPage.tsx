import { useProductConfig } from '../../config/ProductConfigProvider';
import { ConsultChrome } from '../../features/consultations/consultPage/ConsultChrome';
import { ConsultContactModal } from '../../features/consultations/consultPage/ConsultContactModal';
import { ConsultWorkspace } from '../../features/consultations/consultPage/ConsultWorkspace';
import { useConsultPage } from '../../features/consultations/useConsultPage';
import { EmptyState } from '../../components/ui/EmptyState';
import { isPublicFlagOn, usePublicFeatureFlags } from '../../hooks/usePublicFeatureFlags';
import { usePageMeta } from '../../hooks/usePageMeta';

export function ConsultPage() {
  usePageMeta({
    title: 'Интеллектуальная диагностика',
    description: 'Чат-диагностика симптомов до записи в автосервис.',
  });
  const flags = usePublicFeatureFlags();
  const disabled = !flags.loading && !isPublicFlagOn(flags.data?.flags, 'consult_public');
  if (disabled) {
    return (
      <div className="fm-page consultation-page">
        <EmptyState
          title="Диагностика временно недоступна"
          description="Онлайн-чат сейчас выключен. Позвоните в сервис или зайдите позже."
        />
      </div>
    );
  }
  return <ConsultPageReady />;
}

function ConsultPageReady() {
  const productConfig = useProductConfig();
  const page = useConsultPage();

  return (
    <div className="fm-page consultation-page">
      <ConsultChrome page={page} assistantName={productConfig.assistantName} />
      <ConsultWorkspace page={page} assistantName={productConfig.assistantName} />
      <ConsultContactModal page={page} />
    </div>
  );
}
