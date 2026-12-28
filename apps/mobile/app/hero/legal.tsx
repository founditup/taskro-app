import { useSafeBack } from '../../src/lib/useSafeBack';
import { LegalScreen } from '../../src/features/hero';

export default function Page() {
  const goBack = useSafeBack();
  return <LegalScreen onBack={goBack} />;
}
