import { CheckCircle2 } from 'lucide-react';
import { useEffect } from 'react';
import { LEVEL_LABELS } from '../data';
import { KanjiEntry, TtsSpeed } from '../types/kanji';
import { formatReadingsForTts, stopSpeaking } from '../utils/tts';
import { DrawingPad } from './DrawingPad';
import { ModalDialog } from './ModalDialog';
import { ReadingList } from './ReadingList';
import { SoundChangeInfo } from './SoundChangeInfo';
import { SpeakButton } from './SpeakButton';

interface KanjiDetailDialogProps {
  kanji: KanjiEntry | null;
  learned: boolean;
  ttsSpeed: TtsSpeed;
  onClose: () => void;
  onToggleLearned: (char: string, next: boolean) => void;
  onPracticeSingle: (char: string) => void;
}

export function KanjiDetailDialog({
  kanji,
  learned,
  ttsSpeed,
  onClose,
  onToggleLearned,
  onPracticeSingle,
}: KanjiDetailDialogProps) {
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const handleClose = () => {
    stopSpeaking();
    onClose();
  };

  return (
    <ModalDialog open={!!kanji} onClose={handleClose} title={kanji ? `${kanji.char} · ${kanji.meaningDe.join(', ')}` : ''}>
      {kanji && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <span className={`badge badge-${kanji.level.toLowerCase()}`}>{LEVEL_LABELS[kanji.level]}</span>
              <span className="badge" style={{ background: 'var(--surface-2)' }}>{kanji.strokes} {kanji.strokes === 1 ? 'Strich' : 'Striche'}</span>
            </div>
            <button
              type="button"
              className="pill-toggle"
              aria-pressed={learned}
              onClick={() => onToggleLearned(kanji.char, !learned)}
            >
              <CheckCircle2 size={15} /> {learned ? 'Gelernt (sync)' : 'Als gelernt markieren'}
            </button>
          </div>

          <div className="kanji-hero-char">{kanji.char}</div>

          <div className="stats-row" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <div className="stat-tile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div className="stat-label">On’yomi</div>
                <div style={{ fontFamily: 'var(--font-jp)', fontWeight: 700, marginTop: 4 }}>
                  <ReadingList readings={kanji.onyomi} />
                </div>
              </div>
              {kanji.onyomi.length > 0 && (
                <SpeakButton text={formatReadingsForTts(kanji.onyomi)} speed={ttsSpeed} compact />
              )}
            </div>
            <div className="stat-tile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div className="stat-label">Kun’yomi</div>
                <div style={{ fontFamily: 'var(--font-jp)', fontWeight: 700, marginTop: 4 }}>
                  <ReadingList readings={kanji.kunyomi} />
                </div>
              </div>
              {kanji.kunyomi.length > 0 && (
                <SpeakButton text={formatReadingsForTts(kanji.kunyomi)} speed={ttsSpeed} compact />
              )}
            </div>
          </div>

          <div style={{ background: 'var(--surface-2)', padding: '10px 14px', borderRadius: 12, fontSize: '0.88rem' }}>
            <strong>Merksatz:</strong> {kanji.mnemonicDe}
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <div className="eyebrow">Beispielwörter</div>
            {kanji.words.map((w) => (
              <div key={w.jp} className="word-row" style={{ alignItems: 'center', gap: 8 }}>
                <span className="word-jp">{w.jp} <span className="muted">({w.reading})</span></span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>{w.de}</span>
                  <SpeakButton text={w.reading || w.jp} speed={ttsSpeed} compact />
                </div>
              </div>
            ))}
          </div>

          <SoundChangeInfo char={kanji.char} ttsSpeed={ttsSpeed} />

          <div className="stack" style={{ gap: 8 }}>
            <div className="eyebrow">Zeichen-Pad</div>
            <DrawingPad guideChar={kanji.char} defaultShowGuide size={200} targetStrokes={kanji.strokes} />
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              handleClose();
              onPracticeSingle(kanji.char);
            }}
          >
            Dieses Kanji üben
          </button>
        </>
      )}
    </ModalDialog>
  );
}
