import { doc, onSnapshot, setDoc, Unsubscribe } from 'firebase/firestore';
import { KANJI_LIST } from '../data';
import { SHARED_VOCAB_LIST } from '../data/sharedVocab';
import { db } from '../firebase';
import { KanjiLevel, VocabProgress } from '../types/kanji';

export const KNOWN_VOCAB_CACHE_KEY = 'known_vocab_cache';

export interface KanjiVocabItem {
  jp: string;
  reading: string;
  de: string;
  level: KanjiLevel;
  sourceChar: string;
}

export const KANJI_VOCAB_LIST: KanjiVocabItem[] = (() => {
  const map = new Map<string, KanjiVocabItem>();
  // The word list knows the level of a word; a hard kanji alone does not make an easy word hard.
  const listed = new Map(SHARED_VOCAB_LIST.map((s) => [s.jp, s.level]));
  for (const entry of KANJI_LIST) {
    for (const w of entry.words) {
      if (!map.has(w.jp)) {
        map.set(w.jp, {
          jp: w.jp,
          reading: w.reading,
          de: w.de,
          level: listed.get(w.jp) ?? entry.level,
          sourceChar: entry.char,
        });
      }
    }
  }
  for (const s of SHARED_VOCAB_LIST) {
    if (!map.has(s.jp)) {
      map.set(s.jp, {
        jp: s.jp,
        reading: s.reading,
        de: s.de,
        level: s.level,
        sourceChar: 'CORE',
      });
    }
  }
  return Array.from(map.values());
})();

const kanjiVocabByJp = new Map<string, KanjiVocabItem>();
for (const item of KANJI_VOCAB_LIST) {
  if (!kanjiVocabByJp.has(item.jp)) {
    kanjiVocabByJp.set(item.jp, item);
  }
}

export function lookupKanjiVocab(jp: string): KanjiVocabItem | undefined {
  return kanjiVocabByJp.get(jp.trim());
}

const KANJI_RE = /[\u4e00-\u9faf]/;

export function extractVocabKeysFromKanjiText(textWithOrWithoutRuby: string): string[] {
  const plain = textWithOrWithoutRuby.replace(/\[[^\]]*\]/g, '');
  const found = new Set<string>();
  for (const item of KANJI_VOCAB_LIST) {
    const key = item.jp.trim();
    if (!key) continue;
    const hasKanji = KANJI_RE.test(key);
    if (key.length < 2 && !hasKanji) continue;
    const isShortKana = /^[\u3041-\u309f]{1,2}$/.test(key);
    // Nur ganze Wörter zählen: 電車 soll nicht auch 車 als gelesen werten.
    for (let at = plain.indexOf(key); at >= 0; at = plain.indexOf(key, at + 1)) {
      const before = plain[at - 1] ?? '';
      const after = plain[at + key.length] ?? '';
      // „猫はいます“ enthält nicht das Wort はい.
      if (isShortKana && before !== '' && !/[\s、。！？「」『』（）・]/.test(before)) continue;
      if (KANJI_RE.test(key[0]) && KANJI_RE.test(before)) continue;
      if (KANJI_RE.test(key[key.length - 1]) && KANJI_RE.test(after)) continue;
      found.add(key);
      break;
    }
  }
  return Array.from(found);
}

export interface KnownVocabPayload {
  known: string[];
  learning: string[];
  updatedAt: string;
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

export function getVocabProgress(
  map: Record<string, VocabProgress>,
  key: string,
): VocabProgress {
  return (
    map[key] ?? {
      exposures: 0,
      lookups: 0,
      known: false,
      lastSeenAt: null,
    }
  );
}

export function isVocabKnown(map: Record<string, VocabProgress>, key: string): boolean {
  const entry = map[key];
  if (!entry) return false;
  return entry.known || entry.exposures >= 3;
}

export function countKnownVocab(map: Record<string, VocabProgress>): number {
  return Object.keys(map).filter((k) => isVocabKnown(map, k)).length;
}

export function recordVocabLookup(
  map: Record<string, VocabProgress>,
  key: string,
): Record<string, VocabProgress> {
  const clean = key.trim();
  if (!clean) return map;
  const prev = getVocabProgress(map, clean);
  return {
    ...map,
    [clean]: {
      exposures: 0,
      lookups: prev.lookups + 1,
      known: false,
      lastSeenAt: new Date().toISOString(),
    },
  };
}

export function recordVocabUnassistedExposure(
  map: Record<string, VocabProgress>,
  keys: string[],
): Record<string, VocabProgress> {
  if (keys.length === 0) return map;
  const now = new Date().toISOString();
  const next = { ...map };
  for (const raw of keys) {
    const clean = raw.trim();
    if (!clean) continue;
    const prev = getVocabProgress(next, clean);
    const exposures = prev.exposures + 1;
    const promoted = prev.known || exposures >= 3;
    next[clean] = {
      ...prev,
      exposures,
      lookups: promoted ? 0 : prev.lookups,
      known: promoted,
      lastSeenAt: now,
    };
  }
  return next;
}

export function setVocabKnownManual(
  map: Record<string, VocabProgress>,
  key: string,
  known: boolean,
): Record<string, VocabProgress> {
  const prev = getVocabProgress(map, key);
  return {
    ...map,
    [key]: {
      ...prev,
      known,
      lookups: known ? 0 : prev.lookups,
      exposures: known ? Math.max(prev.exposures, 3) : 0,
      lastSeenAt: new Date().toISOString(),
    },
  };
}

export function extractKnownAndLearningLists(
  vocabKnowledge: Record<string, VocabProgress>,
): { known: string[]; learning: string[] } {
  const known = new Set<string>();
  const learning = new Set<string>();
  for (const [key, entry] of Object.entries(vocabKnowledge)) {
    if (isVocabKnown(vocabKnowledge, key)) known.add(key);
    else if (entry.exposures > 0 || entry.lookups > 0) learning.add(key);
  }
  return { known: Array.from(known).sort(), learning: Array.from(learning).sort() };
}

export function mergeRemoteKnownVocab(
  local: Record<string, VocabProgress>,
  remote: KnownVocabPayload,
): Record<string, VocabProgress> {
  const next = { ...local };
  const now = remote.updatedAt || new Date().toISOString();
  // Ohne inhaltliche Änderung dieselbe Referenz zurückgeben, sonst löst jeder
  // eigene Snapshot den nächsten Push aus (Endlosschleife).
  let changed = false;
  for (const key of remote.known) {
    const prev = next[key];
    if (prev?.known && prev.exposures >= 3 && prev.lookups === 0) continue;
    changed = true;
    next[key] = {
      exposures: Math.max(prev?.exposures ?? 0, 3),
      lookups: 0,
      known: true,
      lastSeenAt: prev?.lastSeenAt ?? now,
    };
  }
  for (const key of remote.learning) {
    const prev = next[key];
    if (prev?.known || (prev?.exposures ?? 0) >= 1) continue;
    changed = true;
    next[key] = {
      exposures: Math.max(prev?.exposures ?? 0, 1),
      lookups: prev?.lookups ?? 0,
      known: false,
      lastSeenAt: prev?.lastSeenAt ?? now,
    };
  }
  return changed ? next : local;
}

let lastRemoteLists: { uid: string; signature: string } | null = null;

function listsSignature(known: string[], learning: string[]): string {
  return JSON.stringify([[...known].sort(), [...learning].sort()]);
}

export function subscribeKnownVocab(
  uid: string,
  onChange: (payload: KnownVocabPayload) => void,
): Unsubscribe {
  return onSnapshot(doc(db, 'users', uid, 'shared', 'knownVocab'), (snap) => {
    if (!snap.exists()) return;
    const data = snap.data();
    const known = Array.isArray(data.known) ? data.known.filter((x): x is string => typeof x === 'string') : [];
    const learning = Array.isArray(data.learning) ? data.learning.filter((x): x is string => typeof x === 'string') : [];
    lastRemoteLists = { uid, signature: listsSignature(known, learning) };
    onChange({
      known,
      learning,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    });
  });
}

export async function pushKnownVocabNow(
  uid: string,
  vocabKnowledge: Record<string, VocabProgress>,
): Promise<string> {
  const { known, learning } = extractKnownAndLearningLists(vocabKnowledge);
  const updatedAt = new Date().toISOString();
  const payload: KnownVocabPayload = { known, learning, updatedAt };
  try {
    localStorage.setItem(KNOWN_VOCAB_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
  await setDoc(doc(db, 'users', uid, 'shared', 'knownVocab'), payload, { merge: true });
  return updatedAt;
}

export function scheduleKnownVocabSync(
  uid: string | null,
  vocabKnowledge: Record<string, VocabProgress>,
): void {
  const { known, learning } = extractKnownAndLearningLists(vocabKnowledge);
  try {
    localStorage.setItem(
      KNOWN_VOCAB_CACHE_KEY,
      JSON.stringify({ known, learning, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // ignore
  }
  if (!uid) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  if (lastRemoteLists?.uid === uid && lastRemoteLists.signature === listsSignature(known, learning)) return;
  debounceTimer = setTimeout(() => {
    void pushKnownVocabNow(uid, vocabKnowledge).catch((err) =>
      console.warn('Kanji vocab sync deferred:', err),
    );
  }, 800);
}
