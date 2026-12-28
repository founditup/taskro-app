export function adminRecoveryRedirect(origin: string) {
  const base = new URL(origin);
  if (base.origin !== origin || (base.protocol !== "https:" && !(base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname)))) {
    throw new Error("Password recovery requires a secure admin origin.");
  }
  return new URL("/?recovery=1", base).toString();
}
