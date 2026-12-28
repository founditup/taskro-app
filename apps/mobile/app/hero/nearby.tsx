import { useSafeBack } from '../../src/lib/useSafeBack';
import { LiveNearby } from '../../src/features/hero/screens/LiveTasks';
export default function Page() {
  const goBack = useSafeBack('hero');
  return <LiveNearby onBack={goBack} />;
}
