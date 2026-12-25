import { Download, RefreshCw } from 'lucide-react';
import { ApkUpdateInfo } from '../utils/apkUpdateCheck';
import { OtaCheckResult } from '../utils/nativeUpdater';

export function UpdateBanner({
  otaUpdate,
  apkUpdate,
  onDismissApk,
}: {
  otaUpdate: OtaCheckResult | null;
  apkUpdate: ApkUpdateInfo | null;
  onDismissApk: () => void;
}) {
  if (apkUpdate) {
    return (
      <div className="update-banner" role="status">
        <div><strong>Neue APK verfügbar</strong> ({apkUpdate.latestVersion || 'Update'})</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn-ghost" onClick={onDismissApk}>Später</button>
          <a href={apkUpdate.updateUrl} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{ minHeight: 36, padding: '0 12px', fontSize: '0.82rem', textDecoration: 'none' }}>
            <Download size={14} /> Update
          </a>
        </div>
      </div>
    );
  }
  if (otaUpdate?.status === 'ready' && otaUpdate.applyNow) {
    return (
      <div className="update-banner" role="status">
        <div><strong>Web-Update bereit</strong></div>
        <button type="button" className="btn-primary" style={{ minHeight: 36, padding: '0 12px', fontSize: '0.82rem' }} onClick={() => void otaUpdate.applyNow?.()}>
          <RefreshCw size={14} /> Jetzt laden
        </button>
      </div>
    );
  }
  return null;
}
