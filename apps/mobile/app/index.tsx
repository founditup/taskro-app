import { Redirect } from 'expo-router';
import { accountHome, profileAccessError, useAuth } from '../src/lib/auth';
export default function Index() {
  const { loading, session, profile } = useAuth();
  if (loading) return null;
  return <Redirect href={session && profile?.role === 'customer' && !profileAccessError(profile) ? accountHome(profile) : '/onboarding'} />;
}
