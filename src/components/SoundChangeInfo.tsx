import { TtsSpeed } from '../types/kanji';
import { getSoundChangeExamples } from '../utils/soundChange';
import { SpeakButton } from './SpeakButton';

/** Zeigt, wie sich die Lesungen eines Kanji in Zusammensetzungen verändern (ひゃく → びゃく in 三百). */
export function SoundChangeInfo({ char, ttsSpeed }: { char: string; ttsSpeed: TtsSpeed }) {
  const examples = getSoundChangeExamples(char);
  if (examples.length === 0) return null;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="eyebrow">Lautwechsel</div>
      <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
        In Zusammensetzungen passt sich der Klang manchmal an. Es bleibt dieselbe Lesung.
      </p>
      {examples.map((e) => (
        <div key={e.to} className="word-row" style={{ alignItems: 'center' }}>
          <div>
            <strong>{e.from} → {e.to}</strong>
            <div>{e.word.jp} <span className="muted">({e.word.reading}) · {e.word.de}</span></div>
          </div>
          <SpeakButton text={e.word.reading} speed={ttsSpeed} compact />
        </div>
      ))}
    </div>
  );
}
