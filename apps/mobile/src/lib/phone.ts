export function normalizeIndianPhone(input: string): string {
  if (!/^[+\d\s().-]*$/.test(input)) {
    throw new Error('Use your mobile number, not a name or email address.');
  }
  let digits = input.replace(/\D/g, '');
  if (digits.length === 14 && digits.startsWith('0091')) digits = digits.slice(4);
  else if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    throw new Error('Enter your 10-digit Indian mobile number, for example 98765 43210.');
  }
  return `+91${digits}`;
}

export function phoneEmail(input: string): string {
  return `${normalizeIndianPhone(input).slice(1)}@accounts.taskro.app`;
}
