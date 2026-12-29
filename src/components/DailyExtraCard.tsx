import { useState } from 'react';
import { LEVEL_LABELS } from '../data';
import { KanjiProgress, TtsSpeed } from '../types/kanji';
import { DailyExtra, DailyExtraKind, DailyExtraQuestion } from '../utils/dailyExtras';
import { stopSpeaking } from '../utils/tts';
import { renderRubySegment, stripFurigana } from './ReadingTrainerView';
import { SpeakButton } from './SpeakButton';

const KIND_LABELS: Record<DailyExtraKind, string> = {
  vocab: 'Vokabel-Quiz',
  reading: 'Text lesen',
};

interface DailyExtraCardProps {
  extra: DailyExtra;
  progressMap: Record<string, KanjiProgress>;
  ttsSpeed: TtsSpeed;
  nextLabel: string;
  onAnswer: (correct: boolean) => void;
  onVocabLookup: (key: string) => void;
  onVocabUnassisted: (keys: string[]) => void;
  onCompletePassage: (passageId: string, score: number, total: number) => void;
  onNext: () => void;
}

/** Eine Übung aus „Lesen“ oder „Vokabeln“ in der Tages-Session. Für eine neue Übung `key` wechseln. */
export function DailyExtraCard({
  extra,
  progressMap,
  ttsSpeed,
  nextLabel,
  onAnswer,
  onVocabLookup,
  onVocabUnassisted,
  onCompletePassage,
  onNext,
}: DailyExtraCardProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const done = extra.questions.every((q) => answers[q.id]);

  const handlePick = (q: DailyExtraQuestion, choice: string) => {
    if (answers[q.id]) return;
    const next = { ...answers, [q.id]: choice };
    const ok = choice === q.answer;
    setAnswers(next);
    onAnswer(ok);
    if (q.word) {
      if (ok) onVocabUnassisted([q.word.jp]);
      else onVocabLookup(q.word.jp);
    }
    if (!extra.passageId || !extra.questions.every((x) => next[x.id])) return;
    const score = extra.questions.filter((x) => next[x.id] === x.answer).length;
    onCompletePassage(extra.passageId, score, extra.questions.length);
    if (score === extra.questions.length) onVocabUnassisted(extra.textVocabKeys ?? []);
  };

  return (
    <article className="card stack">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span className={`badge badge-${extra.level.toLowerCase()}`}>{LEVEL_LABELS[extra.level]}</span>
        <span className="badge" style={{ background: 'var(--surface-2)' }}>{KIND_LABELS[extra.kind]}</span>
      </div>
      <div>
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{renderRubySegment(extra.titleRuby, progressMap, false)}</h2>
        {extra.introDe && (
          <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>{extra.introDe}</p>
        )}
      </div>

      {extra.textRuby && (
        <div className="stack" style={{ gap: 10, padding: 16, borderRadius: 12, background: 'var(--surface-2)' }}>
          <div style={{ fontSize: '1.15rem', lineHeight: 2.1 }}>
            {renderRubySegment(extra.textRuby, progressMap, false)}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <SpeakButton text={stripFurigana(extra.textRuby)} speed="normal" label="Vorlesen" />
            <SpeakButton text={stripFurigana(extra.textRuby)} speed="slow" label="Langsam" />
          </div>
        </div>
      )}

      {extra.questions.map((q, qi) => {
        const picked = answers[q.id];
        return (
          <div key={q.id} className="stack" style={{ gap: 8 }}>
            <strong style={{ fontSize: '0.94rem' }}>
              {qi + 1}. {q.promptDe}
            </strong>
            {q.word && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '1.5rem' }}>{q.word.jp}</strong>
                {q.word.reading !== q.word.jp && <span className="muted">{q.word.reading}</span>}
                <SpeakButton text={q.word.reading || q.word.jp} speed={ttsSpeed} compact />
              </div>
            )}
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
              <div style={{ fontSize: '0.86rem' }} role="status">
                <strong style={{ color: picked === q.answer ? 'var(--matcha)' : 'var(--hanko)' }}>
                  {picked === q.answer ? 'Richtig!' : 'Nicht ganz, die richtige Antwort ist markiert.'}
                </strong>{' '}
                {q.explanationDe && <span className="muted">{q.explanationDe}</span>}
              </div>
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
