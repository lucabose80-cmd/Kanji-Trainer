import { App } from '@capacitor/app';
import { APP_HUB_BASE, APP_ID } from '../data/appMeta';
import { isNativeAndroid } from './nativeUpdater';

const LAST_CHECK_KEY = 'kanji_trainer_apk_last_check_ts';
const DISMISSED_VERSION_KEY = 'kanji_trainer_apk_dismissed_ver';
const FETCH_TIMEOUT_MS = 6000;

export interface ApkUpdateInfo {
  currentVersion: string;
  currentCode: number;
  latestVersion: string | null;
  latestCode: number | null;
  versionKey: string;
  sizeLabel: string | null;
  updateUrl: string;
  releaseNotes: string | null;
}

export const getInstalledApkInfo = async () => {
  if (!isNativeAndroid()) return null;
  try {
    const info = await App.getInfo();
    return {
      version: info?.version || '',
      build: info?.build || '',
      buildCode: Number.parseInt(info?.build, 10) || 0,
    };
  } catch (e) {
    console.warn('App.getInfo failed:', e);
    return null;
  }
};

export const dismissApkUpdate = (versionKey: string): void => {
  if (!versionKey) return;
  try {
    localStorage.setItem(DISMISSED_VERSION_KEY, String(versionKey));
  } catch {
    // ignore storage errors
  }
};

export const checkForApkUpdate = async ({
  force = false,
}: { force?: boolean } = {}): Promise<ApkUpdateInfo | null> => {
  if (!isNativeAndroid()) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const info = await getInstalledApkInfo();
  if (!info || !info.version) return null;

  const params = new URLSearchParams({
    current: info.version,
    ...(info.buildCode > 0 ? { currentCode: String(info.buildCode) } : {}),
  });

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;

  try {
    const res = await fetch(`${APP_HUB_BASE}/api/apps/${APP_ID}?${params}`, {
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      updateCheck?: { updateAvailable?: boolean };
      latestVersion?: string | null;
      versionCode?: number | null;
      sizeLabel?: string | null;
      releaseNotes?: string | null;
    };

    try {
      localStorage.setItem(LAST_CHECK_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }

    if (data?.updateCheck?.updateAvailable !== true) return null;

    const versionKey = data.versionCode ? String(data.versionCode) : data.latestVersion || '';
    if (!force && versionKey) {
      try {
        if (localStorage.getItem(DISMISSED_VERSION_KEY) === versionKey) return null;
      } catch {
        // ignore storage errors
      }
    }

    return {
      currentVersion: info.version,
      currentCode: info.buildCode,
      latestVersion: data.latestVersion ?? null,
      latestCode: data.versionCode ?? null,
      versionKey,
      sizeLabel: data.sizeLabel ?? null,
      updateUrl: `${APP_HUB_BASE}/update/${APP_ID}?${params}`,
      releaseNotes: data.releaseNotes ?? null,
    };
  } catch {
    return null;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};
