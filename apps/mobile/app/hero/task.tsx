import { useSafeBack } from '../../src/lib/useSafeBack';
import { useLocalSearchParams } from 'expo-router';
import { LiveTask } from '../../src/features/hero/screens/LiveTasks';
export default function Page() {
  const goBack = useSafeBack();
  const params = useLocalSearchParams<{ taskId?: string | string[] }>();
  const taskId = Array.isArray(params.taskId) ? params.taskId[0] : params.taskId;
  return <LiveTask onBack={goBack} taskId={taskId} />;
}
