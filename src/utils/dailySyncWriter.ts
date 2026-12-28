import { getApps, initializeApp } from 'firebase/app';
import { deleteDoc, doc, getDoc, getFirestore, onSnapshot, runTransaction, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  loadDailyResetHour,
  loadDailyResetHourUpdatedAt,
  normalizeResetHour,
} from './resetHour';

export const SYNC_CODE_CACHE_KEY = 'nihongo_daily_sync_code';
export const SYNC_CODE_RE = /^[A-Za-z0-9_-]{16,64}$/;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

const AUFGABENLISTE_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAlC4cf1RU4HdlMTn4wQOBlrMhLM1ZD4qE',
  authDomain: 'thabit-tracker.firebaseapp.com',
  projectId: 'thabit-tracker',
  storageBucket: 'thabit-tracker.firebasestorage.app',
  messagingSenderId: '178691558776',
  appId: '1:178691558776:web:f261d90853d653f52a4c8d',
};

let aufgabenlisteDbInstance: ReturnType<typeof getFirestore> | null = null;

function getAufgabenlisteDb() {
  if (aufgabenlisteDbInstance) return aufgabenlisteDbInstance;
  const existing = getApps().find((a) => a.name === 'aufgabenliste-sync');
  const app = existing || initializeApp(AUFGABENLISTE_FIREBASE_CONFIG, 'aufgabenliste-sync');
  aufgabenlisteDbInstance = getFirestore(app);
  return aufgabenlisteDbInstance;
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

export type DailySyncAppKey = 'kanji' | 'bunpou';

export interface DailySyncStatsInput {
  date: string;
  answered: number;
  correct: number;
  goal: number;
  streakDays: number;
}

export function generateSyncCode(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < bytes.length; i += 1) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

export function loadCachedSyncCode(): string | null {
  try {
    const raw = localStorage.getItem(SYNC_CODE_CACHE_KEY)?.trim() ?? '';
    return SYNC_CODE_RE.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveCachedSyncCode(code: string | null): void {
  try {
    if (code && SYNC_CODE_RE.test(code)) {
      localStorage.setItem(SYNC_CODE_CACHE_KEY, code);
    } else {
      localStorage.removeItem(SYNC_CODE_CACHE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function clampInt(val: number, min: number, max: number): number {
  const n = Number.isFinite(val) ? Math.round(val) : min;
  return Math.min(max, Math.max(min, n));
}

export async function ensureDailySyncCode(uid: string): Promise<string> {
  const configRef = doc(db, 'users', uid, 'shared', 'syncConfig');
  const nowIso = new Date().toISOString();

  try {
    const snap = await getDoc(configRef);
    const existing = snap.exists() ? snap.data()?.syncCode : null;
    if (typeof existing === 'string' && SYNC_CODE_RE.test(existing)) {
      saveCachedSyncCode(existing);
      await setDoc(
        doc(db, 'dailySync', existing),
        { ownerUid: uid, updatedAt: nowIso },
        { merge: true },
      ).catch(() => {});
      return existing;
    }
  } catch {
    // fall through to generate if offline or not found
  }

  const cached = loadCachedSyncCode();
  const nextCode = cached || generateSyncCode();
  saveCachedSyncCode(nextCode);

  await setDoc(configRef, { syncCode: nextCode, updatedAt: nowIso }, { merge: true });
  await setDoc(
    doc(db, 'dailySync', nextCode),
    { ownerUid: uid, updatedAt: nowIso },
    { merge: true },
  );
  return nextCode;
}

export async function rotateDailySyncCode(
  uid: string,
  oldCode: string | null,
): Promise<string> {
  const nextCode = generateSyncCode();
  const nowIso = new Date().toISOString();

  await setDoc(
    doc(db, 'dailySync', nextCode),
    { ownerUid: uid, updatedAt: nowIso },
    { merge: true },
  );
  await setDoc(
    doc(db, 'users', uid, 'shared', 'syncConfig'),
    { syncCode: nextCode, updatedAt: nowIso },
    { merge: true },
  );
  saveCachedSyncCode(nextCode);

  if (oldCode && oldCode !== nextCode && SYNC_CODE_RE.test(oldCode)) {
    await deleteDoc(doc(db, 'dailySync', oldCode)).catch(() => {});
  }
  return nextCode;
}

export async function pushResetHourToNihongo(
  uid: string,
  syncCode: string | null,
  resetHour: number,
  resetHourUpdatedAt: string,
): Promise<void> {
  const cleanHour = normalizeResetHour(resetHour);
  if (!uid || cleanHour === null || !resetHourUpdatedAt) return;
  const nowIso = new Date().toISOString();

  const validCode = syncCode && SYNC_CODE_RE.test(syncCode) ? syncCode : null;
  const configPayload: Record<string, unknown> = {
    resetHour: cleanHour,
    resetHourUpdatedAt,
    updatedAt: nowIso,
  };
  if (validCode) {
    configPayload.syncCode = validCode;
  }

  await setDoc(
    doc(db, 'users', uid, 'shared', 'syncConfig'),
    configPayload,
    { merge: true },
  ).catch((err) => {
    console.warn('ResetHour syncConfig write deferred:', err);
  });

  if (validCode) {
    await setDoc(
      doc(db, 'dailySync', validCode),
      {
        ownerUid: uid,
        resetHour: cleanHour,
        resetHourUpdatedAt,
        updatedAt: nowIso,
      },
      { merge: true },
    ).catch((err) => {
      console.warn('ResetHour dailySync write deferred:', err);
    });
  }
}

/**
 * Uploads a reset hour chosen on this device while signed out or offline.
 * A newer choice that is already in the cloud always stays.
 */
async function pushLocalResetHourIfNewer(uid: string, syncCode: string | null): Promise<void> {
  const resetHourUpdatedAt = loadDailyResetHourUpdatedAt();
  if (!resetHourUpdatedAt || !navigator.onLine) return;
  const resetHour = loadDailyResetHour();

  const pushTo = (path: string, extraFields: Record<string, unknown>) =>
    runTransaction(db, async (transaction) => {
      const ref = doc(db, path);
      const snap = await transaction.get(ref);
      const remoteUpdatedAt = snap.data()?.resetHourUpdatedAt;
      if (typeof remoteUpdatedAt === 'string' && remoteUpdatedAt >= resetHourUpdatedAt) return;
      transaction.set(
        ref,
        { ...extraFields, resetHour, resetHourUpdatedAt, updatedAt: new Date().toISOString() },
        { merge: true },
      );
    }).catch((err) => {
      console.warn('ResetHour upload deferred:', err);
    });

  await pushTo(`users/${uid}/shared/syncConfig`, {});
  if (syncCode && SYNC_CODE_RE.test(syncCode)) {
    await pushTo(`dailySync/${syncCode}`, { ownerUid: uid });
  }
}

export function subscribeSharedResetHour(
  uid: string,
  syncCode: string | null,
  onRemoteResetHour: (hour: number, updatedAt: string, source: 'nihongo' | 'aufgabenliste') => void,
): () => void {
  const unsubs: Array<() => void> = [];

  if (uid) {
    const configRef = doc(db, 'users', uid, 'shared', 'syncConfig');
    unsubs.push(
      onSnapshot(
        configRef,
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          const hour = normalizeResetHour(data?.resetHour);
          const updatedAt = typeof data?.resetHourUpdatedAt === 'string' ? data.resetHourUpdatedAt : '';
          if (hour !== null && updatedAt) {
            onRemoteResetHour(hour, updatedAt, 'nihongo');
          }
        },
        (err) => {
          console.warn('syncConfig resetHour listener error:', err);
        },
      ),
    );

    const pushLocal = () => void pushLocalResetHourIfNewer(uid, syncCode);
    pushLocal();
    window.addEventListener('online', pushLocal);
    unsubs.push(() => window.removeEventListener('online', pushLocal));
  }

  if (syncCode && SYNC_CODE_RE.test(syncCode)) {
    try {
      const aDb = getAufgabenlisteDb();
      const settingsRef = doc(aDb, 'dailySyncSettings', syncCode);
      unsubs.push(
        onSnapshot(
          settingsRef,
          (snap) => {
            if (!snap.exists()) return;
            const data = snap.data();
            const hour = normalizeResetHour(data?.resetHour);
            const updatedAt = typeof data?.resetHourUpdatedAt === 'string' ? data.resetHourUpdatedAt : '';
            if (hour !== null && updatedAt) {
              onRemoteResetHour(hour, updatedAt, 'aufgabenliste');
            }
          },
          (err) => {
            console.warn('Aufgabenliste resetHour listener error:', err);
          },
        ),
      );
    } catch (err) {
      console.warn('Aufgabenliste secondary app init error:', err);
    }
  }

  return () => {
    for (const unsub of unsubs) {
      try {
        unsub();
      } catch {
        // ignore cleanup errors
      }
    }
  };
}

export async function pushDailySyncNow(
  uid: string,
  syncCode: string,
  appKey: DailySyncAppKey,
  stats: DailySyncStatsInput,
): Promise<void> {
  if (!uid || !SYNC_CODE_RE.test(syncCode)) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(stats.date)) return;

  const answered = clampInt(stats.answered, 0, 10000);
  const correct = clampInt(stats.correct, 0, 10000);
  const goal = clampInt(stats.goal, 1, 1000);
  const streakDays = clampInt(stats.streakDays, 0, 100000);
  const updatedAt = new Date().toISOString();

  const payload: Record<string, unknown> = {
    ownerUid: uid,
    [appKey]: {
      date: stats.date,
      answered,
      correct,
      goal,
      completed: answered >= goal,
      streakDays,
      updatedAt,
    },
    updatedAt,
  };

  const resetUpdatedAt = loadDailyResetHourUpdatedAt();
  if (resetUpdatedAt) {
    payload.resetHour = loadDailyResetHour();
    payload.resetHourUpdatedAt = resetUpdatedAt;
  }

  await setDoc(doc(db, 'dailySync', syncCode), payload, { merge: true });
}

export function scheduleDailySyncPush(
  uid: string | null,
  syncCode: string | null,
  appKey: DailySyncAppKey,
  stats: DailySyncStatsInput,
): void {
  if (!uid || !syncCode || !SYNC_CODE_RE.test(syncCode)) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    void pushDailySyncNow(uid, syncCode, appKey, stats).catch((err) => {
      console.warn('Daily sync deferred/offline:', err);
    });
  }, 150);
}
