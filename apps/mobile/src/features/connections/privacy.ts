// This is a best-effort typed-contact filter, not a guarantee against spoken or
// obfuscated contact exchange. Audio/video is never recorded or transcribed.
export function containsPhoneNumber(value: string): boolean {
  const normalized = value.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '');
  return /(?:\+?\p{Nd}[\s().-]*){10,}/u.test(normalized)
    || /(?:\b(?:zero|one|two|three|four|five|six|seven|eight|nine)\b[\s,.-]*){7,}/i.test(normalized)
    || /(?:tel:|wa\.me\/|api\.whatsapp\.com\/send|whatsapp:\/\/)/i.test(normalized);
}
export function validatePeerText(value: string): string {
  const text = value.trim();
  if (!text || text.length > 5000) throw new Error('Enter a message of up to 5,000 characters.');
  if (containsPhoneNumber(text)) throw new Error('Keep contact in Taskro. Phone numbers cannot be shared in text messages.');
  return text;
}
