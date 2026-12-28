import { LiveProfile } from './LiveAccount';
import type { LiveProps } from './LiveTasks';
export function ProfileScreen(props: LiveProps) {
  return <LiveProfile {...props} />;
}
