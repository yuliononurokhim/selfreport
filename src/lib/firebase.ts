// Firebase initialization for the SLC report app.
// Config values are read from Vite env vars when present, with the project's
// default web config as a fallback. Firebase web config is not a secret.
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { getDatabase, type Database } from 'firebase/database';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'AIzaSyA8iSgTYmyWQ-wypV9j9w7uDX3m2UiYUTg',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? 'jurnalkelasterbaruyuli.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ??
    'https://jurnalkelasterbaruyuli-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'jurnalkelasterbaruyuli',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? 'jurnalkelasterbaruyuli.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '458532251895',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ?? '1:458532251895:web:28f4c37e25f9a88a7b0bf2',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ?? 'G-SP590SYT28',
} as const;

// Reuse an existing app during Vite HMR to avoid "duplicate app" errors.
export const firebaseApp: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const firebaseDatabase: Database = getDatabase(firebaseApp);

// Analytics is only available in browser environments that support it.
let analyticsInstance: Analytics | null = null;

export async function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (analyticsInstance) return analyticsInstance;
  if (typeof window === 'undefined') return null;
  try {
    if (!(await isSupported())) return null;
    analyticsInstance = getAnalytics(firebaseApp);
    return analyticsInstance;
  } catch (error) {
    console.warn('[firebase] Analytics is not available:', error);
    return null;
  }
}
