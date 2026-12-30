import { doc, onSnapshot, setDoc, Unsubscribe } from 'firebase/firestore';
import { KANJI_LIST } from '../data';
import { SHARED_VOCAB_LIST } from '../data/sharedVocab';
import { db } from '../firebase';
import { KanjiLevel, VocabProgress } from '../types/kanji';
import { countQuizAnswer, countUnassisted, isVocabDue as isEntryDue, KNOWN_AFTER, knownFromList, mergeVocabEntry, restartAfterLookup, restartManually } from './sharedVocabCount';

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
  return entry.known || entry.exposures >= KNOWN_AFTER;
}

/** Gekonnt, aber jetzt zur Wiederholung dran. */
export function isVocabDue(map: Record<string, VocabProgress>, key: string): boolean {
  return isEntryDue(map[key]);
}

export function countKnownVocab(map: Record<string, VocabProgress>): number {
  return Object.keys(map).filter((k) => isVocabKnown(map, k)).length;
}

export function recordVocabLookup(
  map: Record<string, VocabProgress>,
  key: string,
): Record<string, VocabProgress> {
  const clean = key.trim();
  return clean ? { ...map, [clean]: restartAfterLookup(map[clean]) } : map;
}

export function recordVocabQuiz(
  map: Record<string, VocabProgress>,
  key: string,
  isCorrect: boolean,
): Record<string, VocabProgress> {
  const clean = key.trim();
  return clean ? { ...map, [clean]: countQuizAnswer(map[clean], isCorrect) } : map;
}

export function recordVocabUnassistedExposure(
  map: Record<string, VocabProgress>,
  keys: string[],
): Record<string, VocabProgress> {
  const next = { ...map };
  let changed = false;
  for (const key of keys) {
    const clean = key.trim();
    if (!clean) continue;
    next[clean] = countUnassisted(next[clean]);
    changed = true;
  }
  return changed ? next : map;
}

export function setVocabKnownManual(
  map: Record<string, VocabProgress>,
  key: string,
  known: boolean,
): Record<string, VocabProgress> {
  const clean = key.trim();
  return clean ? { ...map, [clean]: restartManually(map[clean], known) } : map;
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

/**
 * Adds known words from the shared lists that are missing here. The lists carry no counts, so words still
 * being learned come from `subscribeOtherAppVocab`; an own entry is always more exact than the list.
 * Returns the same `local` reference without changes.
 */
export function mergeRemoteKnownVocab(
  local: Record<string, VocabProgress>,
  remote: KnownVocabPayload,
): Record<string, VocabProgress> {
  const missing = remote.known.map((raw) => raw.trim()).filter((key) => key && !local[key]);
  if (missing.length === 0) return local;
  const next = { ...local };
  for (const key of missing) next[key] = knownFromList();
  return next;
}

/** Adds up what both apps counted; looking a word up or marking it restarts the count in both. */
export function mergeVocabKnowledge(
  local: Record<string, VocabProgress>,
  remote: Record<string, VocabProgress>,
): Record<string, VocabProgress> {
  const next = { ...local };
  let changed = false;
  for (const [raw, r] of Object.entries(remote)) {
    const key = raw.trim();
    if (!key || !r || typeof r !== 'object') continue;
    const l = next[key];
    const merged = l ? mergeVocabEntry(l, r) : r;
    if (merged === l) continue;
    next[key] = merged;
    changed = true;
  }
  return changed ? next : local;
}

/** Was eine App vom gespeicherten Stand der anderen braucht. */
export interface OtherAppState {
  vocabKnowledge?: Record<string, VocabProgress>;
  resetAt?: string | null;
}

/**
 * Follows the vocabulary in the backup of the Bunpou-Trainer app. Unlike the plain lists in `shared/knownVocab`
 * it carries the counts, so reading or looking up a word there counts here as well.
 */
export function subscribeOtherAppVocab(
  uid: string,
  onChange: (remote: OtherAppState) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'apps', 'bunpou-trainer'),
    (snap) => {
      if (!snap.exists()) return;
      const { vocabKnowledge, resetAt } = snap.data() as OtherAppState;
      onChange({ vocabKnowledge, resetAt });
    },
    (err) => console.warn('Vocab listener paused/offline:', err),
  );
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
