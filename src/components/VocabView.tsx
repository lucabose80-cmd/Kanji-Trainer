import { CheckCircle2, HelpCircle, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getKanjiByChar, KANJI_LEVELS, LEVEL_LABELS } from '../data';
import { KanjiLevel, KanjiProgress, TtsSpeed, VocabProgress } from '../types/kanji';
import { triggerHaptic } from '../utils/haptics';
import { hasOnlyStartedKanji } from '../utils/kanjiSession';
import { getVocabProgress, isVocabDue, isVocabKnown, KANJI_VOCAB_LIST } from '../utils/vocabSync';
import { getVocabDueAt } from '../utils/sharedVocabCount';
import { KanaCheatSheetModal } from './KanaCheatSheetModal';
import { SpeakButton } from './SpeakButton';

type StatusFilter = 'all' | 'known' | 'learning' | 'new';

interface VocabViewProps {
  progressMap: Record<string, KanjiProgress>;
  vocabKnowledge: Record<string, VocabProgress>;
  ttsSpeed: TtsSpeed;
  onToggleKnown: (key: string, known: boolean) => void;
  synced: boolean;
  hapticsEnabled?: boolean;
  onVocabQuiz: (key: string, isCorrect: boolean) => void;
  onRecordAnswer?: (correct: boolean) => void;
}

export interface VocabRow {
  key: string;
  reading: string;
  de: string;
  level: KanjiLevel | 'SYNC';
  status: 'known' | 'learning' | 'new';
  progress: VocabProgress;
  /** Gekonnt, aber jetzt zur Wiederholung dran. */
  due?: boolean;
}

interface VocabQuizQuestion {
  key: string;
  reading: string;
  de: string;
  choices: string[];
}

/** Einzelne Bedeutungen ohne Zusätze: „Essen (höflich)“ und „Reis / Essen“ teilen sich „essen“. */
export function getGlossParts(de: string): string[] {
  return de
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean);
}

const getSortDate = ({ due, progress }: VocabRow) => (due ? getVocabDueAt(progress) : progress.lastSeenAt) ?? '';

/** Zusätze wie „(ついたち: der Erste)“ würden in den Antworten eine Lesung verraten. */
const withoutKanaNote = (de: string) => de.replace(/\s*\([^)]*[\p{Script=Hiragana}\p{Script=Katakana}][^)]*\)/gu, '');

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Mehr noch nie gesehene Wörter stellt ein Quiz nicht auf einmal vor. */
const MAX_NEW_QUIZ_WORDS = 5;

export function buildVocabQuiz(
  rows: VocabRow[],
  levelFilter: 'all' | KanjiLevel,
  seed: number,
  count = 10,
  maxNew = count,
  /** Schränkt ein, wonach gefragt wird; falsche Antworten kommen weiter aus allen Wörtern. */
  canAsk: (row: VocabRow) => boolean = () => true,
): VocabQuizQuestion[] {
  const pool = rows.filter((r) => r.level !== 'SYNC' && (levelFilter === 'all' || r.level === levelFilter));
  if (pool.length < 4) return [];
  const rank = (r: VocabRow) => (r.due ? 0 : r.status === 'learning' ? 1 : r.status === 'new' ? 2 : 3);
  // Innerhalb einer Stufe das am längsten nicht Gesehene zuerst; gleich Altes mischen,
  // sonst fragt jedes Quiz dieselben ersten neuen Wörter ab
  const sorted = pool
    .filter(canAsk)
    .map((row) => ({ row, order: Math.random() }))
    .sort(
      (a, b) =>
        rank(a.row) - rank(b.row) ||
        getSortDate(a.row).localeCompare(getSortDate(b.row)) ||
        a.order - b.order,
    )
    .map((entry) => entry.row);
  const tooNew = sorted.filter((row) => row.status === 'new').slice(maxNew);
  const picked = sorted.filter((row) => !tooNew.includes(row)).slice(0, count);
  return picked.map((item, qi) => {
    const distractors: string[] = [];
    const taken = new Set(getGlossParts(item.de));
    let cursor = (seed + qi * 17 + 3) % pool.length;
    // Eine zur Wortzahl teilerfremde Schrittweite kommt an jedem Wort vorbei.
    let step = 1 + ((seed * 7 + qi * 31) % 53);
    while (gcd(step, pool.length) !== 1) step += 1;
    for (let guard = 0; distractors.length < 3 && guard < pool.length; guard += 1) {
      const cand = pool[cursor % pool.length];
      if (cand && !getGlossParts(cand.de).some((part) => taken.has(part))) {
        getGlossParts(cand.de).forEach((part) => taken.add(part));
        distractors.push(cand.de);
      }
      cursor += step;
    }
    const answer = withoutKanaNote(item.de);
    const choices = [answer, ...distractors.map(withoutKanaNote)].sort((a, b) => a.localeCompare(b));
    return { key: item.key, reading: item.reading, de: answer, choices };
  });
}

export function VocabView({
  progressMap,
  vocabKnowledge,
  ttsSpeed,
  onToggleKnown,
  synced,
  hapticsEnabled = false,
  onVocabQuiz,
  onRecordAnswer,
}: VocabViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | KanjiLevel>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(60);
  const [kanaOpen, setKanaOpen] = useState(false);
  const [quizActive, setQuizActive] = useState(false);
  const [quizSeed, setQuizSeed] = useState(1);
  const [quizQuestions, setQuizQuestions] = useState<VocabQuizQuestion[]>([]);
  const [quizNewWords, setQuizNewWords] = useState<VocabQuizQuestion[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);

  const rows = useMemo(() => {
    const byKey = new Map<string, VocabRow>();

    for (const item of KANJI_VOCAB_LIST) {
      const progress = getVocabProgress(vocabKnowledge, item.jp);
      const known = isVocabKnown(vocabKnowledge, item.jp);
      const status = known ? 'known' : progress.exposures > 0 || progress.lookups > 0 ? 'learning' : 'new';
      const due = isVocabDue(vocabKnowledge, item.jp);
      byKey.set(item.jp, { key: item.jp, reading: item.reading, de: item.de, level: item.level, status, progress, due });
    }

    for (const [key, progress] of Object.entries(vocabKnowledge)) {
      if (byKey.has(key)) continue;
      const known = isVocabKnown(vocabKnowledge, key);
      const status = known ? 'known' : progress.exposures > 0 || progress.lookups > 0 ? 'learning' : 'new';
      const kanji = getKanjiByChar(key);
      byKey.set(key, { key, reading: '', de: kanji ? kanji.meaningDe.join(' / ') : 'Aus Bunpou-Trainer / Übung', level: 'SYNC', status, progress });
    }

    return Array.from(byKey.values());
  }, [vocabKnowledge]);

  const counts = useMemo(
    () => ({
      known: rows.filter((r) => r.status === 'known').length,
      learning: rows.filter((r) => r.status === 'learning').length,
      new: rows.filter((r) => r.status === 'new').length,
      due: rows.filter((r) => r.due).length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (levelFilter !== 'all' && r.level !== levelFilter) return false;
      if (filter !== 'all' && r.status !== filter) return false;
      if (!q) return true;
      return r.key.toLowerCase().includes(q) || r.reading.toLowerCase().includes(q) || r.de.toLowerCase().includes(q);
    });
  }, [rows, filter, levelFilter, query]);

  const visibleRows = filtered.slice(0, visibleCount);
  const remaining = filtered.length - visibleRows.length;

  const startQuiz = () => {
    const nextSeed = quizSeed + 1;
    setQuizSeed(nextSeed);
    const questions = buildVocabQuiz(rows, levelFilter, nextSeed, 10, MAX_NEW_QUIZ_WORDS, (row) =>
      hasOnlyStartedKanji(row.key, progressMap),
    );
    const isNew = new Set(rows.filter((r) => r.status === 'new').map((r) => r.key));
    setQuizQuestions(questions);
    setQuizNewWords(questions.filter((q) => isNew.has(q.key)));
    setQuizIdx(0);
    setQuizPicked(null);
    setQuizScore(0);
    setQuizActive(true);
  };

  const currentQuizQ = quizQuestions[quizIdx];
  // Auch Anhören verrät die Lesung, deshalb kommt beides erst mit der Antwort.
  const showQuizReading = !!currentQuizQ && (!!quizPicked || currentQuizQ.reading === currentQuizQ.key);
  const quizDone = quizActive && quizQuestions.length > 0 && quizIdx >= quizQuestions.length;

  const handleQuizPick = (choice: string) => {
    if (!currentQuizQ || quizPicked) return;
    const ok = choice === currentQuizQ.de;
    setQuizPicked(choice);
    if (ok) setQuizScore((s) => s + 1);
    onVocabQuiz(currentQuizQ.key, ok);
    onRecordAnswer?.(ok);
    triggerHaptic(ok ? 'success' : 'error', hapticsEnabled);
  };

  return (
    <div className="stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <h1>Vokabel-Status</h1>
          <p className="muted">
            {counts.known} bekannt · {counts.learning} am Lernen · {counts.new} neu
            {counts.due > 0 && ` · ${counts.due} zur Wiederholung`}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={quizActive ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '6px 11px', fontSize: '0.78rem' }}
            onClick={() => (quizActive ? setQuizActive(false) : startQuiz())}
          >
            <HelpCircle size={14} /> {quizActive ? 'Quiz schließen' : 'Vokabel-Quiz'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 11px', fontSize: '0.78rem' }}
            onClick={() => setKanaOpen(true)}
          >
            あ/ア Kana
          </button>
          {synced && <span className="sync-pill">Sync aktiv</span>}
        </div>
      </div>

      {quizActive && (
        <section className="card stack" style={{ gap: 12 }}>
          {quizQuestions.length === 0 ? (
            <p className="muted">Noch keine Wörter, deren Kanji du alle schon geübt hast. Lerne zuerst ein paar Kanji in der Tages-Session.</p>
          ) : quizNewWords.length > 0 ? (
            <>
              <h2 style={{ margin: 0 }}>{quizNewWords.length === 1 ? 'Neues Wort' : 'Neue Wörter'}</h2>
              <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
                Schau sie dir kurz an, danach fragt das Quiz sie ab.
              </p>
              {quizNewWords.map((q) => (
                <div key={q.key} style={{ background: 'var(--surface-2)', padding: '8px 12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span>
                    <strong>{q.key}</strong>{q.reading && q.reading !== q.key && ` · ${q.reading}`}
                    <span className="muted" style={{ display: 'block', fontSize: '0.88rem' }}>{q.de}</span>
                  </span>
                  <SpeakButton text={q.reading || q.key} speed={ttsSpeed} compact />
                </div>
              ))}
              <button type="button" className="btn-primary" onClick={() => setQuizNewWords([])}>
                Quiz starten
              </button>
            </>
          ) : quizDone ? (
            <div className="stack" style={{ gap: 10, textAlign: 'center', alignItems: 'center' }}>
              <h2 style={{ margin: 0 }}>
                {quizScore} von {quizQuestions.length} richtig!
              </h2>
              <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
                Richtig beantwortete Wörter zählen für die 3×-Regel.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button type="button" className="btn-secondary" onClick={startQuiz}>
                  <RotateCcw size={15} /> Nochmal
                </button>
                <button type="button" className="btn-primary" onClick={() => setQuizActive(false)}>
                  Zur Liste
                </button>
              </div>
            </div>
          ) : currentQuizQ ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="eyebrow">
                  Vokabel-Quiz · {quizIdx + 1} / {quizQuestions.length}
                </span>
                {showQuizReading && (
                  <SpeakButton text={currentQuizQ.reading || currentQuizQ.key} speed={ttsSpeed} compact />
                )}
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, textAlign: 'center', padding: '8px 0' }}>
                {currentQuizQ.key}
                {showQuizReading && currentQuizQ.reading && (
                  <div className="muted" style={{ fontSize: '0.88rem', fontWeight: 400, marginTop: 2 }}>
                    {currentQuizQ.reading}
                  </div>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                {currentQuizQ.choices.map((c) => {
                  const isPicked = quizPicked === c;
                  const isRight = c === currentQuizQ.de;
                  return (
                    <button
                      key={c}
                      type="button"
                      className="btn-secondary"
                      style={{
                        padding: '10px 12px',
                        textAlign: 'left',
                        borderColor: quizPicked
                          ? isRight
                            ? 'var(--matcha, #16a34a)'
                            : isPicked
                              ? 'var(--hanko, #dc2626)'
                              : undefined
                          : undefined,
                        background: quizPicked
                          ? isRight
                            ? 'var(--matcha-soft, rgba(22,163,74,0.14))'
                            : isPicked
                              ? 'var(--hanko-soft, rgba(220,38,38,0.12))'
                              : undefined
                          : undefined,
                      }}
                      onClick={() => handleQuizPick(c)}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
              {quizPicked && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, color: quizPicked === currentQuizQ.de ? 'var(--matcha, #16a34a)' : 'var(--hanko, #dc2626)' }}>
                    {quizPicked === currentQuizQ.de ? '✓ Richtig!' : `✗ Richtig: ${currentQuizQ.de}`}
                  </span>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      setQuizPicked(null);
                      setQuizIdx((i) => i + 1);
                    }}
                  >
                    Weiter
                  </button>
                </div>
              )}
            </>
          ) : null}
        </section>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="search"
          className="search-input"
          style={{ flex: 1, minWidth: 200 }}
          placeholder="Suche nach Wort, Lesung oder Bedeutung …"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setVisibleCount(60); }}
          aria-label="Vokabeln durchsuchen"
        />
        <div className="segmented" role="group" aria-label="Level filtern">
          {(['all', ...KANJI_LEVELS] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={levelFilter === lvl ? 'active' : ''}
              onClick={() => { setLevelFilter(lvl); setVisibleCount(60); }}
            >
              {LEVEL_LABELS[lvl]}
            </button>
          ))}
        </div>
      </div>

      <div className="segmented" style={{ width: '100%' }}>
        {(
          [
            { id: 'all', label: `Alle (${rows.length})` },
            { id: 'known', label: `Bekannt (${counts.known})` },
            { id: 'learning', label: `Lernen (${counts.learning})` },
            { id: 'new', label: `Neu (${counts.new})` },
          ] as { id: StatusFilter; label: string }[]
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            style={{ flex: 1, fontSize: '0.78rem', padding: '7px 8px' }}
            className={filter === opt.id ? 'active' : ''}
            onClick={() => { setFilter(opt.id); setVisibleCount(60); }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="muted" style={{ textAlign: 'center', padding: '24px 0' }}>Keine Vokabeln gefunden.</p>
      )}

      <div className="stack" style={{ gap: 8 }}>
        {visibleRows.map((row) => (
          <div key={row.key} className="word-row" style={{ alignItems: 'center', padding: '12px 14px', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className={`badge badge-${row.level === 'SYNC' ? 'n5' : row.level.toLowerCase()}`}>{row.level === 'SYNC' ? 'SYNC' : LEVEL_LABELS[row.level]}</span>
                <span className="word-jp" style={{ fontSize: '1.05rem' }}>{row.key}</span>
                {row.reading && <span className="muted" style={{ fontSize: '0.82rem' }}>{row.reading}</span>}
              </div>
              <span className="muted" style={{ fontSize: '0.84rem' }}>{row.de}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <SpeakButton text={row.reading || row.key} speed={ttsSpeed} compact />
              <button
                type="button"
                className="pill-toggle"
                aria-pressed={row.status === 'known'}
                onClick={() => onToggleKnown(row.key, row.status !== 'known')}
              >
                <CheckCircle2 size={14} /> {row.status === 'known' ? 'Bekannt' : 'Kann ich'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {remaining > 0 && (
        <button
          type="button"
          className="btn-secondary"
          style={{ alignSelf: 'center', minWidth: 220 }}
          onClick={() => setVisibleCount((c) => c + 60)}
        >
          Weitere {Math.min(60, remaining)} anzeigen (noch {remaining})
        </button>
      )}

      <KanaCheatSheetModal open={kanaOpen} onClose={() => setKanaOpen(false)} ttsSpeed={ttsSpeed} />
    </div>
  );
}
