import { Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { KANJI_LEVELS, KANJI_LIST, LEVEL_LABELS } from '../data';
import { KanjiEntry, KanjiLevel, UserState } from '../types/kanji';
import { normalizeReading } from '../utils/readingEvaluator';
import { isKanjiLearned } from '../utils/kanjiSession';

interface LibraryViewProps {
  state: UserState;
  onSelectKanji: (k: KanjiEntry) => void;
}

export function LibraryView({ state, onSelectKanji }: LibraryViewProps) {
  const [level, setLevel] = useState<'all' | KanjiLevel>('all');
  const [status, setStatus] = useState<'all' | 'learned' | 'open'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qReading = normalizeReading(q);
    return KANJI_LIST.filter((k) => {
      if (level !== 'all' && k.level !== level) return false;
      const learned = isKanjiLearned(state.progress[k.char]);
      if (status === 'learned' && !learned) return false;
      if (status === 'open' && learned) return false;
      if (!q) return true;
      return (
        k.char.includes(q) ||
        k.meaningDe.some((m) => m.toLowerCase().includes(q)) ||
        (qReading.length > 0 && [...k.onyomi, ...k.kunyomi].some((r) => normalizeReading(r).includes(qReading)))
      );
    });
  }, [level, status, query, state.progress]);

  return (
    <div className="stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1>Kanji-Bibliothek</h1>
          <p className="muted">{filtered.length} von {KANJI_LIST.length} Kanji{level === 'Extra' ? ' · über N4, für die Prüfung nicht nötig' : ''}</p>
        </div>
        <div className="segmented">
          {(['all', ...KANJI_LEVELS] as const).map((lvl) => (
            <button key={lvl} type="button" className={level === lvl ? 'active' : ''} onClick={() => setLevel(lvl)}>
              {LEVEL_LABELS[lvl]}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input
          type="search"
          className="search-input"
          placeholder="Suche nach Kanji, Bedeutung oder Lesung …"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Kanji durchsuchen"
        />
        <div className="segmented">
          {(
            [
              { id: 'all', label: 'Alle' },
              { id: 'learned', label: 'Gelernt' },
              { id: 'open', label: 'Offen' },
            ] as const
          ).map((opt) => (
            <button key={opt.id} type="button" className={status === opt.id ? 'active' : ''} onClick={() => setStatus(opt.id)}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 && (
        <p className="muted" style={{ textAlign: 'center', padding: '24px 0' }}>Keine Kanji gefunden.</p>
      )}

      <div className="kanji-grid">
        {filtered.map((k) => {
          const learned = isKanjiLearned(state.progress[k.char]);
          return (
            <button
              key={k.char}
              type="button"
              className={`kanji-tile ${learned ? 'learned' : ''}`}
              onClick={() => onSelectKanji(k)}
              aria-label={`${k.char} ${k.meaningDe[0]}`}
            >
              {learned && <Check size={14} className="kanji-tile-check" />}
              <span className="kanji-tile-char">{k.char}</span>
              <span className="kanji-tile-mean">{k.meaningDe[0]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
