import { Platform, Text } from 'react-native';
import { Card, Header, Screen } from '../customer/ui';
import { FirebaseSignInOptions } from './FirebaseSignInOptions';
import { useAuth } from '../../lib/auth';
import { useSafeBack } from '../../lib/useSafeBack';

export default function IdentitySettings() {
  const { refresh } = useAuth();
  const back = useSafeBack();
  return <Screen><Header title="Sign-in methods" onBack={back}/>
    <Card><Text>Verify your own Google account or mobile number to connect it to your current Taskro account. Your task history stays with this account.</Text></Card>
    {Platform.OS === 'web' ? <FirebaseSignInOptions linkExisting onAuthenticated={refresh}/> :
      <Text>Google and phone sign-in are available in the Taskro web app. Email and password remain available in this app.</Text>}
  </Screen>;
}
