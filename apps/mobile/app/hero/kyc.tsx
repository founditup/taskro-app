import { useSafeBack } from '../../src/lib/useSafeBack';
import { LiveKyc } from '../../src/features/hero/screens/LiveAccount';

export default function KycPage() {
  const goBack = useSafeBack();
  return <LiveKyc onBack={goBack} />;
}
