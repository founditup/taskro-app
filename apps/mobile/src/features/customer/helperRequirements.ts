/** Stored inside tasks.instructions; no schema migration or pricing inference. */
export type HelperRequirements = {
    helperType: 'regular' | 'heavy';
    vehicle: 'none' | '2w' | '3w' | '4w';
    vehicleMode?: 'driving_only' | 'with_vehicle';
    durationUnit: 'hours' | 'days';
    durationCount: number | null;
};

function record(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function validateHelperRequirements(value: unknown): HelperRequirements {
    if (!record(value) || !['regular', 'heavy'].includes(value.helperType as string) ||
        !['none', '2w', '3w', '4w'].includes(value.vehicle as string) ||
        (value.vehicleMode !== undefined && (value.vehicle === 'none' || !['driving_only', 'with_vehicle'].includes(value.vehicleMode as string))) ||
        !['hours', 'days'].includes(value.durationUnit as string) ||
        (value.durationCount !== null && (typeof value.durationCount !== 'number' || !Number.isFinite(value.durationCount) || value.durationCount <= 0 || value.durationCount > (value.durationUnit === 'days' ? 30 : 720) ||
        value.durationCount * (value.durationUnit === 'days' ? 1440 : 60) > 2147483647)))
        throw new Error('Choose a helper type, vehicle and a valid positive duration (up to 720 hours or 30 days).');
    return { helperType: value.helperType as HelperRequirements['helperType'], vehicle: value.vehicle as HelperRequirements['vehicle'],
        ...(value.vehicleMode === 'driving_only' || value.vehicleMode === 'with_vehicle' ? { vehicleMode: value.vehicleMode } : {}),
        durationUnit: value.durationUnit as HelperRequirements['durationUnit'], durationCount: value.durationCount };
}

function decode(instructions: string): unknown {
    try { return JSON.parse(instructions); } catch { return undefined; }
}

/** Malformed or legacy instructions have no structured requirements. */
export function parseHelperRequirements(instructions: unknown): HelperRequirements | null {
    const decoded: unknown = typeof instructions === 'string' ? decode(instructions) : instructions;
    if (!record(decoded)) return null;
    try { return validateHelperRequirements(decoded.helperRequirements); } catch { return null; }
}

/** Preserve free text and all unrelated JSON keys when adding requirements. */
export function serializeHelperRequirements(requirements: HelperRequirements, existingInstructions?: string | null): string {
    const validated = validateHelperRequirements(requirements);
    const decoded = existingInstructions ? decode(existingInstructions) : undefined;
    const existing = record(decoded) ? decoded : existingInstructions ? { instructions: existingInstructions } : {};
    return JSON.stringify({ ...existing, helperRequirements: validated });
}

/** Accept either a requirements object or stored instructions for hero/admin display. */
export function formatHelperRequirements(value: unknown): string {
    let requirements: HelperRequirements | null = null;
    try { requirements = validateHelperRequirements(value); } catch { requirements = parseHelperRequirements(value); }
    if (!requirements) return '';
    const vehicle = { none: 'No vehicle', '2w': '2-wheel vehicle', '3w': '3-wheel vehicle', '4w': '4-wheel vehicle' }[requirements.vehicle];
    const unit = requirements.durationCount === 1 ? requirements.durationUnit.slice(0, -1) : requirements.durationUnit;
    const vehicleRequirement = requirements.vehicleMode === 'driving_only' ? `${vehicle} driving skills only`
        : requirements.vehicleMode === 'with_vehicle' ? `Driver with ${vehicle}` : vehicle;
    const duration = requirements.durationCount === null ? 'Duration unspecified' : `${requirements.durationCount} ${unit}`;
    return `${requirements.helperType === 'heavy' ? 'Heavy' : 'Regular'} helper · ${vehicleRequirement} · ${duration}`;
}
