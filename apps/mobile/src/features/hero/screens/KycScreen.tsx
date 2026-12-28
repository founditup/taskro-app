import { LiveKyc } from './LiveAccount';
import type { LiveProps } from './LiveTasks';
export function KycScreen(props: LiveProps) {
  return <LiveKyc {...props} />;
}
