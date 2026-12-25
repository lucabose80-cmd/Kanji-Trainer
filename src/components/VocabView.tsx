import { CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TtsSpeed, VocabProgress } from '../types/kanji';
import { getVocabProgress, isVocabKnown, KANJI_VOCAB_LIST } from '../utils/vocabSync';
import { SpeakButton } from './SpeakButton';

type StatusFilter = 'all' | 'known' | 'learning' | 'new';

interface VocabViewProps {
  vocabKnowledge: Record<string, VocabProgress>;
  ttsSpeed: TtsSpeed;
  onToggleKnown: (key: string, known: boolean) => void;
  synced: boolean;
}

export function VocabView({ vocabKnowledge, ttsSpeed, onToggleKnown, synced }: VocabViewProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | 'N5' | 'N4'>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(60);

  const rows = useMemo(() => {
    const byKey = new Map<
      string,
      { key: string; reading: string; de: string; level: string; status: 'known' | 'learning' | 'new'; progress: VocabProgress }
    >();

    for (const item of KANJI_VOCAB_LIST) {
      const progress = getVocabProgress(vocabKnowledge, item.jp);
      const known = isVocabKnown(vocabKnowledge, item.jp);
      const status = known ? 'known' : progress.exposures > 0 || progress.lookups > 0 ? 'learning' : 'new';
      byKey.set(item.jp, { key: item.jp, reading: item.reading, de: item.de, level: item.level, status, progress });
    }

    for (const [key, progress] of Object.entries(vocabKnowledge)) {
      if (byKey.has(key)) continue;
      const known = isVocabKnown(vocabKnowledge, key);
      const status = known ? 'known' : progress.exposures > 0 || progress.lookups > 0 ? 'learning' : 'new';
      byKey.set(key, { key, reading: '', de: 'Aus Bunpou-Trainer / Übung', level: 'SYNC', status, progress });
    }

    return Array.from(byKey.values());
  }, [vocabKnowledge]);

  const counts = useMemo(
    () => ({
      known: rows.filter((r) => r.status === 'known').length,
      learning: rows.filter((r) => r.status === 'learning').length,
      new: rows.filter((r) => r.status === 'new').length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (levelFilter !== 'all' && r.level !== levelFilter) return false;
      if (filter !== 'all' && r.status !== filter) return false;
      if (!q) return true;
      return r.key.toLowerCase().includes(q) || r.reading.toLowerCase().includes(q) || r.de.toLowerCase().includes(q);
    });
  }, [rows, filter, levelFilter, query]);

  const visibleRows = filtered.slice(0, visibleCount);
  const remaining = filtered.length - visibleRows.length;

  return (
    <div className="stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <h1>Vokabel-Status</h1>
          <p className="muted">
            {counts.known} bekannt · {counts.learning} am Lernen · {counts.new} neu
          </p>
        </div>
        {synced && <span className="sync-pill">Sync aktiv</span>}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="search"
          className="search-input"
          style={{ flex: 1, minWidth: 200 }}
          placeholder="Suche nach Wort, Lesung oder Bedeutung …"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setVisibleCount(60); }}
          aria-label="Vokabeln durchsuchen"
        />
        <div className="segmented" role="group" aria-label="Level filtern">
          {(['all', 'N5', 'N4'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={levelFilter === lvl ? 'active' : ''}
              onClick={() => { setLevelFilter(lvl); setVisibleCount(60); }}
            >
              {lvl === 'all' ? 'Alle' : lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="segmented" style={{ width: '100%' }}>
        {(
          [
            { id: 'all', label: `Alle (${rows.length})` },
            { id: 'known', label: `Bekannt (${counts.known})` },
            { id: 'learning', label: `Lernen (${counts.learning})` },
            { id: 'new', label: `Neu (${counts.new})` },
          ] as { id: StatusFilter; label: string }[]
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            style={{ flex: 1, fontSize: '0.78rem', padding: '7px 8px' }}
            className={filter === opt.id ? 'active' : ''}
            onClick={() => { setFilter(opt.id); setVisibleCount(60); }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="stack" style={{ gap: 8 }}>
        {visibleRows.map((row) => (
          <div key={row.key} className="word-row" style={{ alignItems: 'center', padding: '12px 14px', background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className={`badge ${row.level === 'N4' ? 'badge-n4' : 'badge-n5'}`}>{row.level}</span>
                <span className="word-jp" style={{ fontSize: '1.05rem' }}>{row.key}</span>
                {row.reading && <span className="muted" style={{ fontSize: '0.82rem' }}>{row.reading}</span>}
              </div>
              <span className="muted" style={{ fontSize: '0.84rem' }}>{row.de}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <SpeakButton text={row.reading || row.key} speed={ttsSpeed} compact />
              <button
                type="button"
                className="pill-toggle"
                aria-pressed={row.status === 'known'}
                onClick={() => onToggleKnown(row.key, row.status !== 'known')}
              >
                <CheckCircle2 size={14} /> {row.status === 'known' ? 'Bekannt' : 'Kann ich'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {remaining > 0 && (
        <button
          type="button"
          className="btn-secondary"
          style={{ alignSelf: 'center', minWidth: 220 }}
          onClick={() => setVisibleCount((c) => c + 60)}
        >
          Weitere {Math.min(60, remaining)} anzeigen (noch {remaining})
        </button>
      )}
    </div>
  );
}
