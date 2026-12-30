import { useState } from 'react';
import { LEVEL_LABELS } from '../data';
import { KanjiProgress, TtsSpeed } from '../types/kanji';
import { DailyExtra, DailyExtraQuestion, VocabExtra } from '../utils/dailyExtras';
import { needsReadingHelp } from '../utils/kanjiSession';
import { isGeneratedPassage } from '../utils/readingGenerator';
import { stopSpeaking } from '../utils/tts';
import { ReadingExerciseCard } from './ReadingExerciseCard';
import { SpeakButton } from './SpeakButton';
import { WordStageNote } from './WordStageNote';

interface DailyExtraCardProps {
  extra: DailyExtra;
  progressMap: Record<string, KanjiProgress>;
  romajiEnabled: boolean;
  ttsSpeed: TtsSpeed;
  nextLabel: string;
  onAnswer: (correct: boolean) => void;
  onVocabLookup: (key: string) => void;
  onVocabUnassisted: (keys: string[]) => void;
  onCompletePassage: (passageId: string, score: number, total: number) => void;
  onNext: () => void;
}

/** Eine Übung aus „Lesen“ oder „Vokabeln“ in der Tages-Session. Für eine neue Übung `key` wechseln. */
export function DailyExtraCard({ extra, progressMap, romajiEnabled, onCompletePassage, ...props }: DailyExtraCardProps) {
  if (extra.kind === 'vocab') return <VocabQuizCard extra={extra} progressMap={progressMap} {...props} />;
  const { passage } = extra.exercise;
  return (
    <ReadingExerciseCard
      exercise={extra.exercise}
      romajiEnabled={romajiEnabled}
      ttsSpeed={props.ttsSpeed}
      badges={<span className="badge" style={{ background: 'var(--surface-2)' }}>Text lesen</span>}
      actions={
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            stopSpeaking();
            props.onNext();
          }}
        >
          {props.nextLabel}
        </button>
      }
      onAnswer={props.onAnswer}
      onVocabLookup={props.onVocabLookup}
      onVocabUnassisted={props.onVocabUnassisted}
      onComplete={(score, total) => {
        if (!isGeneratedPassage(passage.id)) onCompletePassage(passage.id, score, total);
      }}
    />
  );
}

function VocabQuizCard({
  extra,
  progressMap,
  ttsSpeed,
  nextLabel,
  onAnswer,
  onVocabLookup,
  onVocabUnassisted,
  onNext,
}: Omit<DailyExtraCardProps, 'extra' | 'romajiEnabled' | 'onCompletePassage'> & { extra: VocabExtra }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const done = extra.questions.every((q) => answers[q.id]);

  const handlePick = (q: DailyExtraQuestion, choice: string) => {
    if (answers[q.id]) return;
    const ok = choice === q.answer;
    setAnswers({ ...answers, [q.id]: choice });
    onAnswer(ok);
    if (ok) onVocabUnassisted([q.word.jp]);
    else onVocabLookup(q.word.jp);
  };

  return (
    <article className="card stack">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span className={`badge badge-${extra.level.toLowerCase()}`}>{LEVEL_LABELS[extra.level]}</span>
        <span className="badge" style={{ background: 'var(--surface-2)' }}>Vokabel-Quiz</span>
      </div>
      <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{extra.title}</h2>

      {extra.questions.map((q, qi) => {
        const picked = answers[q.id];
        const isKana = q.word.reading === q.word.jp;
        // Auch Anhören verrät die Lesung, deshalb kommt beides erst mit der Antwort.
        const showReading = Boolean(picked) || isKana || needsReadingHelp(q.word.jp, progressMap);
        return (
          <div key={q.id} className="stack" style={{ gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <strong style={{ fontSize: '0.94rem' }}>
                {qi + 1}. {q.promptDe}
              </strong>
              <WordStageNote word={q.word.jp} progressMap={progressMap} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '1.5rem' }}>{q.word.jp}</strong>
              {showReading && !isKana && <span className="muted">{q.word.reading}</span>}
              {showReading && <SpeakButton text={q.word.reading || q.word.jp} speed={ttsSpeed} compact />}
            </div>
            <div className="choices-grid">
              {q.choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  className={`choice-btn ${picked && choice === q.answer ? 'correct' : picked === choice ? 'wrong' : ''}`}
                  disabled={Boolean(picked)}
                  onClick={() => handlePick(q, choice)}
                >
                  {choice}
                </button>
              ))}
            </div>
            {picked && (
              <strong style={{ fontSize: '0.86rem', color: picked === q.answer ? 'var(--matcha)' : 'var(--hanko)' }} role="status">
                {picked === q.answer ? 'Richtig!' : 'Nicht ganz, die richtige Antwort ist markiert.'}
              </strong>
            )}
          </div>
        );
      })}

      {done && (
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            stopSpeaking();
            onNext();
          }}
        >
          {nextLabel}
        </button>
      )}
    </article>
  );
}
