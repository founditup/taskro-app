import { useSafeBack } from '../../src/lib/useSafeBack';
import { useLocalSearchParams } from 'expo-router';
import { LiveFinance } from '../../src/features/hero/screens/LiveAccount';
export default function Page() {
  const goBack = useSafeBack();
  const params = useLocalSearchParams<{ taskId?: string | string[] }>();
  const taskId = Array.isArray(params.taskId) ? params.taskId[0] : params.taskId;
  return <LiveFinance onBack={goBack} taskId={taskId} mode="earnings" />;
}
