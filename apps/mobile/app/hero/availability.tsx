import { useSafeBack } from '../../src/lib/useSafeBack';
import { AvailabilityScreen } from '../../src/features/hero/screens/AvailabilityScreen';

export default function AvailabilityPage() {
  const goBack = useSafeBack();
  return <AvailabilityScreen onBack={goBack} />;
}
