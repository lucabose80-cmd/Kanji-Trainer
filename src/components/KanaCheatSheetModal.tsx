import { X } from 'lucide-react';
import { useState } from 'react';
import { TtsSpeed } from '../types/kanji';
import { speakJapanese } from '../utils/tts';

interface KanaCheatSheetModalProps {
  open: boolean;
  onClose: () => void;
  ttsSpeed: TtsSpeed;
}

const HIRAGANA_BASIC = [
  'あ', 'い', 'う', 'え', 'お',
  'か', 'き', 'く', 'け', 'こ',
  'さ', 'し', 'す', 'せ', 'そ',
  'た', 'ち', 'つ', 'て', 'と',
  'な', 'に', 'ぬ', 'ね', 'の',
  'は', 'ひ', 'ふ', 'へ', 'ほ',
  'ま', 'み', 'む', 'め', 'も',
  'や', '', 'ゆ', '', 'よ',
  'ら', 'り', 'る', 'れ', 'ろ',
  'わ', '', 'を', '', 'ん',
];

const HIRAGANA_DAKUTEN = [
  'が', 'ぎ', 'ぐ', 'げ', 'ご',
  'ざ', 'じ', 'ず', 'ぜ', 'ぞ',
  'だ', 'ぢ', 'づ', 'で', 'ど',
  'ば', 'び', 'ぶ', 'べ', 'ぼ',
  'ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ',
];

const HIRAGANA_YOON = [
  'きゃ', 'きゅ', 'きょ',
  'しゃ', 'しゅ', 'しょ',
  'ちゃ', 'ちゅ', 'ちょ',
  'にゃ', 'にゅ', 'にょ',
  'りゃ', 'りゅ', 'りょ',
];

const KATAKANA_BASIC = [
  'ア', 'イ', 'ウ', 'エ', 'オ',
  'カ', 'キ', 'ク', 'ケ', 'コ',
  'サ', 'シ', 'ス', 'セ', 'ソ',
  'タ', 'チ', 'ツ', 'テ', 'ト',
  'ナ', 'ニ', 'ヌ', 'ネ', 'ノ',
  'ハ', 'ヒ', 'フ', 'ヘ', 'ホ',
  'マ', 'ミ', 'ム', 'メ', 'モ',
  'ヤ', '', 'ユ', '', 'ヨ',
  'ラ', 'リ', 'ル', 'レ', 'ロ',
  'ワ', '', 'ヲ', '', 'ン',
];

const KATAKANA_DAKUTEN = [
  'ガ', 'ギ', 'グ', 'ゲ', 'ゴ',
  'ザ', 'ジ', 'ズ', 'ゼ', 'ゾ',
  'ダ', 'ヂ', 'ヅ', 'デ', 'ド',
  'バ', 'ビ', 'ブ', 'ベ', 'ボ',
  'パ', 'ピ', 'プ', 'ペ', 'ポ',
];

const KATAKANA_YOON = [
  'キャ', 'キュ', 'キョ',
  'シャ', 'シュ', 'ショ',
  'チャ', 'チュ', 'チョ',
  'ニャ', 'ニュ', 'ニョ',
  'リャ', 'リュ', 'リョ',
];

export function KanaCheatSheetModal({ open, onClose, ttsSpeed }: KanaCheatSheetModalProps) {
  const [script, setScript] = useState<'hiragana' | 'katakana'>('hiragana');

  if (!open) return null;

  const basic = script === 'hiragana' ? HIRAGANA_BASIC : KATAKANA_BASIC;
  const dakuten = script === 'hiragana' ? HIRAGANA_DAKUTEN : KATAKANA_DAKUTEN;
  const yoon = script === 'hiragana' ? HIRAGANA_YOON : KATAKANA_YOON;

  const renderGrid = (items: string[], cols: number) => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: 6,
      }}
    >
      {items.map((kana, idx) =>
        kana ? (
          <button
            key={`${script}-${kana}-${idx}`}
            type="button"
            onClick={() => speakJapanese(kana, ttsSpeed)}
            style={{
              padding: '8px 4px',
              borderRadius: 8,
              border: '1px solid var(--border, rgba(128,128,128,0.22))',
              background: 'var(--surface-2, rgba(128,128,128,0.08))',
              color: 'var(--text, inherit)',
              fontSize: cols === 3 ? '1rem' : '1.15rem',
              fontWeight: 600,
              cursor: 'pointer',
              textAlign: 'center',
            }}
            title={`${kana} anhören`}
          >
            {kana}
          </button>
        ) : (
          <span key={`${script}-empty-${idx}`} />
        ),
      )}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kana-Spickzettel"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(0, 0, 0, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="card stack"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 460,
          maxHeight: '86vh',
          overflowY: 'auto',
          gap: 14,
          background: 'var(--surface, #ffffff)',
          color: 'var(--text, inherit)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>あ/ア Kana-Spickzettel</h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.8rem' }}>
              Antippen zum Anhören
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">
            <X size={18} />
          </button>
        </div>

        <div className="segmented" role="tablist" aria-label="Schrift wählen">
          <button
            type="button"
            role="tab"
            aria-selected={script === 'hiragana'}
            className={script === 'hiragana' ? 'active' : ''}
            onClick={() => setScript('hiragana')}
          >
            Hiragana (あ)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={script === 'katakana'}
            className={script === 'katakana' ? 'active' : ''}
            onClick={() => setScript('katakana')}
          >
            Katakana (ア)
          </button>
        </div>

        <div className="stack" style={{ gap: 10 }}>
          <div className="eyebrow">Grundzeichen</div>
          {renderGrid(basic, 5)}
          <div className="eyebrow" style={{ marginTop: 4 }}>Stimmhaft (Dakuten)</div>
          {renderGrid(dakuten, 5)}
          <div className="eyebrow" style={{ marginTop: 4 }}>Häufige Verbindungen (Yōon)</div>
          {renderGrid(yoon, 3)}
        </div>

        <button type="button" className="btn-secondary" onClick={onClose} style={{ alignSelf: 'flex-end' }}>
          Schließen
        </button>
      </div>
    </div>
  );
}
