import { LiveFinance } from './LiveAccount';
import type { LiveProps } from './LiveTasks';
export function WalletScreen(props: LiveProps) {
  return <LiveFinance {...props} mode="wallet" />;
}
