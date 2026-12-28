// Database numeric values may arrive as strings. Missing pins are never (0, 0).
export function validCoordinates(latitude: unknown, longitude: unknown): boolean {
  const valid = (value: unknown, limit: number) =>
    (typeof value === "number" || (typeof value === "string" && value.trim() !== ""))
    && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= limit;
  return valid(latitude, 90) && valid(longitude, 180);
}
