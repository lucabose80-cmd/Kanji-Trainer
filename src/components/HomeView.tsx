import type { ReactNode } from 'react';
import { CheckCircle2, Flame, PenTool, Play, Target, Zap } from 'lucide-react';
import { KANJI_CATEGORIES, KANJI_LEVELS, KANJI_LIST, LEVEL_LABELS } from '../data';
import { JlptLevel, KanjiCategoryId, KanjiLevel, UserState } from '../types/kanji';
import { GrammarAppReadiness } from '../utils/examReadiness';
import { countNewToday, getDueKanjiCount, getWeakKanjiCount, isKanjiLearned } from '../utils/kanjiSession';
import { getTodayKey } from '../utils/storage';
import { ExamReadinessCard } from './ExamReadinessCard';
import { WeeklySummaryStrip } from './WeeklySummaryStrip';

interface HomeViewProps {
  state: UserState;
  catchUpCard: ReactNode;
  grammarReadiness: GrammarAppReadiness | null;
  onChangeLevel: (lvl: 'all' | KanjiLevel) => void;
  onStartDaily: () => void;
  onStartQuick5: () => void;
  onStartDraw: () => void;
  onStartWeak: () => void;
  onStartLevelCheck: (level: JlptLevel) => void;
  onStartCategory: (id: KanjiCategoryId) => void;
}

export function HomeView({
  state,
  catchUpCard,
  grammarReadiness,
  onChangeLevel,
  onStartDaily,
  onStartQuick5,
  onStartDraw,
  onStartWeak,
  onStartLevelCheck,
  onStartCategory,
}: HomeViewProps) {
  const { levelFilter, dailyGoal, newPerDay } = state.settings;
  const newLimitReached = newPerDay > 0 && countNewToday(state.progress) >= newPerDay;
  const dueCount = getDueKanjiCount(KANJI_LIST, state.progress, levelFilter);
  const weakCount = getWeakKanjiCount(KANJI_LIST, state.progress, levelFilter);
  const levelKanji = KANJI_LIST.filter((k) => levelFilter === 'all' || k.level === levelFilter);
  const learnedCount = levelKanji.filter((k) => isKanjiLearned(state.progress[k.char])).length;
  const goalPct = Math.min(100, Math.round((state.todayStats.answered / Math.max(1, dailyGoal)) * 100));
  const checkLevel: JlptLevel = levelFilter === 'N4' ? 'N4' : 'N5';
  const checkPassed = (state.passedChecks ?? []).includes(checkLevel);

  return (
    <div className="stack">
      {catchUpCard}
      <section className="card hero-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span className="eyebrow">JLPT N5 &amp; N4 · Zeichen &amp; Sync</span>
          <div className="segmented" role="group" aria-label="Level filtern">
            {(['all', ...KANJI_LEVELS] as const).map((lvl) => (
              <button key={lvl} type="button" className={levelFilter === lvl ? 'active' : ''} onClick={() => onChangeLevel(lvl)}>
                {LEVEL_LABELS[lvl]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h1>Kanji lesen, schreiben &amp; merken</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Gelernte Kanji werden automatisch mit deinem Bunpou-Trainer synchronisiert.
          </p>
        </div>

        <div className="stats-row">
          <div className="stat-tile">
            <div className="stat-value" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Flame size={16} color="var(--hanko)" /> {state.streakDays}
            </div>
            <div className="stat-label">Streak (Tage)</div>
          </div>
          <div className="stat-tile">
            <div className="stat-value">{state.todayStats.answered}<small>/{dailyGoal}</small></div>
            <div className="stat-label">Heute geübt</div>
          </div>
          <div className="stat-tile">
            <div className="stat-value" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <CheckCircle2 size={16} color="var(--matcha)" /> <span>{learnedCount}<small>/{levelKanji.length}</small></span>
            </div>
            <div className="stat-label">Gelernt{levelFilter === 'all' ? '' : ` (${LEVEL_LABELS[levelFilter]})`}</div>
          </div>
        </div>

        <div className="progress-track">
          <div className={state.todayStats.answered >= dailyGoal ? 'progress-fill done' : 'progress-fill'} style={{ width: `${goalPct}%` }} />
        </div>

        <button type="button" className="btn-primary" onClick={onStartDaily}>
          <Play size={18} /> Tages-Session · {dueCount > 0 ? `${dueCount} fällig` : `${dailyGoal} Kanji`}
        </button>
        {newLimitReached && (
          <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
            Heute hast du schon {newPerDay} neue Kanji gelernt. Bis morgen wiederholst du, was du kennst. Die Grenze änderst du in den Einstellungen.
          </p>
        )}
      </section>

      <ExamReadinessCard progress={state.progress} vocabKnowledge={state.vocabKnowledge} other={grammarReadiness} />

      <section className="quick-actions">
        <button type="button" className="quick-card" onClick={onStartQuick5}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Zap size={16} color="var(--accent)" /> 5er-Sprint
          </strong>
          <span className="muted" style={{ fontSize: '0.8rem' }}>Kurze Runde für zwischendurch</span>
        </button>
        <button type="button" className="quick-card" onClick={onStartWeak} disabled={weakCount === 0}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Target size={16} color="var(--hanko)" /> Schwächen üben
          </strong>
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            {weakCount === 0 ? 'Gerade nichts fällig' : `${weakCount} Kanji wiederholen`}
          </span>
        </button>
        <button type="button" className="quick-card" onClick={onStartDraw}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <PenTool size={16} color="var(--accent)" /> Zeichen-Übung
          </strong>
          <span className="muted" style={{ fontSize: '0.8rem' }}>Striche frei auf dem Pad üben</span>
        </button>
        <button type="button" className="quick-card" onClick={() => onStartLevelCheck(checkLevel)}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={16} color="var(--matcha)" /> {checkLevel}-Test {checkPassed ? '✓' : ''}
          </strong>
          <span className="muted" style={{ fontSize: '0.8rem' }}>15 gemischte Prüfungsfragen</span>
        </button>
      </section>

      <WeeklySummaryStrip
        history={state.history ?? {}}
        todayKey={getTodayKey()}
        dailyGoal={dailyGoal}
      />

      <section className="stack" style={{ gap: 10 }}>
        <h2>Nach Thema üben</h2>
        <div className="cat-grid">
          {KANJI_CATEGORIES.map((cat) => (
            <button key={cat.id} type="button" className="cat-card" onClick={() => onStartCategory(cat.id)}>
              <span className="cat-jp">{cat.labelJp}</span>
              <strong>{cat.labelDe}</strong>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
