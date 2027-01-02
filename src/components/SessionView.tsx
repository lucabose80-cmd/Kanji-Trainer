import { ArrowLeft, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getKanjiByChar, LEVEL_LABELS } from '../data';
import { JlptLevel, KanjiProgress, KanjiSessionCard, TtsSpeed } from '../types/kanji';
import { DailyExtra } from '../utils/dailyExtras';
import { getQuizMeaning, isKanjiLearned } from '../utils/kanjiSession';
import {
  evaluateAllReadings,
  evaluateWordReading,
  evaluateWrittenReadings,
  getAllKanjiReadings,
} from '../utils/readingEvaluator';
import { describeSoundChanges, getPracticeWords } from '../utils/soundChange';
import {
  formatReadingsForTts,
  getKanjiReadingsSpeakText,
  speakJapanese,
  stopSpeaking,
  unlockWebTts,
} from '../utils/tts';
import { CatchUpSummary } from './CatchUpSummary';
import { DailyExtraCard } from './DailyExtraCard';
import { DrawingPad } from './DrawingPad';
import { JapaneseInput } from './JapaneseInput';
import { ReadingList } from './ReadingList';
import { SoundChangeInfo } from './SoundChangeInfo';
import { SpeakButton } from './SpeakButton';
import { StageNote } from './StageNote';

const TYPE_LABELS = {
  meaning: 'Bedeutung',
  all_readings: 'Alle Lesungen',
  reading: 'Lesungen schreiben',
  word_reading: 'Wort lesen',
  context: 'Kanji erkennen',
  draw: 'Zeichen üben',
} as const;

interface SessionViewProps {
  cards: KanjiSessionCard[];
  /** Übungen nach den Kanji-Karten, nur in der Tages-Session. */
  extras: DailyExtra[];
  onPracticeAnswer: (correct: boolean) => void;
  onCompletePassage: (passageId: string, score: number, total: number) => void;
  progressMap: Record<string, KanjiProgress>;
  seenIntroIds: string[];
  onMarkIntroSeen: (char: string) => void;
  romajiEnabled: boolean;
  ttsSpeed: TtsSpeed;
  autoSpeak: boolean;
  /** `isRepeat`: Wiederholung nach einem Fehler, sie zählt nur als Übung. */
  onResult: (char: string, isCorrect: boolean, isRepeat: boolean) => void;
  onToggleLearned: (char: string, learned: boolean) => void;
  onExit: () => void;
  onRestart: () => void;
  levelCheckLevel?: JlptLevel;
  /** Aufhol-Runde nach einer Pause: so viel ist danach noch zu prüfen. */
  catchUpPending?: number;
  onPassLevelCheck?: (level: JlptLevel) => void;
  onVocabLookup: (key: string) => void;
  onVocabQuiz: (key: string, isCorrect: boolean) => void;
  onVocabUnassisted: (keys: string[]) => void;
}

export function SessionView({
  cards: initialCards,
  extras,
  onPracticeAnswer,
  onCompletePassage,
  progressMap,
  seenIntroIds,
  onMarkIntroSeen,
  romajiEnabled,
  ttsSpeed,
  autoSpeak,
  onResult,
  onToggleLearned,
  onExit,
  onRestart,
  levelCheckLevel,
  catchUpPending,
  onPassLevelCheck,
  onVocabLookup,
  onVocabQuiz,
  onVocabUnassisted,
}: SessionViewProps) {
  const [cards, setCards] = useState(initialCards);
  const [index, setIndex] = useState(0);
  const [readingInput, setReadingInput] = useState('');
  const [foundReadings, setFoundReadings] = useState<string[]>([]);
  const [readingHint, setReadingHint] = useState('');
  const [introducedChars, setIntroducedChars] = useState<Set<string>>(() => new Set());
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [selectedReadings, setSelectedReadings] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    msg: string;
    note?: string;
    /** Nur bei Lesungs-Karten: was nicht genannt wurde und was falsch war. */
    readings?: { missing: string[]; extra: string[] };
  } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [forgotten, setForgotten] = useState<string[]>([]);
  const lastAutoSpokenKeyRef = useRef<string | null>(null);
  const checkSavedRef = useRef(false);

  const card = cards[index];
  const kanji = card ? getKanjiByChar(card.char) : undefined;
  const total = cards.length + extras.length;
  const extra = index >= cards.length ? extras[index - cards.length] : undefined;
  const isFinished = index >= total;
  const isRepeat = index >= initialCards.length && !extra;
  const kProg = kanji ? progressMap[kanji.char] : undefined;
  const needsKanjiIntro =
    !levelCheckLevel &&
    !!kanji &&
    !feedback &&
    !introducedChars.has(kanji.char) &&
    !seenIntroIds.includes(kanji.char) &&
    (kProg?.srsStage ?? 0) < 2 &&
    !kProg?.manualLearned;
  const targetWord =
    card?.type === 'word_reading' && kanji
      ? getPracticeWords(kanji)[card.wordIndex ?? 0] ?? kanji.words[0]
      : undefined;

  useEffect(() => {
    if (!isFinished || !levelCheckLevel || checkSavedRef.current) return;
    const pct = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
    if (pct >= 80) {
      checkSavedRef.current = true;
      onPassLevelCheck?.(levelCheckLevel);
    }
  }, [isFinished, levelCheckLevel, answeredCount, correctCount, onPassLevelCheck]);

  useEffect(() => {
    unlockWebTts();
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (isFinished || !autoSpeak || !needsKanjiIntro || !kanji) return;
    const key = `intro:${kanji.char}:${index}`;
    if (lastAutoSpokenKeyRef.current === key) return;
    const text = getKanjiReadingsSpeakText(kanji);
    if (text) {
      lastAutoSpokenKeyRef.current = key;
      speakJapanese(text, ttsSpeed);
    }
  }, [autoSpeak, index, isFinished, kanji, needsKanjiIntro, ttsSpeed]);

  const handleExit = () => {
    stopSpeaking();
    onExit();
  };

  const handleRestart = () => {
    stopSpeaking();
    onRestart();
  };

  if (isFinished && catchUpPending !== undefined) {
    return (
      <CatchUpSummary
        answered={answeredCount}
        correct={correctCount}
        forgotten={forgotten}
        pendingCount={catchUpPending}
        onContinue={handleRestart}
        onExit={handleExit}
      />
    );
  }

  if (isFinished) {
    const pct = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
    const passedCheck = Boolean(levelCheckLevel && pct >= 80);
    return (
      <div className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
        <div className="summary-stamp">{levelCheckLevel ? (passedCheck ? '合' : '再') : '完'}</div>
        <h1>
          {levelCheckLevel
            ? passedCheck
              ? `${levelCheckLevel}-Test bestanden!`
              : `${levelCheckLevel}-Test noch nicht bestanden`
            : 'Session geschafft!'}
        </h1>
        <p className="muted">
          {answeredCount > 0
            ? `${correctCount} von ${answeredCount} richtig (${pct} %).`
            : 'Alle Kanji als bekannt markiert.'}
          {levelCheckLevel && !passedCheck
            ? ' Ab 80 % gilt der Test als bestanden.'
            : ' Gelernte Kanji werden automatisch synchronisiert.'}
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn-secondary" onClick={handleRestart}>
            <RotateCcw size={16} /> Noch eine Runde
          </button>
          <button type="button" className="btn-primary" onClick={handleExit}>Zur Startseite</button>
        </div>
      </div>
    );
  }

  if (extra) {
    return (
      <div className="stack">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" className="icon-btn" onClick={handleExit} aria-label="Session beenden">
            <ArrowLeft size={18} />
          </button>
          <div className="progress-track" style={{ flex: 1 }}>
            <div className="progress-fill" style={{ width: `${Math.round((index / total) * 100)}%` }} />
          </div>
          <span className="muted" style={{ fontWeight: 700, fontSize: '0.84rem' }}>{index + 1} / {total}</span>
        </div>
        <DailyExtraCard
          key={extra.id}
          extra={extra}
          progressMap={progressMap}
          romajiEnabled={romajiEnabled}
          ttsSpeed={ttsSpeed}
          nextLabel={index + 1 >= total ? 'Ergebnis ansehen' : 'Weiter'}
          onAnswer={(ok) => {
            setAnsweredCount((c) => c + 1);
            if (ok) setCorrectCount((c) => c + 1);
            onPracticeAnswer(ok);
          }}
          onVocabLookup={onVocabLookup}
          onVocabQuiz={(key, ok) => {
            if (!ok) setForgotten((prev) => [...prev, key]);
            onVocabQuiz(key, ok);
          }}
          onVocabUnassisted={onVocabUnassisted}
          onCompletePassage={onCompletePassage}
          onNext={() => {
            setIndex((i) => i + 1);
            window.scrollTo(0, 0);
          }}
        />
      </div>
    );
  }

  if (!card || !kanji) return null;

  const feedbackSpeakText =
    card.type === 'word_reading' && targetWord
      ? targetWord.reading || targetWord.jp
      : card.type === 'all_readings'
        ? formatReadingsForTts(getAllKanjiReadings(kanji))
        : getKanjiReadingsSpeakText(kanji);

  const finish = (ok: boolean, msg: string, note?: string, readings?: { missing: string[]; extra: string[] }) => {
    setFeedback({ ok, msg, note, readings });
    // Für das Ergebnis zählt nur der erste Versuch.
    if (!isRepeat) {
      setAnsweredCount((c) => c + 1);
      if (ok) setCorrectCount((c) => c + 1);
      else setForgotten((prev) => [...prev, kanji.char]);
    }
    if (!ok && !isRepeat && !levelCheckLevel && catchUpPending === undefined) {
      setCards((prev) => [...prev, { ...card, id: `${card.id}-again` }]);
    }
    onResult(kanji.char, ok, isRepeat);
    if (autoSpeak && feedbackSpeakText) {
      speakJapanese(feedbackSpeakText, ttsSpeed);
    }
  };

  const handleChoice = (choice: string) => {
    if (feedback) return;
    setSelectedChoice(choice);
    const expected = card.type === 'meaning' ? getQuizMeaning(kanji.meaningDe[0]) : kanji.char;
    const ok = choice === expected;
    finish(ok, ok ? 'Richtig!' : `Richtige Antwort: ${expected}`);
  };

  const handleCheckAllReadings = () => {
    if (feedback || selectedReadings.length === 0) return;
    const res = evaluateAllReadings(kanji, selectedReadings);
    finish(res.ok, res.msg, undefined, res);
  };

  const readingCount = getAllKanjiReadings(kanji).length;
  const missingReadings = feedback?.readings?.missing ?? [];
  const missingTitle =
    missingReadings.length === 0
      ? undefined
      : readingCount === 1
        ? 'Die richtige Lesung ist:'
        : missingReadings.length === 1
          ? 'Diese Lesung hat gefehlt:'
          : `Diese ${missingReadings.length} Lesungen haben gefehlt:`;

  /** Jede Eingabe wird einzeln geprüft. Fertig ist die Karte, wenn alle Lesungen dastehen, eine falsch ist oder man aufgibt. */
  const handleCheckReading = (giveUp = false) => {
    if (feedback || (!giveUp && !readingInput.trim())) return;
    const res = evaluateWrittenReadings(kanji, readingInput, foundReadings);
    setFoundReadings(res.found);
    if (res.ok || res.extra.length > 0 || giveUp) {
      setReadingHint('');
      finish(res.ok, res.msg, res.note, res);
      return;
    }
    setReadingInput('');
    setReadingHint(res.note);
  };

  const handleCheckWordReading = () => {
    if (feedback || !targetWord) return;
    const res = evaluateWordReading(targetWord, readingInput);
    if (res.ok) {
      onVocabUnassisted([targetWord.jp]);
    } else {
      onVocabLookup(targetWord.jp);
    }
    const changes = describeSoundChanges(targetWord.jp, targetWord.reading);
    finish(res.ok, res.msg, changes && `Lautwechsel: ${changes}`);
  };

  const handleForgotten = () => {
    if (feedback) return;
    if (card.type === 'reading') {
      handleCheckReading(true);
    } else if (targetWord) {
      onVocabLookup(targetWord.jp);
      finish(false, `Richtige Lesung: ${targetWord.reading}`);
    } else {
      finish(false, `Richtige Antwort: ${getQuizMeaning(kanji.meaningDe[0])}`);
    }
  };

  const learned = isKanjiLearned(progressMap[kanji.char]);
  const progressPct = Math.round(((index + (feedback ? 1 : 0)) / Math.max(1, total)) * 100);

  const handleNext = () => {
    stopSpeaking();
    const nextIndex = index + 1;
    const upcomingCard = cards[nextIndex];
    const upcomingKanji = upcomingCard ? getKanjiByChar(upcomingCard.char) : undefined;
    setIndex(nextIndex);
    // Zusammen mit dem Index zurücksetzen, damit die neue Karte nie kurz die alte Lösung zeigt
    setReadingInput('');
    setFoundReadings([]);
    setReadingHint('');
    setSelectedChoice(null);
    setSelectedReadings([]);
    setFeedback(null);
    window.scrollTo(0, 0);
    if (!upcomingKanji || !autoSpeak) return;

    const upcomingProg = progressMap[upcomingKanji.char];
    const upcomingNeedsIntro =
      !levelCheckLevel &&
      !introducedChars.has(upcomingKanji.char) &&
      !seenIntroIds.includes(upcomingKanji.char) &&
      (upcomingProg?.srsStage ?? 0) < 2 &&
      !upcomingProg?.manualLearned;

    if (upcomingNeedsIntro) {
      const text = getKanjiReadingsSpeakText(upcomingKanji);
      if (text) {
        lastAutoSpokenKeyRef.current = `intro:${upcomingKanji.char}:${nextIndex}`;
        speakJapanese(text, ttsSpeed);
      }
    }
  };

  if (needsKanjiIntro) {
    const introSpeakText = getKanjiReadingsSpeakText(kanji);
    return (
      <div className="stack">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" className="icon-btn" onClick={handleExit} aria-label="Session beenden">
            <ArrowLeft size={18} />
          </button>
          <div className="progress-track" style={{ flex: 1 }}>
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <span className="muted" style={{ fontWeight: 700, fontSize: '0.84rem' }}>{index + 1} / {total}</span>
        </div>

        <article className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className={`badge badge-${kanji.level.toLowerCase()}`}>{LEVEL_LABELS[kanji.level]}</span>
              <span className="badge" style={{ background: 'var(--surface-2)' }}>Neues Kanji</span>
              <span className="badge" style={{ background: 'var(--surface-2)' }}>{kanji.strokes} {kanji.strokes === 1 ? 'Strich' : 'Striche'}</span>
            </div>
          </div>

          <div className="kanji-hero-char">{kanji.char}</div>
          <h2 style={{ textAlign: 'center' }}>{kanji.meaningDe.join(' / ')}</h2>
          {introSpeakText && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
              <SpeakButton text={introSpeakText} speed="normal" label="Anhören" />
              <SpeakButton text={introSpeakText} speed="slow" label="Langsam" />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            <div style={{ background: 'var(--surface-2)', padding: '10px 12px', borderRadius: 10, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4px 8px' }}>
              <div className="eyebrow" style={{ flex: '1 0 100%' }}>Kun (allein)</div>
              <div style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: '0.96rem' }}><ReadingList readings={kanji.kunyomi} /></div>
              {kanji.kunyomi.length > 0 && (
                <SpeakButton text={formatReadingsForTts(kanji.kunyomi)} speed={ttsSpeed} compact />
              )}
            </div>
            <div style={{ background: 'var(--surface-2)', padding: '10px 12px', borderRadius: 10, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4px 8px' }}>
              <div className="eyebrow" style={{ flex: '1 0 100%' }}>On (Komposita)</div>
              <div style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: '0.96rem' }}><ReadingList readings={kanji.onyomi} /></div>
              {kanji.onyomi.length > 0 && (
                <SpeakButton text={formatReadingsForTts(kanji.onyomi)} speed={ttsSpeed} compact />
              )}
            </div>
          </div>

          <div style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>
            <strong>Erklärung / Merkhilfe:</strong> {kanji.mnemonicDe}
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <div className="eyebrow">Wichtige Wörter</div>
            {kanji.words.slice(0, 3).map((w) => (
              <div key={w.jp} style={{ background: 'var(--surface-2)', padding: '8px 12px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span><strong>{w.jp}</strong> · {w.reading}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="muted">{w.de}</span>
                  <SpeakButton text={w.reading || w.jp} speed={ttsSpeed} compact />
                </div>
              </div>
            ))}
          </div>

          <SoundChangeInfo char={kanji.char} ttsSpeed={ttsSpeed} />

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ flex: 1 }}
              onClick={() => {
                onToggleLearned(kanji.char, true);
                onMarkIntroSeen(kanji.char);
                setIntroducedChars((prev) => new Set(prev).add(kanji.char));
                handleNext();
              }}
            >
              Kann ich schon
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 2 }}
              onClick={() => {
                stopSpeaking();
                onMarkIntroSeen(kanji.char);
                setIntroducedChars((prev) => new Set(prev).add(kanji.char));
              }}
            >
              Gemerkt – jetzt abfragen!
            </button>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="stack">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button type="button" className="icon-btn" onClick={handleExit} aria-label="Session beenden">
          <ArrowLeft size={18} />
        </button>
        <div className="progress-track" style={{ flex: 1 }}>
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div style={{ textAlign: 'right' }}>
          <span className="muted" style={{ fontWeight: 700, fontSize: '0.84rem' }}>{index + 1} / {total}</span>
          <StageNote stage={kProg?.srsStage ?? 0} subject={kanji.char} />
        </div>
      </div>

      <article className="card stack">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <span className={`badge badge-${kanji.level.toLowerCase()}`}>{LEVEL_LABELS[kanji.level]}</span>
            <span className="badge" style={{ background: 'var(--surface-2)' }}>{TYPE_LABELS[card.type]}</span>
            {isRepeat && <span className="badge" style={{ background: 'var(--surface-2)' }}>Noch einmal</span>}
          </div>
          <button
            type="button"
            className="pill-toggle"
            aria-pressed={learned}
            onClick={() => onToggleLearned(kanji.char, !learned)}
          >
            <CheckCircle2 size={14} /> {learned ? 'Gelernt' : 'Abhaken'}
          </button>
        </div>

        {(card.type === 'meaning' || card.type === 'reading' || card.type === 'all_readings') && (
          <div className="kanji-hero-char">{kanji.char}</div>
        )}

        {card.type === 'all_readings' && card.choices && (
          <>
            {feedback && (
              <p className="muted" style={{ textAlign: 'center', marginTop: -8, fontSize: '0.9rem' }}>
                Bedeutung: <strong>{kanji.meaningDe.join(' / ')}</strong>
              </p>
            )}
            <h2 style={{ textAlign: 'center' }}>Wähle alle relevanten Lesungen aus</h2>
            <p className="muted" style={{ textAlign: 'center', marginTop: -6, fontSize: '0.82rem' }}>
              Kun-Lesungen in Hiragana · On-Lesungen in Katakana
            </p>
            <div className="choices-grid">
              {card.choices.map((r) => {
                const expectedSet = new Set(getAllKanjiReadings(kanji));
                const isSelected = selectedReadings.includes(r);
                const isExpected = expectedSet.has(r);
                let cls = 'choice-btn reading-choice';
                let dim = false;
                if (!feedback) {
                  if (isSelected) cls += ' selected';
                } else if (isExpected && isSelected) {
                  cls += ' correct';
                } else if (isExpected && !isSelected) {
                  cls += ' missed';
                } else if (!isExpected && isSelected) {
                  cls += ' wrong';
                } else {
                  dim = true;
                }
                return (
                  <button
                    key={r}
                    type="button"
                    className={cls}
                    style={dim ? { opacity: 0.55 } : undefined}
                    aria-pressed={isSelected}
                    disabled={!!feedback}
                    onClick={() =>
                      setSelectedReadings((prev) =>
                        prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
                      )
                    }
                  >
                    {r}
                  </button>
                );
              })}
            </div>
            {!feedback && (
              <button
                type="button"
                className="btn-primary"
                disabled={selectedReadings.length === 0}
                onClick={handleCheckAllReadings}
              >
                Prüfen
              </button>
            )}
          </>
        )}

        {card.type === 'meaning' && card.choices && (
          <>
            <h2 style={{ textAlign: 'center' }}>Was bedeutet dieses Kanji?</h2>
            <div className="choices-grid">
              {card.choices.map((ch) => {
                const isRight = ch === getQuizMeaning(kanji.meaningDe[0]);
                const cls =
                  feedback && isRight
                    ? 'choice-btn correct'
                    : feedback && selectedChoice === ch && !isRight
                      ? 'choice-btn wrong'
                      : 'choice-btn';
                return (
                  <button key={ch} type="button" className={cls} disabled={!!feedback} onClick={() => handleChoice(ch)}>
                    {ch}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {card.type === 'context' && card.choices && (
          <>
            <h2 style={{ textAlign: 'center' }}>
              Welches Kanji bedeutet „{kanji.meaningDe.map(getQuizMeaning).join(' / ')}“?
            </h2>
            <div className="choices-grid">
              {card.choices.map((ch) => {
                const isRight = ch === kanji.char;
                const cls =
                  feedback && isRight
                    ? 'choice-btn kanji-choice correct'
                    : feedback && selectedChoice === ch && !isRight
                      ? 'choice-btn kanji-choice wrong'
                      : 'choice-btn kanji-choice';
                return (
                  <button key={ch} type="button" className={cls} disabled={!!feedback} onClick={() => handleChoice(ch)}>
                    {ch}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {card.type === 'reading' && (
          <>
            {feedback && (
              <p className="muted" style={{ textAlign: 'center', marginTop: -8, fontSize: '0.9rem' }}>
                Bedeutung: <strong>{kanji.meaningDe.join(' / ')}</strong>
              </p>
            )}
            <h2 style={{ textAlign: 'center' }}>
              {readingCount === 1 ? 'Schreibe die Lesung auf' : `Schreibe alle ${readingCount} Lesungen auf`}
            </h2>
            {readingCount > 1 && (
              <p className="muted" style={{ textAlign: 'center', marginTop: -6, fontSize: '0.82rem' }}>
                Eine nach der anderen, jeweils mit Enter · Reihenfolge egal
              </p>
            )}
            {readingCount > 1 && (
              <div
                className="reading-slots"
                role="status"
                aria-label={`${foundReadings.length} von ${readingCount} Lesungen gefunden: ${foundReadings.join(', ')}`}
              >
                {Array.from({ length: readingCount }, (_, i) => {
                  const missed = feedback?.readings?.missing[i - foundReadings.length];
                  return (
                    <span key={i} className={`reading-slot${foundReadings[i] ? ' found' : missed ? ' missed' : ''}`}>
                      {foundReadings[i] ?? missed ?? ''}
                    </span>
                  );
                })}
              </div>
            )}
            <JapaneseInput
              id={`read-${card.id}`}
              label={readingCount === 1 ? 'Kanji-Lesung' : 'Nächste Kanji-Lesung'}
              value={readingInput}
              onChange={(next) => {
                setReadingInput(next);
                if (next) setReadingHint('');
              }}
              onSubmit={() => handleCheckReading()}
              romajiEnabled={romajiEnabled}
              placeholder={
                readingCount === 1 ? undefined : foundReadings.length === 0 ? 'Erste Lesung …' : 'Nächste Lesung …'
              }
              disabled={!!feedback}
            />
            {readingHint && (
              <p className="muted" role="status" style={{ fontSize: '0.88rem' }}>
                {readingHint}
              </p>
            )}
            {readingCount > 1 && !feedback && catchUpPending === undefined && (
              <button type="button" className="btn-secondary" onClick={() => handleCheckReading(true)}>
                {foundReadings.length === 0 ? 'Weiß ich nicht' : 'Mehr weiß ich nicht'}
              </button>
            )}
          </>
        )}

        {card.type === 'word_reading' && targetWord && (
          <>
            <div
              className="kanji-hero-char"
              style={
                targetWord.jp.length > 2
                  ? { fontSize: 'clamp(2.2rem, 8vw, 3.2rem)' }
                  : undefined
              }
            >
              {targetWord.jp}
            </div>
            {feedback && (
              <p className="muted" style={{ textAlign: 'center', marginTop: -8, fontSize: '0.9rem' }}>
                Bedeutung: „<strong>{targetWord.de}</strong>“
              </p>
            )}
            <h2 style={{ textAlign: 'center' }}>Wie liest man dieses Wort?</h2>
            <JapaneseInput
              id={`wread-${card.id}`}
              label="Wort-Lesung"
              value={readingInput}
              onChange={setReadingInput}
              onSubmit={handleCheckWordReading}
              romajiEnabled={romajiEnabled}
              placeholder="Lesung des Wortes in Romaji oder Kana …"
              disabled={!!feedback}
            />
          </>
        )}

        {card.type === 'draw' && (
          <>
            <h2 style={{ textAlign: 'center' }}>
              Schreibe: „{kanji.meaningDe.map(getQuizMeaning).join(' / ')}“
            </h2>
            <DrawingPad guideChar={kanji.char} defaultShowGuide={false} size={230} targetStrokes={kanji.strokes} />
            {!feedback && (
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button type="button" className="btn-secondary" onClick={() => finish(false, `Muster: ${kanji.char} (${kanji.meaningDe[0]})`)}>
                  Nochmal üben
                </button>
                <button type="button" className="btn-primary" onClick={() => finish(true, `Sauber geschrieben: ${kanji.char}`)}>
                  Sieht gut aus
                </button>
              </div>
            )}
          </>
        )}

        {catchUpPending !== undefined && !feedback && (
          <button type="button" className="btn-secondary" onClick={handleForgotten}>
            Weiß ich nicht mehr
          </button>
        )}

        {feedback && (
          <div className={`feedback-box ${feedback.ok ? 'feedback-correct' : 'feedback-wrong'}`} role="status">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              {feedback.ok ? <CheckCircle2 size={20} color="var(--matcha)" /> : <XCircle size={20} color="var(--hanko)" />}
              <span>{missingTitle ?? feedback.msg}</span>
            </div>
            {missingTitle && (
              <div className="reading-slots" style={{ justifyContent: 'flex-start' }}>
                {missingReadings.map((r) => (
                  <span key={r} className="reading-slot missed large">{r}</span>
                ))}
              </div>
            )}
            {missingTitle && !!feedback.readings?.extra.length && (
              <div style={{ fontSize: '0.88rem' }}>
                Falsch war: <strong>{feedback.readings.extra.join('・')}</strong>
              </div>
            )}
            {feedback.note && <div style={{ fontSize: '0.88rem' }}>{feedback.note}</div>}
            <div style={{ fontSize: '0.88rem' }}>
              <strong>{kanji.char}</strong> · {kanji.meaningDe.join(', ')} · On: <ReadingList readings={kanji.onyomi} /> · Kun: <ReadingList readings={kanji.kunyomi} />
            </div>
            <div className="muted" style={{ color: 'var(--ink)', fontSize: '0.85rem' }}>{kanji.mnemonicDe}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {feedbackSpeakText && (
                <>
                  <SpeakButton text={feedbackSpeakText} speed="normal" label="Anhören" />
                  <SpeakButton text={feedbackSpeakText} speed="slow" label="Langsam" />
                </>
              )}
              <button type="button" className="btn-primary" style={{ flex: '1 1 100%' }} onClick={handleNext}>
                Weiter
              </button>
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
