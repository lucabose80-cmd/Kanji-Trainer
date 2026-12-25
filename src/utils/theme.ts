import { ColorSchemePreference } from '../types/kanji';

export const COLOR_SCHEME_STORAGE_KEY = 'kanji_color_scheme';

export function applyColorScheme(preference: ColorSchemePreference): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = preference === 'system' ? 'light dark' : preference;
  if (meta) meta.setAttribute('content', content);
  try {
    if (preference === 'system') localStorage.removeItem(COLOR_SCHEME_STORAGE_KEY);
    else localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, preference);
  } catch {
    // ignore
  }
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}
