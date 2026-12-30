import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseDiagnostics = {
  hasApiKey: Boolean(firebaseConfig.apiKey),
  hasAuthDomain: Boolean(firebaseConfig.authDomain),
  hasProjectId: Boolean(firebaseConfig.projectId),
  hasStorageBucket: Boolean(firebaseConfig.storageBucket),
  hasMessagingSenderId: Boolean(firebaseConfig.messagingSenderId),
  hasAppId: Boolean(firebaseConfig.appId),
  projectId: firebaseConfig.projectId || null,
  missingKeys: [
    !firebaseConfig.apiKey && 'VITE_FIREBASE_API_KEY',
    !firebaseConfig.authDomain && 'VITE_FIREBASE_AUTH_DOMAIN',
    !firebaseConfig.projectId && 'VITE_FIREBASE_PROJECT_ID',
    !firebaseConfig.storageBucket && 'VITE_FIREBASE_STORAGE_BUCKET',
    !firebaseConfig.messagingSenderId && 'VITE_FIREBASE_MESSAGING_SENDER_ID',
    !firebaseConfig.appId && 'VITE_FIREBASE_APP_ID',
  ].filter(Boolean),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let app = null;
let db = null;
let initError = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    db = getFirestore(app);
  } catch (err) {
    initError = err?.message || String(err);
    console.warn('Firebase initialization failed; falling back to localStorage.', err);
  }
}

export { app, db, initError };
