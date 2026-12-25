import { useEffect, useId, useRef, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { APP_VERSION } from '../data/appMeta';
import { ApkUpdateInfo } from '../utils/apkUpdateCheck';
import { OtaCheckResult } from '../utils/nativeUpdater';

interface UpdateBannerProps {
  otaUpdate: OtaCheckResult | null;
  apkUpdate: ApkUpdateInfo | null;
  onDismissApk: () => void;
  onDismissOta: () => void;
}

function openExternalUrl(url: string): void {
  if (typeof window === 'undefined' || !url) return;
  try {
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.href = url;
    }
  } catch {
    window.location.href = url;
  }
}

function formatVersion(version: string): string {
  const trimmed = version.trim();
  if (!trimmed) return '';
  return /^v/i.test(trimmed) ? trimmed : `v${trimmed}`;
}

function formatSizeMb(bytes?: number | null): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function UpdateBanner({
  otaUpdate,
  apkUpdate,
  onDismissApk,
  onDismissOta,
}: UpdateBannerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  const [applying, setApplying] = useState(false);

  const activeType = apkUpdate
    ? 'apk'
    : otaUpdate?.status === 'ready' && otaUpdate.applyNow
      ? 'ota'
      : null;

  useEffect(() => {
    setApplying(false);
  }, [otaUpdate]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeType !== null && !dialog.open) {
      dialog.showModal();
    } else if (activeType === null && dialog.open) {
      dialog.close();
    }
  }, [activeType]);

  const otaSizeLabel = formatSizeMb(otaUpdate?.size);
  const otaVersionLabel = otaUpdate?.appVersion
    ? otaUpdate.appVersion !== APP_VERSION
      ? `v${APP_VERSION} → v${otaUpdate.appVersion}`
      : `v${otaUpdate.appVersion} · Direktes Update`
    : 'Direktes Update · ohne neue APK';

  const handleApplyOta = async () => {
    if (!otaUpdate?.applyNow || applying) return;
    setApplying(true);
    try {
      await otaUpdate.applyNow();
    } catch (err) {
      console.warn('Applying OTA update failed:', err);
      setApplying(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog update-dialog"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(event) => event.preventDefault()}
      {...({ closedby: 'none' } as Record<string, string>)}
    >
      {activeType === 'apk' && apkUpdate && (
        <div className="update-dialog-body">
          <div className="update-dialog-icon" aria-hidden="true">
            <Download size={28} />
          </div>

          <h2 id={titleId} className="update-dialog-title">
            Neues APK-Update verfügbar
          </h2>

          <span className="update-dialog-pill">
            {formatVersion(apkUpdate.currentVersion)} →{' '}
            {apkUpdate.latestVersion ? formatVersion(apkUpdate.latestVersion) : 'Neu'}
            {apkUpdate.sizeLabel ? ` · ${apkUpdate.sizeLabel}` : ''}
          </span>

          <p id={descId} className="update-dialog-desc">
            Die neue APK-Version ist nötig, um einen reibungslosen Ablauf zu
            gewährleisten. Beim Drüberinstallieren bleiben deine Daten und dein
            Login vollständig erhalten.
          </p>

          <div className="update-dialog-actions">
            <button
              type="button"
              className="btn-primary update-dialog-btn"
              onClick={() => openExternalUrl(apkUpdate.updateUrl)}
            >
              <Download size={16} aria-hidden="true" />
              <span>Update im Browser laden</span>
            </button>
            <button
              type="button"
              className="btn-ghost update-dialog-btn-ghost"
              onClick={onDismissApk}
            >
              Später erinnern
            </button>
          </div>
        </div>
      )}

      {activeType === 'ota' && otaUpdate && (
        <div className="update-dialog-body">
          <div className="update-dialog-icon" aria-hidden="true">
            <RefreshCw size={28} />
          </div>

          <h2 id={titleId} className="update-dialog-title">
            Neues App-Update bereit
          </h2>

          <span className="update-dialog-pill">
            {otaVersionLabel}
            {otaSizeLabel ? ` · ${otaSizeLabel}` : ''}
          </span>

          <p id={descId} className="update-dialog-desc">
            Das Update wurde bereits im Hintergrund geladen und ist startklar.
            Lade die App kurz neu, um alle Neuerungen direkt zu nutzen — eine
            neue APK ist nicht nötig.
          </p>

          <div className="update-dialog-actions">
            <button
              type="button"
              className="btn-primary update-dialog-btn"
              disabled={applying}
              onClick={() => void handleApplyOta()}
            >
              <RefreshCw
                size={16}
                className={applying ? 'spin' : undefined}
                aria-hidden="true"
              />
              <span>{applying ? 'Wird geladen…' : 'Jetzt neu laden'}</span>
            </button>
            <button
              type="button"
              className="btn-ghost update-dialog-btn-ghost"
              disabled={applying}
              onClick={onDismissOta}
            >
              Beim nächsten Start
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
