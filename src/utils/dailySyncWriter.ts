import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export const SYNC_CODE_CACHE_KEY = 'nihongo_daily_sync_code';
export const SYNC_CODE_RE = /^[A-Za-z0-9_-]{16,64}$/;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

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

  await setDoc(
    doc(db, 'dailySync', syncCode),
    {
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
    },
    { merge: true },
  );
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
  }, 700);
}
