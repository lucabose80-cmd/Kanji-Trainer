import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export const KNOWN_KANJI_CACHE_KEY = 'known_kanji_cache';

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

export interface KnownKanjiPayload {
  kanji: string[];
  minLevel: 'learned' | 'familiar' | 'mastered';
  updatedAt: string;
}

export function saveLocalKnownKanjiCache(kanji: string[], updatedAt: string): void {
  try {
    localStorage.setItem(
      KNOWN_KANJI_CACHE_KEY,
      JSON.stringify({ kanji, minLevel: 'learned', updatedAt }),
    );
  } catch {
    // ignore storage errors
  }
}

export async function pushKnownKanjiNow(uid: string, kanji: string[]): Promise<string> {
  const uniqueSorted = Array.from(new Set(kanji)).sort();
  const updatedAt = new Date().toISOString();
  const payload: KnownKanjiPayload = {
    kanji: uniqueSorted,
    minLevel: 'learned',
    updatedAt,
  };
  saveLocalKnownKanjiCache(uniqueSorted, updatedAt);
  await setDoc(doc(db, 'users', uid, 'shared', 'knownKanji'), payload, { merge: true });
  return updatedAt;
}

export function scheduleKnownKanjiSync(
  uid: string | null,
  kanji: string[],
  onSynced?: (updatedAt: string) => void,
): void {
  const uniqueSorted = Array.from(new Set(kanji)).sort();
  saveLocalKnownKanjiCache(uniqueSorted, new Date().toISOString());
  if (!uid) return;

  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    void pushKnownKanjiNow(uid, uniqueSorted)
      .then((ts) => onSynced?.(ts))
      .catch((err) => console.warn('Kanji sync deferred/offline:', err));
  }, 800);
}

export async function fetchRemoteKnownKanji(uid: string): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'shared', 'knownKanji'));
    if (!snap.exists()) return [];
    const data = snap.data();
    return Array.isArray(data.kanji)
      ? data.kanji.filter((k): k is string => typeof k === 'string')
      : [];
  } catch {
    return [];
  }
}
