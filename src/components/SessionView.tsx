import { ArrowLeft, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getKanjiByChar } from '../data';
import { KanjiProgress, KanjiSessionCard } from '../types/kanji';
import { isKanjiLearned } from '../utils/kanjiSession';
import { finalizeRomaji, katakanaToHiragana } from '../utils/romajiToKana';
import { DrawingPad } from './DrawingPad';
import { JapaneseInput } from './JapaneseInput';

const TYPE_LABELS = {
  meaning: 'Bedeutung',
  reading: 'Lesung schreiben',
  context: 'Kanji erkennen',
  draw: 'Zeichen üben',
} as const;

interface SessionViewProps {
  cards: KanjiSessionCard[];
  progressMap: Record<string, KanjiProgress>;
  romajiEnabled: boolean;
  onResult: (char: string, isCorrect: boolean) => void;
  onToggleLearned: (char: string, learned: boolean) => void;
  onExit: () => void;
  onRestart: () => void;
}

function normalizeReading(r: string): string {
  return katakanaToHiragana(finalizeRomaji(r.trim())).replace(/[()（）・\-\s]/g, '');
}

export function SessionView({
  cards,
  progressMap,
  romajiEnabled,
  onResult,
  onToggleLearned,
  onExit,
  onRestart,
}: SessionViewProps) {
  const [index, setIndex] = useState(0);
  const [readingInput, setReadingInput] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);

  const card = cards[index];
  const kanji = card ? getKanjiByChar(card.char) : undefined;
  const isFinished = index >= cards.length;

  useEffect(() => {
    setReadingInput('');
    setSelectedChoice(null);
    setFeedback(null);
  }, [index]);

  if (isFinished) {
    const pct = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
    return (
      <div className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
        <div className="summary-stamp">完</div>
        <h1>Session geschafft!</h1>
        <p className="muted">
          {correctCount} von {answeredCount} richtig ({pct}%). Gelernte Kanji werden automatisch synchronisiert.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn-secondary" onClick={onRestart}>
            <RotateCcw size={16} /> Noch eine Runde
          </button>
          <button type="button" className="btn-primary" onClick={onExit}>Zur Startseite</button>
        </div>
      </div>
    );
  }

  if (!card || !kanji) return null;

  const finish = (ok: boolean, msg: string) => {
    setFeedback({ ok, msg });
    setAnsweredCount((c) => c + 1);
    if (ok) setCorrectCount((c) => c + 1);
    onResult(kanji.char, ok);
  };

  const handleChoice = (choice: string) => {
    if (feedback) return;
    setSelectedChoice(choice);
    const expected = card.type === 'meaning' ? kanji.meaningDe[0] : kanji.char;
    const ok = choice === expected;
    finish(ok, ok ? 'Richtig!' : `Richtige Antwort: ${expected}`);
  };

  const handleCheckReading = () => {
    if (feedback) return;
    const user = normalizeReading(readingInput);
    const candidates = [
      ...kanji.onyomi,
      ...kanji.kunyomi,
      ...kanji.kunyomi.map((k) => k.replace(/\(.*?\)/g, '')),
      ...kanji.words.map((w) => w.reading),
    ]
      .map(normalizeReading)
      .filter(Boolean);

    const ok = candidates.includes(user);
    const display = [...kanji.kunyomi, ...kanji.onyomi].slice(0, 3).join('・');
    finish(ok, ok ? 'Sehr gut gelesen!' : `Lesungen: ${display}`);
  };

  const learned = isKanjiLearned(progressMap[kanji.char]);
  const progressPct = Math.round(((index + (feedback ? 1 : 0)) / Math.max(1, cards.length)) * 100);

  return (
    <div className="stack">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button type="button" className="icon-btn" onClick={onExit} aria-label="Session beenden">
          <ArrowLeft size={18} />
        </button>
        <div className="progress-track" style={{ flex: 1 }}>
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <span className="muted" style={{ fontWeight: 700, fontSize: '0.84rem' }}>{index + 1} / {cards.length}</span>
      </div>

      <article className="card stack">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <span className={`badge ${kanji.level === 'N5' ? 'badge-n5' : 'badge-n4'}`}>{kanji.level}</span>
            <span className="badge" style={{ background: 'var(--surface-2)' }}>{TYPE_LABELS[card.type]}</span>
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

        {(card.type === 'meaning' || card.type === 'reading') && (
          <div className="kanji-hero-char">{kanji.char}</div>
        )}

        {card.type === 'meaning' && card.choices && (
          <>
            <h2 style={{ textAlign: 'center' }}>Was bedeutet dieses Kanji?</h2>
            <div className="choices-grid">
              {card.choices.map((ch) => {
                const isRight = ch === kanji.meaningDe[0];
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
              Welches Kanji bedeutet „{kanji.meaningDe.join(' / ')}“?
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
            <h2 style={{ textAlign: 'center' }}>Gib eine On- oder Kun-Lesung ein</h2>
            <JapaneseInput
              id={`read-${card.id}`}
              label="Kanji-Lesung"
              value={readingInput}
              onChange={setReadingInput}
              onSubmit={handleCheckReading}
              romajiEnabled={romajiEnabled}
              disabled={!!feedback}
            />
          </>
        )}

        {card.type === 'draw' && (
          <>
            <h2 style={{ textAlign: 'center' }}>
              Schreibe: „{kanji.meaningDe.join(' / ')}“
            </h2>
            <DrawingPad guideChar={kanji.char} defaultShowGuide={false} size={230} />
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

        {feedback && (
          <div className={`feedback-box ${feedback.ok ? 'feedback-correct' : 'feedback-wrong'}`} role="status">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              {feedback.ok ? <CheckCircle2 size={20} color="var(--matcha)" /> : <XCircle size={20} color="var(--hanko)" />}
              <span>{feedback.msg}</span>
            </div>
            <div style={{ fontSize: '0.88rem' }}>
              <strong>{kanji.char}</strong> · {kanji.meaningDe.join(', ')} · On: {kanji.onyomi.join('・') || '–'} · Kun: {kanji.kunyomi.join('・') || '–'}
            </div>
            <div className="muted" style={{ color: 'var(--ink)', fontSize: '0.85rem' }}>{kanji.mnemonicDe}</div>
            <button type="button" className="btn-primary" onClick={() => setIndex((i) => i + 1)}>
              Weiter
            </button>
          </div>
        )}
      </article>
    </div>
  );
}
