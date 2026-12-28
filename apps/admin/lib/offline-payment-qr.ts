import { getSupabase, requireAdmin } from "./supabase";

export const companyQrBucket = "company-payment-qr";
const types: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export function validateCompanyQr(file: Pick<File, "type" | "size">) {
  if (!Object.hasOwn(types, file.type) || file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a PNG, JPEG or WebP company QR image, maximum 5 MB.");
  }
}

export async function uploadCompanyQr(adminId: string, file: File) {
  validateCompanyQr(file);
  const identity = await requireAdmin();
  if (identity.id !== adminId || !identity.roles.some(role => ["super_admin", "finance", "operations"].includes(role))) {
    throw new Error("Finance or operations administrator required. Refresh your session.");
  }
  // Immutable paths prevent replacing a published QR without a settings revision.
  const path = `company/${crypto.randomUUID()}.${types[file.type]}`;
  const result = await getSupabase().storage.from(companyQrBucket).upload(path, file, { contentType: file.type, upsert: false });
  if (result.error) throw result.error;
  return result.data.path;
}
