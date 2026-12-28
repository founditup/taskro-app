import { useSafeBack } from '../../src/lib/useSafeBack';
import { AnalyticsDashboard } from '../../src/features/analytics/AnalyticsDashboard';

export default function AnalyticsPage() {
  const goBack = useSafeBack();
  return <AnalyticsDashboard role="customer" onBack={goBack} />;
}
