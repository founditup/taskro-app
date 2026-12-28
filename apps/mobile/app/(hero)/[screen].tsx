import { NearbyTasksScreen } from '../../src/features/hero/screens/NearbyTasksScreen';
import { useSafeBack } from '../../src/lib/useSafeBack';
import { useLocalSearchParams } from 'expo-router';
import { LiveAvailability, LiveHome, LiveTask } from '../../src/features/hero/screens/LiveTasks';
import { LiveChat, LiveFinance, LiveIncentives, LiveKyc, LiveProfile, LiveProof, LiveSupport } from '../../src/features/hero/screens/LiveAccount';
import { LegalScreen } from '../../src/features/hero/screens/LegalScreen';

export default function HeroScreenRoute() {
  const goBack = useSafeBack();
  const params = useLocalSearchParams<{ screen?: string | string[]; taskId?: string | string[] }>();
  const screen = Array.isArray(params.screen) ? params.screen[0] : params.screen;
  const taskId = Array.isArray(params.taskId) ? params.taskId[0] : params.taskId;
  const props = { onBack: goBack, taskId };
  switch (screen) {
    case 'home': return <LiveHome {...props} />;
    case 'nearby': return <NearbyTasksScreen {...props} />;
    case 'task': return <LiveTask {...props} />;
    case 'proof': return <LiveProof {...props} />;
    case 'chat': return <LiveChat {...props} />;
    case 'earnings': return <LiveFinance {...props} mode="earnings" />;
    case 'wallet': return <LiveFinance {...props} mode="wallet" />;
    case 'availability': return <LiveAvailability {...props} />;
    case 'incentives': return <LiveIncentives {...props} />;
    case 'profile': return <LiveProfile {...props} />;
    case 'kyc': return <LiveKyc {...props} />;
    case 'support': return <LiveSupport {...props} />;
    case 'legal': return <LegalScreen onBack={props.onBack} />;
    default: return <LiveHome {...props} />;
  }
}
