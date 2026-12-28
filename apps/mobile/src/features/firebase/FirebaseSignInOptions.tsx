// Native Google OAuth / phone app verification needs platform-specific configuration.
// Keep existing email/password sign-in available rather than offering a broken WebView flow.
export function FirebaseSignInOptions(_props: { disabled?: boolean; linkExisting?: boolean; onAuthenticated?: () => Promise<void> }) {
  return null;
}
