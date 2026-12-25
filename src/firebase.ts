import { Capacitor } from '@capacitor/core';
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
} from 'firebase/firestore';

const isNativePlatform = (() => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
})();

const resolvedAuthDomain =
  import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
  (typeof window !== 'undefined' &&
  !isNativePlatform &&
  window.location.hostname.endsWith('.vercel.app')
    ? window.location.host
    : 'nihongo-trainer-lb80.firebaseapp.com');

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBR17coMzX62oXwQJqUQ7OKo6oenefLfCk',
  authDomain: resolvedAuthDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'nihongo-trainer-lb80',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'nihongo-trainer-lb80.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1053152483437',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1053152483437:web:e23c8fbf71439a5fcb8764',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: isNativePlatform
      ? persistentSingleTabManager({ forceOwnership: true })
      : persistentMultipleTabManager(),
  }),
  experimentalForceLongPolling: true,
});
