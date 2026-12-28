import { router } from 'expo-router';
import { accountHome, profileAccessError, useAuth, type AccountRole } from './auth';

/** Uses only the app navigator's history, never window.history (which may be external). */
export function goBackOrReplace(navigation: Pick<typeof router, 'canGoBack' | 'back' | 'replace'>, fallback: Parameters<typeof router.replace>[0]) {
  if (navigation.canGoBack()) navigation.back();
  else navigation.replace(fallback);
}

export function useSafeBack(_preferredRole?: AccountRole) {
  const { session, profile } = useAuth();
  const fallback = session && profile && !profileAccessError(profile)
    ? accountHome(profile)
    : '/onboarding';
  return () => goBackOrReplace(router, fallback);
}
