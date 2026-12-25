import { CheckCircle2 } from 'lucide-react';
import { KanjiEntry } from '../types/kanji';
import { DrawingPad } from './DrawingPad';
import { ModalDialog } from './ModalDialog';

interface KanjiDetailDialogProps {
  kanji: KanjiEntry | null;
  learned: boolean;
  onClose: () => void;
  onToggleLearned: (char: string, next: boolean) => void;
  onPracticeSingle: (char: string) => void;
}

export function KanjiDetailDialog({
  kanji,
  learned,
  onClose,
  onToggleLearned,
  onPracticeSingle,
}: KanjiDetailDialogProps) {
  return (
    <ModalDialog open={!!kanji} onClose={onClose} title={kanji ? `${kanji.char} · ${kanji.meaningDe.join(', ')}` : ''}>
      {kanji && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <span className={`badge ${kanji.level === 'N5' ? 'badge-n5' : 'badge-n4'}`}>{kanji.level}</span>
              <span className="badge" style={{ background: 'var(--surface-2)' }}>{kanji.strokes} Striche</span>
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

          <div className="stats-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="stat-tile">
              <div className="stat-label">On’yomi</div>
              <div style={{ fontFamily: 'var(--font-jp)', fontWeight: 700, marginTop: 4 }}>
                {kanji.onyomi.length > 0 ? kanji.onyomi.join('・') : '–'}
              </div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Kun’yomi</div>
              <div style={{ fontFamily: 'var(--font-jp)', fontWeight: 700, marginTop: 4 }}>
                {kanji.kunyomi.length > 0 ? kanji.kunyomi.join('・') : '–'}
              </div>
            </div>
          </div>

          <div style={{ background: 'var(--surface-2)', padding: '10px 14px', borderRadius: 12, fontSize: '0.88rem' }}>
            <strong>Merksatz:</strong> {kanji.mnemonicDe}
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <div className="eyebrow">Beispielwörter</div>
            {kanji.words.map((w) => (
              <div key={w.jp} className="word-row">
                <span className="word-jp">{w.jp} <span className="muted">({w.reading})</span></span>
                <span>{w.de}</span>
              </div>
            ))}
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <div className="eyebrow">Zeichen-Pad</div>
            <DrawingPad guideChar={kanji.char} defaultShowGuide size={200} />
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onClose();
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
