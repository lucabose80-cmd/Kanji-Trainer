import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  User,
} from 'firebase/auth';
import { BookOpen, BookText, Cloud, Home, Languages, Settings } from 'lucide-react';
import { CatchUpCard } from './components/CatchUpCard';
import { HomeView } from './components/HomeView';
import { KanjiDetailDialog } from './components/KanjiDetailDialog';
import { LibraryView } from './components/LibraryView';
import { ReadingTrainerView } from './components/ReadingTrainerView';
import { SessionView } from './components/SessionView';
import { SettingsDialog } from './components/SettingsDialog';
import { UpdateBanner } from './components/UpdateBanner';
import { VocabView } from './components/VocabView';
import { auth } from './firebase';
import { signInWithGoogleUnified, signOutUnified } from './utils/nativeAuth';
import { AppSettings, KanjiEntry, KanjiSessionCard, UserState } from './types/kanji';
import { ApkUpdateInfo, checkForApkUpdate } from './utils/apkUpdateCheck';
import {
  CloudSyncStatus,
  flushCloudStatePush,
  mergeOtherAppState,
  mergeUserStateWithRemote,
  scheduleCloudStatePush,
  subscribeCloudState,
} from './utils/cloudSync';
import { buildDailyExtras, DailyExtra } from './utils/dailyExtras';
import {
  buildCatchUpRound,
  describeCatchUpPending,
  getCatchUpPending,
  recordCatchUpKanji,
} from './utils/catchUp';
import { countCatchUpAnswer, useCatchUp } from './utils/useCatchUp';
import { triggerHaptic } from './utils/haptics';
import {
  buildKanjiSession,
  getLearnedKanjiArray,
  importLearnedKanji,
  isKanjiLearned,
  recordDailyActivity,
  recordKanjiResult,
  toggleKanjiLearned,
} from './utils/kanjiSession';
import {
  fetchRemoteKnownKanji,
  pushKnownKanjiNow,
  scheduleKnownKanjiSync,
} from './utils/knownKanjiWriter';
import {
  ensureDailySyncCode,
  loadCachedSyncCode,
  pushDailySyncNow,
  rotateDailySyncCode,
  pushResetHourToNihongo,
  scheduleDailySyncPush,
  subscribeSharedResetHour,
} from './utils/dailySyncWriter';
import {
  loadDailyResetHour,
  loadDailyResetHourUpdatedAt,
  saveDailyResetHourLocal,
} from './utils/resetHour';
import { getTodayKey, normalizeRollover } from './utils/storage';
import {
  checkOtaUpdate,
  initOfflineFirstOtaUpdater,
  isNativeAndroid,
  notifyNativeAppResumed,
  OtaCheckResult,
} from './utils/nativeUpdater';
import {
  exportUserStateJson,
  importUserStateJson,
  loadUserState,
  resetUserState,
  restoreBackup,
  saveUserState,
} from './utils/storage';
import { loadCachedGrammarAppReadiness, readinessSinceReset, subscribeGrammarAppReadiness } from './utils/examReadiness';
import { applyColorScheme, COLOR_SCHEME_STORAGE_KEY } from './utils/theme';
import {
  mergeRemoteKnownVocab,
  pushKnownVocabNow,
  recordVocabLookup,
  recordVocabQuiz,
  recordVocabUnassistedExposure,
  scheduleKnownVocabSync,
  setVocabKnownManual,
  subscribeKnownVocab,
  subscribeOtherAppVocab,
} from './utils/vocabSync';

type StartConfig = Parameters<typeof buildKanjiSession>[0] & {
  /** Tages-Session: endet mit einer passenden Übung aus Lesen oder Vokabeln. */
  withExtras?: boolean;
  /** Prüft nach einer langen Pause, was noch sitzt. */
  catchUp?: boolean;
};

type Tab = 'home' | 'reading' | 'library' | 'vocab';

export function App() {
  const [state, setState] = useState<UserState>(() => loadUserState());
  const [tab, setTab] = useState<Tab>('home');
  const [activeSession, setActiveSession] = useState<{ id: number; cards: KanjiSessionCard[]; extras: DailyExtra[]; startConfig: StartConfig } | null>(null);
  const [selectedKanji, setSelectedKanji] = useState<KanjiEntry | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [otaUpdate, setOtaUpdate] = useState<OtaCheckResult | null>(null);
  const [apkUpdate, setApkUpdate] = useState<ApkUpdateInfo | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('local');
  const [cloudReadyUid, setCloudReadyUid] = useState<string | null>(null);
  const [dailySyncCode, setDailySyncCode] = useState<string | null>(() => loadCachedSyncCode());
  const [resetHour, setResetHour] = useState<number>(() => loadDailyResetHour());
  const stateRef = useRef<UserState>(state);
  const userRef = useRef<User | null>(user);
  const dailySyncCodeRef = useRef<string | null>(dailySyncCode);
  const cloudReadyUidRef = useRef<string | null>(cloudReadyUid);
  stateRef.current = state;
  userRef.current = user;
  dailySyncCodeRef.current = dailySyncCode;
  cloudReadyUidRef.current = cloudReadyUid;

  useEffect(() => {
    if (!user?.uid) return undefined;
    return subscribeSharedResetHour(user.uid, dailySyncCode, (hour, updatedAt, source) => {
      if (updatedAt > loadDailyResetHourUpdatedAt()) {
        saveDailyResetHourLocal(hour, updatedAt);
        setResetHour(hour);
        setState((prev) => normalizeRollover(prev));
        if (source === 'aufgabenliste') {
          void pushResetHourToNihongo(user.uid, dailySyncCode, hour, updatedAt);
        }
      }
    });
  }, [user?.uid, dailySyncCode]);

  const [grammarReadiness, setGrammarReadiness] = useState(() => loadCachedGrammarAppReadiness());
  useEffect(() => {
    if (!user?.uid) return undefined;
    return subscribeGrammarAppReadiness(user.uid, setGrammarReadiness);
  }, [user?.uid]);
  const dismissedApkSessionRef = useRef<string | null>(null);
  const lastResumeCheckRef = useRef<number>(0);

  const catchUp = useCatchUp(state.history, state.lastActiveDate, getTodayKey());
  const catchUpPending = useMemo(
    () => getCatchUpPending({ progress: state.progress, vocabKnowledge: state.vocabKnowledge }, catchUp.pause),
    [state.progress, state.vocabKnowledge, catchUp.pause],
  );
  const catchUpCount = catchUpPending.kanji.length + catchUpPending.vocab.length;

  const learnedArray = useMemo(() => getLearnedKanjiArray(state.progress), [state.progress]);

  useEffect(() => {
    saveUserState(state);
    if (user?.uid) {
      scheduleCloudStatePush(user.uid, state, setCloudStatus);
    }
  }, [state, user?.uid]);

  useEffect(() => {
    const flushAll = () => {
      const uid = userRef.current?.uid ?? null;
      if (uid) {
        flushCloudStatePush(uid, stateRef.current, setCloudStatus);
        if (dailySyncCodeRef.current && cloudReadyUidRef.current === uid) {
          void pushDailySyncNow(uid, dailySyncCodeRef.current, 'kanji', {
            date: stateRef.current.todayStats.date,
            answered: stateRef.current.todayStats.answered,
            correct: stateRef.current.todayStats.correct,
            goal: stateRef.current.settings.dailyGoal,
            streakDays: stateRef.current.streakDays,
          }).catch(() => undefined);
        }
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushAll();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flushAll);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flushAll);
    };
  }, []);

  // Tageswechsel auch dann übernehmen, wenn die App offen bleibt oder zurückkehrt
  useEffect(() => {
    const rollover = () => {
      if (document.visibilityState === 'visible') setState((prev) => normalizeRollover(prev));
    };
    document.addEventListener('visibilitychange', rollover);
    const timer = window.setInterval(rollover, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', rollover);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, activeSession?.id]);

  useEffect(() => {
    applyColorScheme(state.settings.colorScheme);
  }, [state.settings.colorScheme]);

  // Listen for Firebase Auth and sync knownKanji, knownVocab & full cloud backup
  useEffect(() => {
    void getRedirectResult(auth).catch(() => undefined);
    let unsubVocab: (() => void) | null = null;
    let unsubOtherVocab: (() => void) | null = null;
    let unsubCloud: (() => void) | null = null;
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setCloudReadyUid(null);
      if (unsubVocab) {
        unsubVocab();
        unsubVocab = null;
      }
      if (unsubOtherVocab) {
        unsubOtherVocab();
        unsubOtherVocab = null;
      }
      if (unsubCloud) {
        unsubCloud();
        unsubCloud = null;
      }
      if (nextUser) {
        unsubCloud = subscribeCloudState(
          nextUser.uid,
          (remote) => {
            setState((prev) => mergeUserStateWithRemote(prev, remote));
          },
          setCloudStatus,
          () => setCloudReadyUid(nextUser.uid),
        );
        void fetchRemoteKnownKanji(nextUser.uid).then((remoteKanji) => {
          if (remoteKanji.length === 0) return;
          // Nach dem Zurücksetzen zählt nur der eigene Stand, die Liste kann noch die alte sein.
          setState((prev) => (prev.resetAt ? prev : importLearnedKanji(prev, remoteKanji)));
        });
        unsubVocab = subscribeKnownVocab(nextUser.uid, (payload) => {
          setState((prev) => {
            // Die Liste kennt keine Zeiten und könnte gelöschte Wörter zurückbringen.
            if (prev.resetAt) return prev;
            const vocabKnowledge = mergeRemoteKnownVocab(prev.vocabKnowledge, payload);
            return vocabKnowledge === prev.vocabKnowledge ? prev : { ...prev, vocabKnowledge };
          });
        });
        unsubOtherVocab = subscribeOtherAppVocab(nextUser.uid, (remote) => {
          setState((prev) => mergeOtherAppState(prev, remote));
        });
        void ensureDailySyncCode(nextUser.uid)
          .then((code) => setDailySyncCode(code))
          .catch((err) => console.warn('Daily sync code init deferred:', err));
      } else {
        setCloudStatus('local');
        setDailySyncCode(null);
      }
    });
    return () => {
      unsub();
      if (unsubVocab) unsubVocab();
      if (unsubOtherVocab) unsubOtherVocab();
      if (unsubCloud) unsubCloud();
    };
  }, []);

  // Debounced sync to shared users/{uid}/shared/knownKanji & knownVocab
  useEffect(() => {
    scheduleKnownKanjiSync(cloudReadyUid, learnedArray, (ts) => {
      setState((prev) => (prev.lastSyncedAt === ts ? prev : { ...prev, lastSyncedAt: ts }));
    });
  }, [cloudReadyUid, learnedArray]);

  useEffect(() => {
    scheduleKnownVocabSync(cloudReadyUid, state.vocabKnowledge);
  }, [cloudReadyUid, state.vocabKnowledge]);
  // Debounced push of today's progress to dailySync/{syncCode} for Aufgabenliste
  useEffect(() => {
    scheduleDailySyncPush(cloudReadyUid, dailySyncCode, 'kanji', {
      date: state.todayStats.date,
      answered: state.todayStats.answered,
      correct: state.todayStats.correct,
      goal: state.settings.dailyGoal,
      streakDays: state.streakDays,
    });
  }, [
    cloudReadyUid,
    dailySyncCode,
    state.todayStats.date,
    state.todayStats.answered,
    state.todayStats.correct,
    state.settings.dailyGoal,
    state.streakDays,
  ]);

  // Sync theme across tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === COLOR_SCHEME_STORAGE_KEY) {
        const next = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system';
        setState((prev) => ({ ...prev, settings: { ...prev.settings, colorScheme: next } }));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // OTA & App-Hub APK checks on Android startup & resume
  useEffect(() => {
    if (!isNativeAndroid()) return;
    let active = true;
    void initOfflineFirstOtaUpdater((res) => {
      if (active) setOtaUpdate(res);
    });
    void checkForApkUpdate({ force: true }).then((info) => {
      if (active && info && dismissedApkSessionRef.current !== info.versionKey) {
        setApkUpdate(info);
      }
    });
    const listenerPromise = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) return;
      void notifyNativeAppResumed();
      const now = Date.now();
      if (now - lastResumeCheckRef.current > 60_000) {
        lastResumeCheckRef.current = now;
        void checkOtaUpdate().then((res) => {
          if (active && res.status === 'ready' && res.applyNow) {
            setOtaUpdate(res);
          }
        });
        void checkForApkUpdate({ force: true }).then((info) => {
          if (active && info && dismissedApkSessionRef.current !== info.versionKey) {
            setApkUpdate(info);
          }
        });
      }
    });
    return () => {
      active = false;
      void listenerPromise.then((l) => l.remove());
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const startSession = useCallback(
    (startConfig: StartConfig) => {
      if (startConfig.catchUp) {
        const round = buildCatchUpRound({ progress: state.progress, vocabKnowledge: state.vocabKnowledge }, catchUp.pause);
        setActiveSession((prev) => ({ id: (prev?.id ?? 0) + 1, ...round, startConfig }));
        return;
      }
      const cards = buildKanjiSession(startConfig, state.progress);
      const extras = startConfig.withExtras
        ? buildDailyExtras({
            levelFilter: startConfig.levelFilter,
            progress: state.progress,
            vocabKnowledge: state.vocabKnowledge,
            readingProgress: state.readingProgress ?? {},
          })
        : [];
      setActiveSession((prev) => ({ id: (prev?.id ?? 0) + 1, cards, extras, startConfig }));
    },
    [state.progress, state.vocabKnowledge, state.readingProgress, catchUp.pause],
  );

  const handleToggleLearned = useCallback((char: string, learned: boolean) => {
    setState((prev) => toggleKanjiLearned(prev, char, learned));
  }, []);

  const handleVocabLookup = useCallback((key: string) => {
    setState((prev) => ({
      ...prev,
      vocabKnowledge: recordVocabLookup(prev.vocabKnowledge, key),
    }));
  }, []);

  const handleVocabQuiz = useCallback((key: string, isCorrect: boolean) => {
    setState((prev) => ({
      ...prev,
      vocabKnowledge: recordVocabQuiz(prev.vocabKnowledge, key, isCorrect),
    }));
  }, []);

  const handleVocabUnassisted = useCallback((keys: string[]) => {
    setState((prev) => ({
      ...prev,
      vocabKnowledge: recordVocabUnassistedExposure(prev.vocabKnowledge, keys),
    }));
  }, []);

  const handlePracticeAnswer = useCallback((ok: boolean) => {
    setState((prev) => recordDailyActivity(prev, ok));
  }, []);

  const handleCompletePassage = useCallback((passageId: string, score: number, total: number) => {
    setState((prev) => {
      const existing = prev.readingProgress?.[passageId];
      // Ein Ergebnis aus der früheren Verständnisabfrage hatte eine andere Fragenzahl.
      const isBetter = !existing || score * existing.total >= existing.bestScore * total;
      const passed = Boolean(existing?.passed || score / Math.max(1, total) >= 0.66);
      return {
        ...prev,
        readingProgress: {
          ...(prev.readingProgress ?? {}),
          [passageId]: { ...(isBetter ? { bestScore: score, total } : existing), passed, completedAt: new Date().toISOString() },
        },
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const handleCheckUpdates = async (): Promise<string> => {
    if (!isNativeAndroid()) return 'Im Browser aktualisiert sich die App automatisch über Vercel.';
    dismissedApkSessionRef.current = null;
    const apk = await checkForApkUpdate({ force: true });
    if (apk) {
      setApkUpdate(apk);
      return `Neue APK verfügbar (${apk.latestVersion || 'Update'}).`;
    }
    const ota = await checkOtaUpdate();
    if (ota.status === 'ready') setOtaUpdate(ota);
    return ota.message;
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <button type="button" className="brand-btn" onClick={() => { setActiveSession(null); setTab('home'); }}>
          <span className="hanko-logo" aria-hidden="true">漢</span>
          <span className="brand-name">Kanji-Trainer</span>
        </button>

        <nav className="header-nav-desktop" aria-label="Hauptnavigation">
          <button type="button" className={`nav-item ${!activeSession && tab === 'home' ? 'active' : ''}`} onClick={() => { setActiveSession(null); setTab('home'); }}>
            <Home size={17} /> Start
          </button>
          <button type="button" className={`nav-item ${!activeSession && tab === 'reading' ? 'active' : ''}`} onClick={() => { setActiveSession(null); setTab('reading'); }}>
            <BookText size={17} /> Lesen
          </button>
          <button type="button" className={`nav-item ${!activeSession && tab === 'library' ? 'active' : ''}`} onClick={() => { setActiveSession(null); setTab('library'); }}>
            <BookOpen size={17} /> Kanji
          </button>
          <button type="button" className={`nav-item ${!activeSession && tab === 'vocab' ? 'active' : ''}`} onClick={() => { setActiveSession(null); setTab('vocab'); }}>
            <Languages size={17} /> Vokabeln
          </button>
        </nav>

        <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="sync-pill sync-status"
            style={{ border: 'none', cursor: 'pointer', fontSize: '0.72rem' }}
            onClick={() => setSettingsOpen(true)}
            title="Cloud-Sync-Status"
          >
            <Cloud size={12} />
            <span>
              {cloudStatus === 'synced'
                ? 'Aktuell'
                : cloudStatus === 'syncing'
                  ? 'Speichert…'
                  : cloudStatus === 'offline'
                    ? 'Offline'
                    : 'Lokal'}
            </span>
          </button>
          <button type="button" className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Einstellungen öffnen">
            <Settings size={18} />
          </button>
        </div>
      </header>

      <main className="app-main">
        <UpdateBanner
          otaUpdate={otaUpdate}
          apkUpdate={apkUpdate}
          onDismissApk={() => {
            if (apkUpdate) dismissedApkSessionRef.current = apkUpdate.versionKey;
            setApkUpdate(null);
          }}
          onDismissOta={() => setOtaUpdate(null)}
        />

        {activeSession ? (
          <SessionView
            key={activeSession.id}
            cards={activeSession.cards}
            extras={activeSession.extras}
            onPracticeAnswer={(ok) => {
              triggerHaptic(ok ? 'success' : 'error', state.settings.hapticsEnabled);
              handlePracticeAnswer(ok);
              if (activeSession.startConfig.catchUp) catchUp.update(countCatchUpAnswer(ok));
            }}
            onCompletePassage={handleCompletePassage}
            progressMap={state.progress}
            seenIntroIds={state.seenIntroIds}
            onMarkIntroSeen={(char) =>
              setState((prev) =>
                prev.seenIntroIds.includes(char)
                  ? prev
                  : { ...prev, seenIntroIds: [...prev.seenIntroIds, char] },
              )
            }
            romajiEnabled={state.settings.romajiConverterEnabled}
            ttsSpeed={state.settings.ttsSpeed}
            autoSpeak={state.settings.autoSpeak}
            onResult={(char, ok, isRepeat) => {
              triggerHaptic(ok ? 'success' : 'error', state.settings.hapticsEnabled);
              if (activeSession.startConfig.catchUp) {
                catchUp.update(countCatchUpAnswer(ok));
                setState((prev) => recordCatchUpKanji(prev, char, ok));
              } else if (isRepeat) {
                handlePracticeAnswer(ok);
              } else {
                setState((prev) => recordKanjiResult(prev, char, ok));
              }
            }}
            onToggleLearned={handleToggleLearned}
            onExit={() => setActiveSession(null)}
            onRestart={() => startSession(activeSession.startConfig)}
            levelCheckLevel={activeSession.startConfig.checkLevel}
            catchUpPending={activeSession.startConfig.catchUp ? catchUpCount : undefined}
            onPassLevelCheck={(lvl) =>
              setState((prev) =>
                (prev.passedChecks ?? []).includes(lvl)
                  ? prev
                  : { ...prev, passedChecks: [...(prev.passedChecks ?? []), lvl], updatedAt: new Date().toISOString() },
              )
            }
            onVocabLookup={handleVocabLookup}
            onVocabQuiz={handleVocabQuiz}
            onVocabUnassisted={handleVocabUnassisted}
          />
        ) : tab === 'home' ? (
          <HomeView
            state={state}
            catchUpCard={
              <CatchUpCard
                catchUp={catchUp}
                pendingText={describeCatchUpPending(catchUpPending)}
                pendingCount={catchUpCount}
                onStart={() => startSession({ mode: 'daily', levelFilter: 'all', catchUp: true })}
              />
            }
            grammarReadiness={readinessSinceReset(grammarReadiness, state.resetAt)}
            onChangeLevel={(lvl) => updateSettings({ levelFilter: lvl })}
            onStartDaily={() => startSession({ mode: 'daily', levelFilter: state.settings.levelFilter, count: state.settings.dailyGoal, newPerDay: state.settings.newPerDay, withExtras: true })}
            onStartQuick5={() => startSession({ mode: 'daily', levelFilter: state.settings.levelFilter, count: 5, newPerDay: state.settings.newPerDay })}
            onStartDraw={() => startSession({ mode: 'draw', levelFilter: state.settings.levelFilter, count: 6 })}
            onStartWeak={() => startSession({ mode: 'weak', levelFilter: state.settings.levelFilter, count: 8 })}
            onStartLevelCheck={(lvl) => startSession({ mode: 'daily', levelFilter: lvl, count: 15, checkLevel: lvl })}
            onStartCategory={(categoryId) => startSession({ mode: 'category', levelFilter: state.settings.levelFilter, categoryId, count: 8 })}
          />
        ) : tab === 'reading' ? (
          <ReadingTrainerView
            defaultLevel={state.settings.levelFilter === 'Extra' ? 'all' : state.settings.levelFilter}
            progress={state.progress}
            readingProgress={state.readingProgress ?? {}}
            romajiEnabled={state.settings.romajiConverterEnabled}
            hapticsEnabled={state.settings.hapticsEnabled}
            onRecordAnswer={handlePracticeAnswer}
            onCompletePassage={handleCompletePassage}
            onVocabLookup={handleVocabLookup}
            onVocabUnassisted={handleVocabUnassisted}
          />
        ) : tab === 'library' ? (
          <LibraryView state={state} onSelectKanji={setSelectedKanji} />
        ) : (
          <VocabView
            progressMap={state.progress}
            vocabKnowledge={state.vocabKnowledge}
            ttsSpeed={state.settings.ttsSpeed}
            onToggleKnown={(key, known) =>
              setState((prev) => ({
                ...prev,
                vocabKnowledge: setVocabKnownManual(prev.vocabKnowledge, key, known),
              }))
            }
            synced={!!user}
            hapticsEnabled={state.settings.hapticsEnabled}
            onVocabQuiz={handleVocabQuiz}
            onRecordAnswer={handlePracticeAnswer}
          />
        )}
      </main>

      {!activeSession && (
        <nav className="bottom-nav" aria-label="Navigation">
          <button type="button" className={`nav-item ${tab === 'home' ? 'active' : ''}`} onClick={() => setTab('home')}>
            <Home size={20} /><span>Start</span>
          </button>
          <button type="button" className={`nav-item ${tab === 'reading' ? 'active' : ''}`} onClick={() => setTab('reading')}>
            <BookText size={20} /><span>Lesen</span>
          </button>
          <button type="button" className={`nav-item ${tab === 'library' ? 'active' : ''}`} onClick={() => setTab('library')}>
            <BookOpen size={20} /><span>Kanji</span>
          </button>
          <button type="button" className={`nav-item ${tab === 'vocab' ? 'active' : ''}`} onClick={() => setTab('vocab')}>
            <Languages size={20} /><span>Vokabeln</span>
          </button>
        </nav>
      )}

      <KanjiDetailDialog
        kanji={selectedKanji}
        learned={selectedKanji ? isKanjiLearned(state.progress[selectedKanji.char]) : false}
        ttsSpeed={state.settings.ttsSpeed}
        onClose={() => setSelectedKanji(null)}
        onToggleLearned={handleToggleLearned}
        onPracticeSingle={(char) => startSession({ mode: 'single', levelFilter: 'all', singleChar: char })}
      />

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={state.settings}
        onUpdateSettings={updateSettings}
        onExportBackup={() => {
          const blob = new Blob([exportUserStateJson(state)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `kanji-trainer-backup-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        }}
        onImportBackup={(json) => {
          const imported = importUserStateJson(json);
          setState((prev) => restoreBackup(prev, imported));
        }}
        onResetProgress={() => {
          setState((prev) => resetUserState(prev));
          setActiveSession(null);
          setTab('home');
          setSettingsOpen(false);
        }}
        onCheckUpdates={handleCheckUpdates}
        user={user}
        learnedCount={learnedArray.length}
        lastSyncedAt={state.lastSyncedAt}
        dailySyncCode={dailySyncCode}
        resetHour={resetHour}
        onChangeResetHour={(nextHour) => {
          const nowIso = new Date().toISOString();
          saveDailyResetHourLocal(nextHour, nowIso);
          setResetHour(nextHour);
          setState((prev) => {
            if (prev.todayStats.answered === 0) {
              return { ...prev, todayStats: { ...prev.todayStats, date: getTodayKey() } };
            }
            return prev;
          });
          if (user) {
            void pushResetHourToNihongo(user.uid, dailySyncCode, nextHour, nowIso);
          }
        }}
        onRotateDailySyncCode={async () => {
          if (!user) return;
          const nextCode = await rotateDailySyncCode(user.uid, dailySyncCode);
          setDailySyncCode(nextCode);
          await pushDailySyncNow(user.uid, nextCode, 'kanji', {
            date: state.todayStats.date,
            answered: state.todayStats.answered,
            correct: state.todayStats.correct,
            goal: state.settings.dailyGoal,
            streakDays: state.streakDays,
          });
        }}
        onSyncNow={async () => {
          if (!user) return;
          const ts = await pushKnownKanjiNow(user.uid, learnedArray);
          await pushKnownVocabNow(user.uid, state.vocabKnowledge);
          if (dailySyncCode) {
            await pushDailySyncNow(user.uid, dailySyncCode, 'kanji', {
              date: state.todayStats.date,
              answered: state.todayStats.answered,
              correct: state.todayStats.correct,
              goal: state.settings.dailyGoal,
              streakDays: state.streakDays,
            });
          }
          setState((prev) => ({ ...prev, lastSyncedAt: ts }));
        }}
        onSignInEmail={async (email, pass, isReg) => {
          if (isReg) await createUserWithEmailAndPassword(auth, email, pass);
          else await signInWithEmailAndPassword(auth, email, pass);
        }}
        onSignInGoogle={async () => {
          await signInWithGoogleUnified();
        }}
        onSignOut={async () => {
          await signOutUnified();
        }}
      />
    </div>
  );
}

export default App;
