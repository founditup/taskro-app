export function normalizeEmail(value: string): string {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  return email;
}

/** Internal phone-auth identifiers are not contact email addresses. */
export function publicAccountEmail(value: string | null | undefined): string | undefined {
  return value && !/\.invalid$/i.test(value) ? value : undefined;
}
