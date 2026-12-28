import { AnalyticsDashboard } from '../../analytics/AnalyticsDashboard';

export function AnalyticsScreen({ onBack }: { onBack?: () => void }) {
  return <AnalyticsDashboard role="hero" {...(onBack ? { onBack } : {})} />;
}
