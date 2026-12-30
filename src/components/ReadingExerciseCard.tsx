import { BookOpenCheck, CheckCircle2, Eye, EyeOff, RotateCcw, X, XCircle } from 'lucide-react';
import { ReactNode, useRef, useState } from 'react';
import { TtsSpeed } from '../types/kanji';
import { checkTokenReading, countableWords, ReadingExercise, ReadingToken, stripRuby } from '../utils/readingText';
import { describeSoundChanges } from '../utils/soundChange';
import { stopSpeaking } from '../utils/tts';
import { JapaneseInput } from './JapaneseInput';
import { SpeakButton } from './SpeakButton';

interface ReadingExerciseCardProps {
  exercise: ReadingExercise;
  romajiEnabled: boolean;
  ttsSpeed?: TtsSpeed;
  badges?: ReactNode;
  /** Knöpfe unter dem Ergebnis. */
  actions: ReactNode;
  resultNote?: (passed: boolean) => string;
  onAnswer: (correct: boolean) => void;
  onVocabLookup: (key: string) => void;
  onVocabUnassisted: (keys: string[]) => void;
  onComplete: (score: number, total: number) => void;
}

function tokenText(t: ReadingToken): string {
  return t.inKana ? t.reading ?? t.text : t.text;
}

/** Erklärt eine veränderte Lesung an dieser Stelle im Text. */
function SoundChangeNote({ token }: { token: ReadingToken }) {
  const changes = token.reading && !token.inKana ? describeSoundChanges(token.text, token.reading) : '';
  return changes ? <div style={{ fontSize: '0.84rem' }}>Lautwechsel: {changes}</div> : null;
}

function unsureLabel(count: number): string {
  if (count === 0) return 'Alle Kanji gelernt';
  return count === 1 ? '1 Kanji noch unsicher' : `${count} Kanji noch unsicher`;
}

/** Text lesen, danach die Lesungen seiner Kanji schreiben. Für einen neuen Text `key` wechseln. */
export function ReadingExerciseCard({
  exercise,
  romajiEnabled,
  ttsSpeed = 'normal',
  badges,
  actions,
  resultNote,
  onAnswer,
  onVocabLookup,
  onVocabUnassisted,
  onComplete,
}: ReadingExerciseCardProps) {
  const { passage, title, tokens, questions, unsureKanji } = exercise;
  const [step, setStep] = useState<'read' | 'quiz' | 'result'>('read');
  const [openToken, setOpenToken] = useState<ReadingToken | null>(null);
  const [showReadings, setShowReadings] = useState(false);
  const [showWords, setShowWords] = useState(false);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [results, setResults] = useState<boolean[]>([]);
  /** Nachgeschlagene oder falsch gelesene Wörter: Sie zählen diesmal nicht als gekonnt. */
  const helpedRef = useRef<Set<string>>(new Set());
  /** In diesem Durchgang schon gutgeschrieben, damit am Ende nichts doppelt zählt. */
  const countedRef = useRef<Set<string>>(new Set());

  const words = countableWords(tokens);
  const glossary = [
    ...new Map([...title, ...tokens].flatMap((t) => (t.word ? [[t.word.jp, t.word] as const] : []))).values(),
  ];
  const total = questions.length;
  const target = questions[index];
  const answered = results.length > index;
  const score = results.filter(Boolean).length;
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;

  const lookUp = (jp: string) => {
    helpedRef.current.add(jp);
    if (words.includes(jp)) onVocabLookup(jp);
  };

  const handleTap = (t: ReadingToken) => {
    setOpenToken(t);
    if (t.word) lookUp(t.word.jp);
  };

  const helpWithAll = () => words.forEach((jp) => helpedRef.current.add(jp));

  const countWords = (candidates: string[]) => {
    const fresh = candidates.filter((jp) => !helpedRef.current.has(jp) && !countedRef.current.has(jp));
    if (fresh.length === 0) return;
    fresh.forEach((jp) => countedRef.current.add(jp));
    onVocabUnassisted(fresh);
  };

  const handleCheck = () => {
    if (answered || !input.trim()) return;
    const ok = checkTokenReading(tokens, target, input);
    const word = tokens[target].word;
    if (!ok && word) lookUp(word.jp);
    const next = [...results, ok];
    setResults(next);
    onAnswer(ok);
    // Gelesene Wörter sofort zählen, damit sie auch nach einem Abbruch gewertet sind.
    countWords(ok && word ? words.filter((jp) => jp === word.jp) : []);
    if (next.length < total) return;
    onComplete(next.filter(Boolean).length, total);
    countWords(words);
  };

  const handleNext = () => {
    stopSpeaking();
    setInput('');
    if (index + 1 >= total) setStep('result');
    else setIndex(index + 1);
  };

  const readAgain = () => {
    setStep('read');
    setOpenToken(null);
    setShowReadings(false);
    setShowWords(false);
    setIndex(0);
    setInput('');
    setResults([]);
    helpedRef.current.clear();
    countedRef.current.clear();
  };

  const renderToken = (t: ReadingToken, i: number) => {
    const text = tokenText(t);
    const content =
      showReadings && t.reading && !t.inKana ? (
        <ruby>
          {text}
          <rt>{t.reading}</rt>
        </ruby>
      ) : (
        text
      );
    if (!t.word && !t.reading) return <span key={i}>{content}</span>;
    const isOpen = openToken === t || (!!openToken?.word && openToken.word === t.word);
    return (
      <button
        key={i}
        type="button"
        className={`reading-word${t.unsure ? ' unsure' : ''}${isOpen ? ' open' : ''}`}
        onClick={() => handleTap(t)}
        aria-label={`${text} nachschlagen`}
      >
        {content}
      </button>
    );
  };

  return (
    <article className="card stack" style={{ gap: 14 }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className={`badge badge-${passage.level.toLowerCase()}`}>{passage.level}</span>
        <span className="badge" style={{ background: 'var(--surface-2)' }}>{unsureLabel(unsureKanji.length)}</span>
        {badges}
        <span className="muted" style={{ fontSize: '0.78rem' }}>{passage.genreDe}</span>
      </div>
      <div>
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{title.map(tokenText).join('')}</h2>
        <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>{passage.summaryDe}</p>
      </div>

      {step === 'read' && (
        <>
          <div className="reading-text">{tokens.map(renderToken)}</div>
          {openToken ? (
            <div
              role="status"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 12px', borderRadius: 10, background: 'var(--surface-2)', fontSize: '0.9rem' }}
            >
              <span>
                <strong>{openToken.word?.jp ?? openToken.text}</strong> ({openToken.word?.reading ?? openToken.reading})
                {openToken.word && ` · ${openToken.word.de}`}
                <SoundChangeNote token={openToken} />
              </span>
              <button type="button" className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => setOpenToken(null)} aria-label="Hinweis schließen">
                <X size={14} />
              </button>
            </div>
          ) : (
            <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
              Tippe ein Wort nur an, wenn du es nicht kennst. Nach dreimal Lesen ohne Antippen gilt es als gekonnt.
            </p>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                if (!showReadings) helpWithAll();
                setShowReadings(!showReadings);
              }}
            >
              {showReadings ? <EyeOff size={15} /> : <Eye size={15} />}
              <span>{showReadings ? 'Lesungen ausblenden' : 'Alle Lesungen zeigen'}</span>
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                if (!showWords) helpWithAll();
                setShowWords(!showWords);
              }}
            >
              <BookOpenCheck size={15} />
              <span>{showWords ? 'Wörter ausblenden' : 'Wörter zeigen'}</span>
            </button>
          </div>
          {showWords && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {glossary.map((w) => (
                <span key={w.jp} style={{ padding: '5px 10px', borderRadius: 8, background: 'var(--surface-2)', fontSize: '0.82rem' }}>
                  <strong>{w.jp}</strong> ({w.reading}) = {w.de}
                </span>
              ))}
            </div>
          )}
          {total > 0 ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setOpenToken(null);
                setStep('quiz');
              }}
            >
              Lesungen abfragen ({total})
            </button>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              Zu diesem Text gibt es noch keine Abfrage: Du hast noch keines seiner Kanji geübt. Lerne zuerst ein paar
              Kanji in der Tages-Session.
            </p>
          )}
        </>
      )}

      {step === 'quiz' && (
        <>
          <div className="reading-text">
            {tokens.map((t, i) => (
              <span key={i} className={i === target ? 'reading-target' : undefined}>{tokenText(t)}</span>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
            <strong>Wie liest man <span style={{ color: 'var(--accent)' }}>{tokens[target].text}</span> hier?</strong>
            <span className="muted" style={{ fontSize: '0.84rem', fontWeight: 700 }}>{index + 1} / {total}</span>
          </div>
          <JapaneseInput
            id={`reading-${passage.id}-${index}`}
            label={`Lesung von ${tokens[target].text}`}
            value={input}
            onChange={setInput}
            onSubmit={handleCheck}
            romajiEnabled={romajiEnabled}
            disabled={answered}
          />
          {answered && (
            <div className={`feedback-box ${results[index] ? 'feedback-correct' : 'feedback-wrong'}`} role="status">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
                {results[index] ? <CheckCircle2 size={20} color="var(--matcha)" /> : <XCircle size={20} color="var(--hanko)" />}
                <span>{results[index] ? 'Richtig!' : 'Richtige Lesung:'} {tokens[target].text} = {tokens[target].reading}</span>
              </div>
              <SoundChangeNote token={tokens[target]} />
              {tokens[target].word && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                  <span>{tokens[target].word.jp} ({tokens[target].word.reading}) · {tokens[target].word.de}</span>
                  <SpeakButton text={tokens[target].word.reading} speed={ttsSpeed} compact />
                </div>
              )}
              <button type="button" className="btn-primary" onClick={handleNext}>
                {index + 1 >= total ? 'Ergebnis ansehen' : 'Weiter'}
              </button>
            </div>
          )}
        </>
      )}

      {step === 'result' && (
        <>
          <div className="reading-text">
            {tokens.map((t, i) => {
              const q = questions.indexOf(i);
              if (q < 0) return <span key={i}>{tokenText(t)}</span>;
              return (
                <ruby key={i} style={{ color: results[q] ? 'var(--matcha)' : 'var(--hanko)' }}>
                  {t.text}
                  <rt>{t.reading}</rt>
                </ruby>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <SpeakButton text={stripRuby(passage.textJp)} speed="normal" label="Vorlesen" />
            <SpeakButton text={stripRuby(passage.textJp)} speed="slow" label="Langsam" />
          </div>
          <div className={`feedback-box ${pct >= 66 ? 'feedback-correct' : 'feedback-wrong'}`} role="status">
            <strong>{score} von {total} Lesungen richtig ({pct} %)</strong>
            {resultNote && <span className="muted" style={{ fontSize: '0.84rem' }}>{resultNote(pct >= 66)}</span>}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn-secondary" onClick={readAgain}>
              <RotateCcw size={15} /> Nochmal lesen
            </button>
            {actions}
          </div>
        </>
      )}
    </article>
  );
}
