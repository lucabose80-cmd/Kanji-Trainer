export type HapticKind = 'success' | 'error' | 'tap';

export function triggerHaptic(kind: HapticKind, enabled: boolean): void {
  if (!enabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (kind === 'success') {
      navigator.vibrate(18);
    } else if (kind === 'error') {
      navigator.vibrate([28, 35, 28]);
    } else {
      navigator.vibrate(10);
    }
  } catch {
    // Ignore vibration errors on unsupported browsers/devices
  }
}
