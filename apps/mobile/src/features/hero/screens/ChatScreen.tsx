import { LiveChat } from './LiveAccount';
import type { LiveProps } from './LiveTasks';
export function ChatScreen(props: LiveProps) {
  return <LiveChat {...props} />;
}
