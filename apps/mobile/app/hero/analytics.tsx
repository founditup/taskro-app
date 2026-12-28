import { useSafeBack } from '../../src/lib/useSafeBack';
import { AnalyticsScreen } from '../../src/features/hero/analytics/AnalyticsScreen';

export default function Page() {
  const goBack = useSafeBack();
  return <AnalyticsScreen onBack={goBack} />;
}
