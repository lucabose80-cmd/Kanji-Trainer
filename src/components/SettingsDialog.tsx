import { Capacitor } from '@capacitor/core';
import { User } from 'firebase/auth';
import { useState } from 'react';
import { APP_VERSION } from '../data/appMeta';
import { AppSettings, ColorSchemePreference } from '../types/kanji';
import { getSystemPrefersDark } from '../utils/theme';
import { testJapaneseTts } from '../utils/tts';
import { ModalDialog } from './ModalDialog';
import { ResetProgressSection } from './ResetProgressSection';

function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const code = (err as { code?: string })?.code ?? raw;
  if (code.includes('invalid-credential') || code.includes('user-not-found') || code.includes('wrong-password')) {
    return 'E-Mail oder Passwort ungültig. Noch kein Konto? Tippe zuerst auf „Registrieren“.';
  }
  if (code.includes('email-already-in-use')) {
    return 'Diese E-Mail ist bereits registriert – bitte auf „Anmelden“ tippen.';
  }
  if (code.includes('weak-password')) {
    return 'Passwort muss mindestens 6 Zeichen lang sein.';
  }
  if (code.includes('invalid-email')) {
    return 'Bitte eine gültige E-Mail-Adresse eingeben.';
  }
  if (code.includes('unauthorized-domain')) {
    return 'Diese Domain ist in Firebase Auth noch nicht freigeschaltet.';
  }
  if (code.includes('operation-not-allowed')) {
    return 'Diese Anmeldeart ist in Firebase noch nicht aktiviert.';
  }
  if (code.includes('popup-blocked')) {
    return 'Anmelde-Popup wurde blockiert – bitte erlauben oder E-Mail & Passwort nutzen.';
  }
  if (code.includes('popup-closed-by-user')) {
    return 'Anmeldung abgebrochen.';
  }
  return err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.';
}

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (json: string) => void;
  onResetProgress: () => void;
  onCheckUpdates: () => Promise<string>;
  user: User | null;
  learnedCount: number;
  lastSyncedAt: string | null;
  dailySyncCode: string | null;
  onRotateDailySyncCode: () => Promise<void>;
  resetHour: number;
  onChangeResetHour: (hour: number) => void;
  onSyncNow: () => Promise<void>;
  onSignInEmail: (email: string, pass: string, isRegister: boolean) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsDialog({
  open,
  onClose,
  settings,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onResetProgress,
  onCheckUpdates,
  user,
  learnedCount,
  lastSyncedAt,
  dailySyncCode,
  onRotateDailySyncCode,
  resetHour,
  onChangeResetHour,
  onSyncNow,
  onSignInEmail,
  onSignInGoogle,
  onSignOut,
}: SettingsDialogProps) {
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [ttsTestMsg, setTtsTestMsg] = useState<string | null>(null);
  const [ttsTesting, setTtsTesting] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [copiedSync, setCopiedSync] = useState(false);
  const [busy, setBusy] = useState(false);
  const systemDark = getSystemPrefersDark();

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      onImportBackup(await file.text());
      setUpdateMsg('Backup importiert.');
    } catch {
      setUpdateMsg('Backup konnte nicht gelesen werden.');
    }
    e.target.value = '';
  };

  const handleAuth = async (isRegister: boolean) => {
    if (!authEmail.trim() || !authPass.trim()) {
      setAuthMsg('Bitte E-Mail und Passwort eingeben.');
      return;
    }
    setBusy(true);
    setAuthMsg(null);
    try {
      await onSignInEmail(authEmail.trim(), authPass, isRegister);
      setAuthPass('');
      setAuthMsg(isRegister ? 'Konto erstellt und synchronisiert.' : 'Angemeldet.');
    } catch (err) {
      setAuthMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog open={open} onClose={onClose} title="Einstellungen">
      <div>
        <div className="setting-row">
          <div>
            <strong>Romaji → Hiragana</strong>
            <div className="muted" style={{ fontSize: '0.8rem' }}>Bei Lesungs-Abfragen</div>
          </div>
          <button
            type="button"
            className="pill-toggle"
            aria-pressed={settings.romajiConverterEnabled}
            onClick={() => onUpdateSettings({ romajiConverterEnabled: !settings.romajiConverterEnabled })}
          >
            {settings.romajiConverterEnabled ? 'An' : 'Aus'}
          </button>
        </div>

        <div className="setting-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <strong>Erscheinungsbild</strong>
          <div className="segmented" style={{ width: '100%' }}>
            {(
              [
                { id: 'system', label: `System (${systemDark ? 'Dunkel' : 'Hell'})` },
                { id: 'light', label: 'Hell' },
                { id: 'dark', label: 'Dunkel' },
              ] as { id: ColorSchemePreference; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                style={{ flex: 1 }}
                className={settings.colorScheme === opt.id ? 'active' : ''}
                onClick={() => onUpdateSettings({ colorScheme: opt.id })}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <strong>Tagesziel</strong>
            <div className="muted" style={{ fontSize: '0.8rem' }}>Aufgaben pro Tag</div>
          </div>
          <div className="segmented">
            {[6, 10, 15, 20].map((goal) => (
              <button key={goal} type="button" className={settings.dailyGoal === goal ? 'active' : ''} onClick={() => onUpdateSettings({ dailyGoal: goal })}>
                {goal}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <strong>Neue Kanji pro Tag</strong>
            <div className="muted" style={{ fontSize: '0.8rem' }}>Höchstens so viele in Tages-Session und Sprint</div>
          </div>
          <div className="segmented">
            {[5, 10, 20, 0].map((limit) => (
              <button key={limit} type="button" className={settings.newPerDay === limit ? 'active' : ''} onClick={() => onUpdateSettings({ newPerDay: limit })}>
                {limit || 'Alle'}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <strong>Sprachtempo (ja-JP)</strong>
            <div className="muted" style={{ fontSize: '0.8rem' }}>Standard für Sprachausgabe</div>
          </div>
          <div className="segmented">
            <button
              type="button"
              className={settings.ttsSpeed === 'slow' ? 'active' : ''}
              onClick={() => onUpdateSettings({ ttsSpeed: 'slow' })}
            >
              Langsam
            </button>
            <button
              type="button"
              className={settings.ttsSpeed === 'normal' ? 'active' : ''}
              onClick={() => onUpdateSettings({ ttsSpeed: 'normal' })}
            >
              Normal
            </button>
          </div>
        </div>

        <div className="setting-row">
          <div>
            <strong>Automatisch vorlesen</strong>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              Neue Kanji, Wörter &amp; richtige Antworten vorlesen
            </div>
          </div>
          <button
            type="button"
            className="pill-toggle"
            aria-pressed={settings.autoSpeak}
            onClick={() => onUpdateSettings({ autoSpeak: !settings.autoSpeak })}
          >
            {settings.autoSpeak ? 'An' : 'Aus'}
          </button>
        </div>

        <div className="setting-row" style={{ marginTop: 8 }}>
          <div>
            <strong>Vibration bei Antwort</strong>
            <div className="muted" style={{ fontSize: '0.82rem' }}>
              Kurzes Feedback am Handy bei richtig oder falsch.
            </div>
          </div>
          <button
            type="button"
            className="pill-toggle"
            aria-pressed={settings.hapticsEnabled}
            onClick={() => onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
          >
            {settings.hapticsEnabled ? 'An' : 'Aus'}
          </button>
        </div>

        <div className="stack" style={{ gap: 6, marginTop: 8 }}>
          <button
            type="button"
            className="btn-secondary"
            disabled={ttsTesting}
            onClick={async () => {
              setTtsTesting(true);
              setTtsTestMsg(null);
              const res = await testJapaneseTts(settings.ttsSpeed);
              setTtsTestMsg(res.message);
              setTtsTesting(false);
            }}
          >
            {ttsTesting ? 'Teste Sprachausgabe…' : 'Sprachausgabe testen (ja-JP)'}
          </button>
          {ttsTestMsg && (
            <div className="muted" style={{ fontSize: '0.8rem', lineHeight: 1.4 }}>
              {ttsTestMsg}
            </div>
          )}
        </div>

        <div className="setting-row">
          <div>
            <strong>Tageswechsel (Reset)</strong>
            <div className="muted" style={{ fontSize: '0.78rem' }}>
              Synchronisiert sich automatisch mit Aufgabenliste &amp; allen Trainern.
            </div>
          </div>
          <select
            aria-label="Tageswechsel-Uhrzeit"
            value={resetHour}
            onChange={(e) => onChangeResetHour(Number(e.target.value))}
            style={{
              minHeight: 36,
              padding: '0 10px',
              borderRadius: 10,
              border: '1px solid var(--border, rgba(128,128,128,0.3))',
              background: 'var(--surface, transparent)',
              color: 'inherit',
              fontSize: '0.88rem',
            }}
          >
            {Array.from({ length: 24 }, (_, i) => (
              <option key={i} value={i}>
                {String(i).padStart(2, '0')}:00 Uhr
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <div className="eyebrow">Kanji-Sync (Bunpou-Trainer)</div>
        <div className="auth-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <span className="sync-pill">{learnedCount} gelernte Kanji</span>
            {lastSyncedAt && (
              <span className="muted" style={{ fontSize: '0.75rem' }}>
                Sync: {new Date(lastSyncedAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>

          {user ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="muted" style={{ fontSize: '0.84rem' }}>{user.email}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ minHeight: 36, fontSize: '0.8rem', padding: '0 12px' }}
                  onClick={() => {
                    setAuthMsg('Synchronisiere …');
                    void onSyncNow()
                      .then(() => setAuthMsg('Mit Bunpou-Trainer synchronisiert!'))
                      .catch((e) => setAuthMsg(e instanceof Error ? e.message : 'Sync fehlgeschlagen.'));
                  }}
                >
                  Jetzt syncen
                </button>
                <button type="button" className="btn-secondary" style={{ minHeight: 36, fontSize: '0.8rem' }} onClick={() => void onSignOut()}>
                  Abmelden
                </button>
              </div>
            </div>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              <input type="email" className="auth-input" placeholder="E-Mail" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} />
              <input type="password" className="auth-input" placeholder="Passwort" value={authPass} onChange={(e) => setAuthPass(e.target.value)} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn-primary" style={{ minHeight: 38, flex: 1 }} disabled={busy} onClick={() => void handleAuth(false)}>Anmelden</button>
                <button type="button" className="btn-secondary" style={{ minHeight: 38, flex: 1 }} disabled={busy} onClick={() => void handleAuth(true)}>Registrieren</button>
              </div>
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 38 }}
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  onSignInGoogle()
                    .then(() => setAuthMsg('Mit Google verbunden.'))
                    .catch((e) => setAuthMsg(formatAuthError(e)))
                    .finally(() => setBusy(false));
                }}
              >
                Mit Google anmelden
              </button>
              {Capacitor.isNativePlatform() && (
                <div className="muted" style={{ fontSize: '0.75rem' }}>
                  In der Android-App blockiert Google manchmal WebView-Popups – dort funktioniert E-Mail &amp; Passwort am zuverlässigsten (1:1 Sync mit dem Web).
                </div>
              )}
            </div>
          )}
          {authMsg && <div className="muted" style={{ fontSize: '0.8rem' }}>{authMsg}</div>}
          {user && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.82rem' }}>Aufgabenliste-Sync-Code</strong>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 30, padding: '0 10px', fontSize: '0.76rem' }}
                    disabled={!dailySyncCode}
                    onClick={() => {
                      if (!dailySyncCode) return;
                      void navigator.clipboard?.writeText(dailySyncCode).then(() => {
                        setCopiedSync(true);
                        setTimeout(() => setCopiedSync(false), 2000);
                      });
                    }}
                  >
                    {copiedSync ? 'Kopiert ✓' : 'Kopieren'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 30, padding: '0 8px', fontSize: '0.76rem' }}
                    onClick={() => {
                      if (window.confirm('Neuen Sync-Code erzeugen? Der alte Code in der Aufgabenliste muss dann aktualisiert werden.')) {
                        void onRotateDailySyncCode();
                      }
                    }}
                  >
                    Neu
                  </button>
                </div>
              </div>
              <code style={{ fontSize: '0.76rem', wordBreak: 'break-all', opacity: 0.9 }}>
                {dailySyncCode || 'Wird erstellt…'}
              </code>
              <span className="muted" style={{ fontSize: '0.74rem' }}>
                Einmalig in Aufgabenliste → Einstellungen einfügen (gilt automatisch für Kanji- &amp; Bunpou-Trainer gemeinsam).
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <div className="eyebrow">App &amp; Updates</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="muted">Version {APP_VERSION}</span>
          <button
            type="button"
            className="btn-secondary"
            style={{ minHeight: 36, fontSize: '0.82rem' }}
            onClick={async () => {
              setUpdateMsg('Prüfe …');
              setUpdateMsg(await onCheckUpdates());
            }}
          >
            Auf Updates prüfen
          </button>
        </div>
        {updateMsg && <div className="muted" style={{ fontSize: '0.82rem' }}>{updateMsg}</div>}
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <div className="eyebrow">Backup</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary" onClick={onExportBackup}>Exportieren</button>
          <label className="btn-secondary" style={{ cursor: 'pointer' }}>
            Importieren
            <input type="file" accept="application/json" className="visually-hidden" onChange={handleImport} />
          </label>
        </div>
      </div>

      {open && (
        <ResetProgressSection signedIn={!!user} onExportBackup={onExportBackup} onReset={onResetProgress} />
      )}
    </ModalDialog>
  );
}
