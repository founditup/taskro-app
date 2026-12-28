import { LiveFinance } from './LiveAccount';
import type { LiveProps } from './LiveTasks';
export function EarningsScreen(props: LiveProps) {
  return <LiveFinance {...props} mode="earnings" />;
}
