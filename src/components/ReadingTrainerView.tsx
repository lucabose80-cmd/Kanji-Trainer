import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight, Sparkles } from 'lucide-react';
import { KanjiReadingPassage } from '../data/readingBank';
import { JlptLevel, KanjiProgress, ReadingPassageProgress } from '../types/kanji';
import { triggerHaptic } from '../utils/haptics';
import { generateKanjiReading, getFittingPassages, isGeneratedPassage } from '../utils/readingGenerator';
import { buildReadingExercise } from '../utils/readingText';
import { ReadingExerciseCard } from './ReadingExerciseCard';

interface ReadingTrainerViewProps {
  defaultLevel: 'all' | JlptLevel;
  progress: Record<string, KanjiProgress>;
  readingProgress: Record<string, ReadingPassageProgress>;
  romajiEnabled: boolean;
  hapticsEnabled: boolean;
  onRecordAnswer: (correct: boolean) => void;
  onCompletePassage: (passageId: string, score: number, total: number) => void;
  onVocabLookup: (key: string) => void;
  onVocabUnassisted: (keys: string[]) => void;
}

const levelsOf = (level: 'all' | JlptLevel): JlptLevel[] => (level === 'all' ? ['N5', 'N4'] : [level]);

export function ReadingTrainerView({
  defaultLevel,
  progress,
  readingProgress,
  romajiEnabled,
  hapticsEnabled,
  onRecordAnswer,
  onCompletePassage,
  onVocabLookup,
  onVocabUnassisted,
}: ReadingTrainerViewProps) {
  const [level, setLevel] = useState<'all' | JlptLevel>(defaultLevel);

  // Auswahl nur beim Öffnen und Levelwechsel festlegen, sonst springt der Text während der Übung.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pool = useMemo(() => getFittingPassages(levelsOf(level), progress), [level]);
  const firstOf = (lvl: 'all' | JlptLevel): KanjiReadingPassage => {
    const fitting = getFittingPassages(levelsOf(lvl), progress);
    return fitting.find((p) => !readingProgress[p.id]?.passed) ?? generateKanjiReading(levelsOf(lvl), progress);
  };
  const [passage, setPassage] = useState<KanjiReadingPassage>(() => firstOf(defaultLevel));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const exercise = useMemo(() => buildReadingExercise(passage, progress), [passage]);

  const saved = readingProgress[passage.id];
  const generated = isGeneratedPassage(passage.id);
  const inKana = exercise.tokens.some((t) => t.inKana);

  const generateFresh = () => setPassage(generateKanjiReading(levelsOf(level), progress, passage.title));
  const handleNext = () => {
    const next = pool.find((p) => p.id !== passage.id && !readingProgress[p.id]?.passed);
    if (next) setPassage(next);
    else generateFresh();
  };

  return (
    <div className="stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow">Kanji-Lesungen im Text</span>
            <h1 style={{ margin: '2px 0 0', fontSize: '1.45rem' }}>Mini-Texte</h1>
          </div>
          <button type="button" className="btn-secondary" style={{ padding: '6px 11px', fontSize: '0.78rem' }} onClick={generateFresh}>
            <Sparkles size={13} /> Neu generieren
          </button>
        </div>
        <div className="segmented" role="group" aria-label="Level filtern">
          {(['all', 'N5', 'N4'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={level === lvl ? 'active' : ''}
              onClick={() => {
                setLevel(lvl);
                setPassage(firstOf(lvl));
              }}
            >
              {lvl === 'all' ? 'Alle' : lvl}
            </button>
          ))}
        </div>
      </div>

      {pool.length > 0 && (
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
          {pool.map((p, i) => {
            const rp = readingProgress[p.id];
            const active = p.id === passage.id;
            return (
              <button
                key={p.id}
                type="button"
                className="btn-secondary"
                style={{
                  padding: '6px 11px',
                  fontSize: '0.78rem',
                  whiteSpace: 'nowrap',
                  borderColor: active ? 'var(--accent)' : undefined,
                  background: active ? 'var(--accent-soft)' : undefined,
                  color: active ? 'var(--accent)' : undefined,
                }}
                onClick={() => setPassage(p)}
              >
                <span>Text {i + 1}</span>
                {rp && (
                  <span style={{ opacity: 0.85, marginLeft: 4 }}>
                    {rp.passed ? `✓ ${rp.bestScore}/${rp.total}` : `${rp.bestScore}/${rp.total}`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {inKana && (
        <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
          Kanji, die du noch nicht gelernt hast, stehen hier in Hiragana. Mit jedem gelernten Kanji werden es weniger.
        </p>
      )}

      <ReadingExerciseCard
        key={passage.id}
        exercise={exercise}
        romajiEnabled={romajiEnabled}
        badges={
          saved?.passed && (
            <span className="badge badge-learned">
              <CheckCircle2 size={12} /> Bestanden ({saved.bestScore}/{saved.total})
            </span>
          )
        }
        resultNote={(passed) =>
          generated
            ? 'Zählt für dein Tagesziel und deine Vokabeln.'
            : passed
              ? 'Als bestanden gespeichert ✓'
              : 'Ab zwei Dritteln richtiger Lesungen gilt der Text als bestanden.'
        }
        actions={
          <button type="button" className="btn-primary" onClick={handleNext}>
            Nächster Text <ChevronRight size={16} />
          </button>
        }
        onAnswer={(ok) => {
          triggerHaptic(ok ? 'success' : 'error', hapticsEnabled);
          onRecordAnswer(ok);
        }}
        onVocabLookup={onVocabLookup}
        onVocabUnassisted={onVocabUnassisted}
        onComplete={(score, total) => {
          // Generierte Texte kommen nicht wieder, ihr Ergebnis würde den Cloud-Speicher nur füllen
          if (!generated) onCompletePassage(passage.id, score, total);
        }}
      />
    </div>
  );
}
