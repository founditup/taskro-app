import { Redirect } from 'expo-router';
import SignIn from '../../app/onboarding/sign-in';
import { appEntry, appRole } from '../lib/appAudience';
import { accountHome, profileAccessError, useAuth, type AccountRole } from '../lib/auth';

export function RoleEntry({ role = appRole }: { role?: AccountRole }) {
  const { session, profile, recovery } = useAuth();
  if (role !== appRole) return <Redirect href={appEntry} />;
  if (recovery.status === 'idle' && session && profile && !profileAccessError(profile))
    return <Redirect href={accountHome(profile)} />;
  return <SignIn />;
}
