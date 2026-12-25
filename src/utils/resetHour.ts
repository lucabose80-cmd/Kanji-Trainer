export const DEFAULT_RESET_HOUR = 3;
export const RESET_HOUR_KEY = 'daily_reset_hour';
export const RESET_HOUR_UPDATED_AT_KEY = 'daily_reset_hour_updated_at';

export function normalizeResetHour(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  if (rounded < 0 || rounded > 23) return null;
  return rounded;
}

export function loadDailyResetHour(): number {
  try {
    const raw = localStorage.getItem(RESET_HOUR_KEY);
    const parsed = normalizeResetHour(raw);
    return parsed !== null ? parsed : DEFAULT_RESET_HOUR;
  } catch {
    return DEFAULT_RESET_HOUR;
  }
}

export function loadDailyResetHourUpdatedAt(): string {
  try {
    return localStorage.getItem(RESET_HOUR_UPDATED_AT_KEY) || '';
  } catch {
    return '';
  }
}

export function saveDailyResetHourLocal(hour: number, updatedAt: string): void {
  const clean = normalizeResetHour(hour);
  if (clean === null) return;
  try {
    localStorage.setItem(RESET_HOUR_KEY, String(clean));
    if (updatedAt) {
      localStorage.setItem(RESET_HOUR_UPDATED_AT_KEY, updatedAt);
    }
  } catch {
    // ignore storage errors
  }
}

export function getShiftedDate(
  date: Date = new Date(),
  resetHour: number = loadDailyResetHour(),
): Date {
  const clean = normalizeResetHour(resetHour) ?? DEFAULT_RESET_HOUR;
  return new Date(date.getTime() - clean * 3_600_000);
}
