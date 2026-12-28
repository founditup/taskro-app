import { Text } from 'react-native';
import { useAuth } from '../src/lib/auth';
import PeerConversation from '../src/features/connections/PeerConversation';
export default function PeerRoom() {
  const { profile } = useAuth();
  if (profile?.role !== 'hero' && profile?.role !== 'customer') return <Text>Sign in to open this conversation.</Text>;
  return <PeerConversation role={profile.role}/>;
}
