const IST_OFFSET = 330 * 60 * 1000;
export function istInputValue(time = Date.now()) {
    return new Date(time + IST_OFFSET).toISOString().slice(0, 16);
}
export function scheduledIST(value: string, now = Date.now()) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('Choose a complete date and time.');
    const date = new Date(`${value}:00+05:30`);
    if (!Number.isFinite(date.getTime()) || istInputValue(date.getTime()) !== value) throw new Error('Choose a valid date and time.');
    if (date.getTime() <= now) throw new Error('Choose a future date and time in IST.');
    return date.toISOString();
}
export function scheduleLabel(value: string) {
    return new Date(`${value}:00+05:30`).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';
}
