import { Capacitor } from '@capacitor/core';
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

function isNativeAuthCancelError(msg: string): boolean {
  return /cancel|dismiss|abort|closed|NoCredentialException|12501/i.test(msg);
}

function isNativeAuthConfigError(msg: string): boolean {
  return /WILL_BE_OVERRIDDEN|default_web_client_id|Default FirebaseApp|google-services|DEVELOPER_ERROR|ApiException:\s*10\b/i.test(
    msg,
  );
}

export async function signInWithGoogleUnified(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    await signInWithPopup(auth, googleProvider);
    return;
  }

  if (!Capacitor.isPluginAvailable('FirebaseAuthentication')) {
    throw new Error(
      'Für den Google-Login in der Android-App bitte zuerst das neue APK-Update über App-Hub installieren (oder per E-Mail & Passwort anmelden).',
    );
  }

  const { FirebaseAuthentication } = await import(
    '@capacitor-firebase/authentication'
  );

  try {
    let result;
    try {
      result = await FirebaseAuthentication.signInWithGoogle({
        skipNativeAuth: true,
        useCredentialManager: true,
      });
    } catch (firstErr) {
      const firstMsg =
        firstErr instanceof Error ? firstErr.message : String(firstErr ?? '');
      if (isNativeAuthCancelError(firstMsg) || isNativeAuthConfigError(firstMsg)) {
        throw firstErr;
      }
      result = await FirebaseAuthentication.signInWithGoogle({
        skipNativeAuth: true,
        useCredentialManager: false,
      });
    }

    const idToken = result?.credential?.idToken;
    if (!idToken) {
      throw new Error('Google Login hat kein gültiges ID-Token geliefert.');
    }

    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err ?? '');
    if (isNativeAuthCancelError(msg)) {
      throw new Error('Anmeldung wurde abgebrochen.');
    }
    if (/WILL_BE_OVERRIDDEN|default_web_client_id|Default FirebaseApp|google-services/i.test(msg)) {
      throw new Error(
        'Google Login ist in dieser APK noch nicht fertig eingerichtet (google-services.json fehlt).',
      );
    }
    if (/DEVELOPER_ERROR|ApiException:\s*10\b|status(?:Code)?[=:\s]+10\b/i.test(msg)) {
      throw new Error(
        'Google Login abgelehnt — bitte SHA-1/SHA-256 in Firebase prüfen.',
      );
    }
    if (/network|timeout|offline/i.test(msg)) {
      throw new Error('Keine Netzwerkverbindung. Bitte prüfe dein Internet.');
    }
    throw new Error(
      msg ? `Google Login fehlgeschlagen (${msg}).` : 'Google Login fehlgeschlagen.',
    );
  }
}

export async function signOutUnified(): Promise<void> {
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('FirebaseAuthentication')) {
    try {
      const { FirebaseAuthentication } = await import(
        '@capacitor-firebase/authentication'
      );
      await FirebaseAuthentication.signOut();
    } catch {
      // ignore native credential cleanup errors
    }
  }
  await signOut(auth);
}
