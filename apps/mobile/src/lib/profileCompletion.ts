import { normalizeIndianPhone } from './phone';

type Details = { full_name: string; phone: string | null; role: string; work_bio?: string | null };
export function needsProfileCompletion(profile: Details): boolean {
  try { personalDetails(profile.full_name, profile.phone ?? ''); } catch { return true; }
  return profile.role === 'hero' && !profile.work_bio?.trim();
}
export function personalDetails(name: string, phone: string) {
  const full_name = name.trim();
  if (full_name.length < 2 || full_name.length > 120) throw new Error('Enter your full name (2–120 characters).');
  return { full_name, phone: normalizeIndianPhone(phone) };
}
export function workDetails(bio: string, radiusKm: string) {
  const clean = bio.trim();
  if (!clean || clean.length > 500) throw new Error('Describe your skills and work experience (up to 500 characters).');
  const service_radius_m = Number(radiusKm) * 1000;
  if (!radiusKm.trim() || !Number.isInteger(service_radius_m) || service_radius_m < 500 || service_radius_m > 100000) throw new Error('Choose a work radius between 0.5 and 100 km.');
  return { bio: clean, service_radius_m };
}
