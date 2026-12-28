import type { DecodedIdToken } from 'firebase-admin/auth';

export type FirebaseLogin = { uid: string; email: string | null; phone: string | null; name: string };
export function verifiedFirebaseLogin(token: DecodedIdToken, now = Date.now()): FirebaseLogin {
  const provider = token.firebase?.sign_in_provider;
  if (!token.uid || !['google.com', 'phone'].includes(provider) ||
      typeof token.auth_time !== 'number' || now / 1000 - token.auth_time > 600 || token.auth_time > now / 1000 + 60) {
    throw new Error('Sign in with Google or verify your phone again.');
  }
  const email = provider === 'google.com' && token.email_verified === true && typeof token.email === 'string'
    ? token.email.trim().toLowerCase() : null;
  const phone = provider === 'phone' && typeof token.phone_number === 'string' && /^\+91[6-9]\d{9}$/.test(token.phone_number)
    ? token.phone_number : null;
  if ((provider === 'google.com' && (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
      (provider === 'phone' && !phone)) throw new Error('A verified Google email or Indian mobile number is required.');
  return { uid: token.uid, email, phone, name: typeof token.name === 'string' ? token.name.trim().slice(0, 120) : '' };
}

export function requestedRole(value: unknown): 'customer' | 'hero' {
  if (value !== 'customer' && value !== 'hero') throw new Error('Choose Get Help or TaskHero to continue.');
  return value;
}
