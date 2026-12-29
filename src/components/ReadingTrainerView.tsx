import { useMemo, useRef, useState } from 'react';
import { BookOpenCheck, CheckCircle2, ChevronRight, Eye, EyeOff, RotateCcw, Sparkles, X } from 'lucide-react';
import { getKanjiByChar } from '../data';
import { KANJI_READING_BANK, KanjiReadingPassage } from '../data/readingBank';
import { JlptLevel, KanjiProgress, ReadingPassageProgress, VocabProgress } from '../types/kanji';
import {
  assessKanjiTextFit,
  getRecommendedKanjiLevel,
  TextFitTier,
} from '../utils/comprehensibleInput';
import { isKanjiLearned } from '../utils/kanjiSession';
import { triggerHaptic } from '../utils/haptics';
import { generateKanjiReading, isGeneratedPassage } from '../utils/readingGenerator';
import { extractVocabKeysFromKanjiText, lookupKanjiVocab } from '../utils/vocabSync';
import { SpeakButton } from './SpeakButton';

interface ReadingTrainerViewProps {
  defaultLevel: 'all' | JlptLevel;
  progress: Record<string, KanjiProgress>;
  readingProgress: Record<string, ReadingPassageProgress>;
  vocabKnowledge: Record<string, VocabProgress>;
  hapticsEnabled: boolean;
  onRecordAnswer: (correct: boolean) => void;
  onCompletePassage: (passageId: string, score: number, total: number) => void;
  onVocabLookup: (key: string) => void;
  onVocabUnassisted: (keys: string[]) => void;
}

const FIT_ORDER: Record<TextFitTier, number> = { fit: 0, stretch: 1, hard: 2 };

function fitBadgeStyle(tier: TextFitTier): React.CSSProperties {
  if (tier === 'fit') {
    return { background: 'rgba(22, 163, 74, 0.14)', color: '#15803d' };
  }
  if (tier === 'stretch') {
    return { background: 'rgba(217, 119, 6, 0.14)', color: '#b45309' };
  }
  return { background: 'rgba(220, 38, 38, 0.12)', color: '#b91c1c' };
}

type Step = 'read' | 'quiz' | 'result';

export function renderRubySegment(
  raw: string,
  progress: Record<string, KanjiProgress>,
  showAllFurigana: boolean,
  onPeekToken?: (jp: string, reading: string) => void,
) {
  const parts: React.ReactNode[] = [];
  const regex = /([\u4e00-\u9faf]+)\[([^\]]+)\]/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIdx) {
      parts.push(<span key={`t-${key++}`}>{raw.slice(lastIdx, match.index)}</span>);
    }
    const kanjiWord = match[1];
    const reading = match[2];
    const allLearned = kanjiWord
      .split('')
      .every((ch) => isKanjiLearned(progress[ch]));
    const inner =
      showAllFurigana || !allLearned ? (
        <ruby>
          {kanjiWord}
          <rt>{reading}</rt>
        </ruby>
      ) : (
        kanjiWord
      );
    if (onPeekToken) {
      parts.push(
        <button
          key={`b-${key++}`}
          type="button"
          onClick={() => onPeekToken(kanjiWord, reading)}
          title={`Lesung & Bedeutung: ${reading}`}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            margin: 0,
            font: 'inherit',
            color: 'inherit',
            cursor: 'pointer',
            lineHeight: 1.25,
            borderBottom: '1px dotted rgba(128,128,128,0.6)',
          }}
        >
          {inner}
        </button>,
      );
    } else {
      parts.push(
        <span key={`k-${key++}`} title={`Lesung: ${reading}`}>
          {inner}
        </span>,
      );
    }
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < raw.length) {
    parts.push(<span key={`t-${key++}`}>{raw.slice(lastIdx)}</span>);
  }
  return parts;
}

export function stripFurigana(raw: string): string {
  return raw.replace(/\[([^\]]+)\]/g, '');
}

export function ReadingTrainerView({
  defaultLevel,
  progress,
  readingProgress,
  vocabKnowledge,
  hapticsEnabled,
  onRecordAnswer,
  onCompletePassage,
  onVocabLookup,
  onVocabUnassisted,
}: ReadingTrainerViewProps) {
  const [level, setLevel] = useState<'all' | JlptLevel>(defaultLevel);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [generatedPassage, setGeneratedPassage] = useState<KanjiReadingPassage | null>(null);
  const [genSeed, setGenSeed] = useState(1);
  const [step, setStep] = useState<Step>('read');
  const [showGlossary, setShowGlossary] = useState(false);
  const [showTextInQuiz, setShowTextInQuiz] = useState(false);
  const [showAllFurigana, setShowAllFurigana] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [peekWord, setPeekWord] = useState<{ jp: string; reading: string; de?: string } | null>(null);
  const lookedUpRef = useRef<Set<string>>(new Set());
  const usedGlossaryRef = useRef<boolean>(false);

  const recommendedLevel = useMemo(
    () => getRecommendedKanjiLevel(progress),
    [progress],
  );

  const pool = useMemo(() => {
    const base =
      level === 'all'
        ? KANJI_READING_BANK
        : KANJI_READING_BANK.filter((p) => p.level === level);
    return base
      .map((p, idx) => ({
        p,
        idx,
        rank: FIT_ORDER[assessKanjiTextFit(p.textJp, p.level, progress, vocabKnowledge).tier],
      }))
      .sort((a, b) => a.rank - b.rank || a.idx - b.idx)
      .map((entry) => entry.p);
    // Reihenfolge nur beim Öffnen/Levelwechsel festlegen: Sonst springt der Text während der Übung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  const currentIdx = Math.max(
    0,
    pool.findIndex((p) => p.id === selectedId),
  );
  const passage = generatedPassage ?? pool[currentIdx] ?? pool[0];
  const fit = useMemo(
    () => assessKanjiTextFit(passage.textJp, passage.level, progress, vocabKnowledge),
    [passage.textJp, passage.level, progress, vocabKnowledge],
  );
  const plainText = useMemo(() => stripFurigana(passage.textJp), [passage.textJp]);
  const saved = readingProgress[passage.id];

  const handlePeekToken = (jp: string, reading: string) => {
    const fromGlossary = passage.glossary.find((g) => g.jp === jp);
    const fromDict = lookupKanjiVocab(jp);
    setPeekWord({
      jp,
      reading: fromGlossary?.reading ?? fromDict?.reading ?? reading,
      de: fromGlossary?.de ?? fromDict?.de ?? getKanjiByChar(jp)?.meaningDe.join(' / '),
    });
    lookedUpRef.current.add(jp);
    if (fromDict) onVocabLookup(jp);
  };

  const resetForPassage = (id: string) => {
    setGeneratedPassage(null);
    setSelectedId(id);
    setStep('read');
    setAnswers({});
    setShowGlossary(false);
    setShowTextInQuiz(false);
    setPeekWord(null);
    lookedUpRef.current.clear();
    usedGlossaryRef.current = false;
  };

  const generateFresh = () => {
    const target: JlptLevel = level === 'all' ? recommendedLevel : level;
    setGeneratedPassage(generateKanjiReading(target, Date.now() + genSeed, generatedPassage?.textJp));
    setGenSeed((s) => s + 1);
    setStep('read');
    setAnswers({});
    setShowGlossary(false);
    setShowTextInQuiz(false);
    setPeekWord(null);
    lookedUpRef.current.clear();
    usedGlossaryRef.current = false;
  };

  const handleNext = () => {
    if (generatedPassage) {
      generateFresh();
      return;
    }
    const next = pool[(currentIdx + 1) % pool.length];
    if (next) resetForPassage(next.id);
  };

  const handlePickAnswer = (questionId: string, choice: string, correctAnswer: string) => {
    if (answers[questionId]) return;
    const isCorrect = choice === correctAnswer;
    const nextAnswers = { ...answers, [questionId]: choice };
    setAnswers(nextAnswers);
    triggerHaptic(isCorrect ? 'success' : 'error', hapticsEnabled);
    onRecordAnswer(isCorrect);

    if (Object.keys(nextAnswers).length === passage.questions.length) {
      const score = passage.questions.filter((q) => nextAnswers[q.id] === q.answer).length;
      if (score / Math.max(1, passage.questions.length) >= 0.66) {
        const glossaryKeys = new Set(passage.glossary.map((g) => g.jp.trim()));
        const candidates = [
          ...extractVocabKeysFromKanjiText(passage.textJp),
          ...Array.from(glossaryKeys),
        ];
        const unassisted = Array.from(new Set(candidates)).filter((k) => {
          if (!k || !lookupKanjiVocab(k)) return false;
          if (lookedUpRef.current.has(k)) return false;
          if (usedGlossaryRef.current && glossaryKeys.has(k)) return false;
          return true;
        });
        if (unassisted.length > 0) {
          onVocabUnassisted(unassisted);
        }
      }
      // Generierte Texte kommen nicht wieder, ihr Ergebnis würde den Cloud-Speicher nur füllen
      if (!isGeneratedPassage(passage.id)) {
        onCompletePassage(passage.id, score, passage.questions.length);
      }
      setStep('result');
    }
  };

  const score = passage.questions.filter((q) => answers[q.id] === q.answer).length;
  const total = passage.questions.length;
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const verdict =
    pct === 100
      ? 'Super verstanden!'
      : pct >= 66
        ? 'Gut verstanden!'
        : 'Lies den Text am besten nochmal kurz.';

  return (
    <div className="stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow">Lesen &amp; Verstehen</span>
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
                setGeneratedPassage(null);
                setSelectedId(null);
                setStep('read');
                setAnswers({});
                setShowGlossary(false);
                setShowTextInQuiz(false);
                setPeekWord(null);
                lookedUpRef.current.clear();
                usedGlossaryRef.current = false;
              }}
            >
              {lvl === 'all' ? 'Alle' : lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Kompakte Text-Auswahl */}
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
              onClick={() => resetForPassage(p.id)}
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

      <article className="card stack" style={{ gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' }}>
              <span className={`badge ${passage.level === 'N5' ? 'badge-n5' : 'badge-n4'}`}>{passage.level}</span>
              <span className="badge" style={fitBadgeStyle(fit.tier)}>{fit.labelDe}</span>
              <span className="muted" style={{ fontSize: '0.78rem' }}>{passage.genreDe}</span>
              {saved?.passed && (
                <span className="badge badge-learned">
                  <CheckCircle2 size={12} /> Bestanden ({saved.bestScore}/{saved.total})
                </span>
              )}
            </div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
              {renderRubySegment(passage.title, progress, showAllFurigana, handlePeekToken)}
            </h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>{passage.summaryDe}</p>
          </div>
          <span className="muted" style={{ fontSize: '0.78rem' }}>
            {step === 'read' ? 'Schritt 1/3 · Lesen' : step === 'quiz' ? 'Schritt 2/3 · Abfrage' : 'Schritt 3/3 · Ergebnis'}
          </span>
        </div>

        {step === 'read' && (
          <>
            <div
              style={{
                padding: '16px',
                borderRadius: 12,
                background: 'var(--surface-2, rgba(128,128,128,0.08))',
                fontSize: '1.18rem',
                lineHeight: 2.1,
              }}
            >
              {renderRubySegment(passage.textJp, progress, showAllFurigana, handlePeekToken)}
            </div>

            {peekWord && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'var(--surface-2, rgba(128,128,128,0.12))',
                  fontSize: '0.86rem',
                }}
              >
                <span>
                  <strong>{peekWord.jp}</strong> ({peekWord.reading})
                  {peekWord.de ? ` · ${peekWord.de}` : ''}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 26, height: 26 }}
                  onClick={() => setPeekWord(null)}
                  aria-label="Hinweis schließen"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <SpeakButton text={plainText} speed="normal" label="Vorlesen" />
              <SpeakButton text={plainText} speed="slow" label="Langsam" />
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowAllFurigana((v) => !v)}
              >
                {showAllFurigana ? <EyeOff size={15} /> : <Eye size={15} />}
                <span>{showAllFurigana ? 'Gelernte ohne Lesung' : 'Alle Lesungen zeigen'}</span>
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setShowGlossary((v) => {
                    if (!v) usedGlossaryRef.current = true;
                    return !v;
                  });
                }}
              >
                <BookOpenCheck size={15} />
                <span>{showGlossary ? 'Wörter ausblenden' : 'Wörter zeigen'}</span>
              </button>
            </div>

            {showGlossary && (
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {passage.glossary.map((g) => (
                    <span
                      key={g.jp}
                      style={{
                        padding: '5px 10px',
                        borderRadius: 8,
                        background: 'var(--surface-2, rgba(128,128,128,0.1))',
                        fontSize: '0.82rem',
                      }}
                    >
                      <strong>{g.jp}</strong> ({g.reading}) = {g.de}
                    </span>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className="muted" style={{ fontSize: '0.78rem' }}>Fokus-Kanji:</span>
                  {passage.focusKanji.map((ch) => {
                    const ok = isKanjiLearned(progress[ch]);
                    return (
                      <span
                        key={ch}
                        className={`badge ${ok ? 'badge-learned' : ''}`}
                        style={{ fontSize: '0.85rem' }}
                      >
                        {ch} {ok ? '✓' : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setAnswers({});
                setShowTextInQuiz(false);
                setStep('quiz');
              }}
            >
              Verständnis prüfen ({total} Fragen)
            </button>
          </>
        )}

        {(step === 'quiz' || step === 'result') && (
          <>
            <button
              type="button"
              className="btn-ghost"
              style={{ width: 'fit-content', paddingLeft: 0 }}
              onClick={() => setShowTextInQuiz((v) => !v)}
            >
              {showTextInQuiz ? <EyeOff size={15} /> : <Eye size={15} />}
              <span>{showTextInQuiz ? 'Text wieder ausblenden' : 'Text nochmal ansehen'}</span>
            </button>

            {showTextInQuiz && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: 'var(--surface-2, rgba(128,128,128,0.08))',
                  fontSize: '1.05rem',
                  lineHeight: 2.0,
                }}
              >
                {renderRubySegment(passage.textJp, progress, showAllFurigana)}
              </div>
            )}

            <div className="stack" style={{ gap: 12 }}>
              {passage.questions.map((q, qi) => {
                const picked = answers[q.id];
                const isCorrect = picked === q.answer;
                return (
                  <div
                    key={q.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border, rgba(128,128,128,0.2))',
                      display: 'grid',
                      gap: 8,
                    }}
                  >
                    <strong style={{ fontSize: '0.92rem' }}>
                      {qi + 1}. {q.questionDe}
                    </strong>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {q.choices.map((c) => {
                        const isPicked = picked === c;
                        const isRightChoice = c === q.answer;
                        return (
                          <button
                            key={c}
                            type="button"
                            className="btn-secondary"
                            style={{
                              padding: '7px 12px',
                              fontSize: '0.84rem',
                              borderColor: picked
                                ? isRightChoice
                                  ? 'var(--matcha, #16a34a)'
                                  : isPicked
                                    ? 'var(--hanko, #dc2626)'
                                    : undefined
                                : undefined,
                              background: picked
                                ? isRightChoice
                                  ? 'var(--matcha-soft, rgba(22,163,74,0.14))'
                                  : isPicked
                                    ? 'var(--hanko-soft, rgba(220,38,38,0.12))'
                                    : undefined
                                : undefined,
                            }}
                            onClick={() => handlePickAnswer(q.id, c, q.answer)}
                          >
                            {c}
                          </button>
                        );
                      })}
                    </div>
                    {picked && (
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        {isCorrect ? '✓ Richtig! ' : `✗ Richtig wäre: ${q.answer}. `}
                        {q.explanationDe}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {step === 'result' && (
              <div
                style={{
                  padding: '16px',
                  borderRadius: 12,
                  background:
                    pct >= 66
                      ? 'var(--matcha-soft, rgba(22,163,74,0.12))'
                      : 'var(--hanko-soft, rgba(220,38,38,0.1))',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>
                    {score} von {total} richtig ({pct} %) — {verdict}
                  </div>
                  <div className="muted" style={{ fontSize: '0.82rem', marginTop: 2 }}>
                    {isGeneratedPassage(passage.id)
                      ? 'Zählt für dein Tagesziel und deine Vokabeln.'
                      : pct >= 66 ? 'Als verstanden gespeichert ✓' : 'Ab 2 von 3 richtigen Antworten gilt der Text als bestanden.'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setAnswers({});
                      setShowTextInQuiz(false);
                      setStep('read');
                      setPeekWord(null);
                      lookedUpRef.current.clear();
                      usedGlossaryRef.current = false;
                    }}
                  >
                    <RotateCcw size={15} /> Nochmal lesen
                  </button>
                  <button type="button" className="btn-primary" onClick={handleNext}>
                    Nächster Text <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </article>
    </div>
  );
}
