import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { OTA_BASE_URL } from '../data/appMeta';
import { isOtaUpToDate } from './otaState';

const OTA_MANIFEST_URL = `${OTA_BASE_URL}/ota-manifest.json`;
const OTA_VERSION_STORAGE_KEY = 'kanji_trainer_ota_version';
const OTA_NATIVE_STORAGE_KEY = 'kanji_trainer_ota_native_version';

export interface OtaCheckResult {
  status: 'web' | 'offline' | 'up-to-date' | 'ready' | 'error';
  version?: string;
  appVersion?: string | null;
  size?: number | null;
  message: string;
  applyNow?: () => Promise<void>;
}

let pendingOtaCheck: Promise<OtaCheckResult> | null = null;

export const isNativeAndroid = (): boolean =>
  typeof Capacitor !== 'undefined' &&
  Capacitor.isNativePlatform() &&
  Capacitor.getPlatform() === 'android';

export const checkOtaUpdate = async (): Promise<OtaCheckResult> => {
  if (pendingOtaCheck) return pendingOtaCheck;

  pendingOtaCheck = (async (): Promise<OtaCheckResult> => {
    if (!isNativeAndroid()) {
      return { status: 'web', message: 'OTA-Updates sind in der Android-App aktiv.' };
    }
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return { status: 'offline', message: 'Keine Internetverbindung' };
      }

      const res = await fetch(`${OTA_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) {
        return { status: 'error', message: `Manifest nicht erreichbar (HTTP ${res.status})` };
      }
      const manifest = (await res.json()) as {
        version?: string;
        appVersion?: string;
        url?: string;
        checksum?: string;
        size?: number;
      };
      if (!manifest?.version || !manifest?.url) {
        return { status: 'error', message: 'Ungültiges Update-Manifest' };
      }

      const { bundle: running, native: nativeVersion } = await CapacitorUpdater.current();
      const upToDate = isOtaUpToDate({
        manifestVersion: manifest.version,
        runningVersion: running?.version,
        nativeVersion,
        storedVersion: localStorage.getItem(OTA_VERSION_STORAGE_KEY),
        storedNativeVersion: localStorage.getItem(OTA_NATIVE_STORAGE_KEY),
      });
      if (upToDate) {
        return {
          status: 'up-to-date',
          version: manifest.version,
          message: 'App ist auf dem neuesten Stand',
        };
      }

      const bundle = await CapacitorUpdater.download({
        url: manifest.url,
        version: manifest.version,
        checksum: manifest.checksum || '',
      });

      if (bundle?.id) {
        await CapacitorUpdater.next({ id: bundle.id });
        try {
          await CapacitorUpdater.setMultiDelay({
            delayConditions: [{ kind: 'kill' }],
          });
        } catch (delayErr) {
          console.warn('setMultiDelay failed:', delayErr);
        }
        localStorage.setItem(OTA_VERSION_STORAGE_KEY, manifest.version);
        localStorage.setItem(OTA_NATIVE_STORAGE_KEY, nativeVersion);
        return {
          status: 'ready',
          version: manifest.version,
          appVersion: manifest.appVersion || null,
          size: typeof manifest.size === 'number' ? manifest.size : null,
          message: 'Web-Update heruntergeladen und bereit',
          applyNow: async () => {
            await CapacitorUpdater.set({ id: bundle.id });
          },
        };
      }

      return { status: 'error', message: 'Bundle konnte nicht gespeichert werden' };
    } catch (e) {
      console.warn('OTA update check failed:', e);
      return {
        status: 'error',
        message: e instanceof Error ? e.message : 'Update-Prüfung fehlgeschlagen',
      };
    }
  })();

  try {
    return await pendingOtaCheck;
  } finally {
    pendingOtaCheck = null;
  }
};

export const notifyNativeAppResumed = async (): Promise<void> => {
  if (!isNativeAndroid()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // ignore if already marked ready
  }
};

export const initOfflineFirstOtaUpdater = async (
  onUpdateDownloaded?: (result: OtaCheckResult) => void,
): Promise<void> => {
  if (!isNativeAndroid()) return;
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          regs.forEach((reg) => reg.unregister());
        })
        .catch(() => {});
    }
    await CapacitorUpdater.notifyAppReady();
    const result = await checkOtaUpdate();
    if (result.status === 'ready' && typeof onUpdateDownloaded === 'function') {
      onUpdateDownloaded(result);
    }
  } catch (e) {
    console.warn('OTA init skipped:', e);
  }
};
