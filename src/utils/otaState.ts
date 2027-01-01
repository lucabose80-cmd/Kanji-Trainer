export interface OtaState {
  manifestVersion: string;
  runningVersion?: string;
  nativeVersion: string;
  storedVersion: string | null;
  storedNativeVersion: string | null;
}

/**
 * True when the update in the manifest is already running or waiting for the next start.
 * Installing a new APK throws away downloaded updates and falls back to the bundled web app,
 * so a remembered download only counts for the APK it was made with.
 */
export const isOtaUpToDate = (s: OtaState): boolean =>
  s.runningVersion === s.manifestVersion ||
  (s.storedVersion === s.manifestVersion && s.storedNativeVersion === s.nativeVersion);
