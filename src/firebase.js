import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, initializeFirestore } from 'firebase/firestore';

function createDb(firebaseApp) {
  try {
    return initializeFirestore(firebaseApp, {
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    // Fallback if Firestore was already initialized (e.g., Vite HMR)
    return getFirestore(firebaseApp);
  }
}

// ---------------------------------------------------------------------------
// 1. Primary Sport Project (wbb-records: XML games, rosters, live check)
// ---------------------------------------------------------------------------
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
    const existingDefault = getApps().find((a) => a.name === '[DEFAULT]');
    app = existingDefault || initializeApp(firebaseConfig);
    db = createDb(app);
  } catch (err) {
    initError = err?.message || String(err);
    console.warn('Firebase initialization failed; falling back to localStorage.', err);
  }
}

// ---------------------------------------------------------------------------
// 2. Shared Cross-Sport Results Project (alltime_results, coaches, opponents)
// ---------------------------------------------------------------------------
const resultsFirebaseConfig = {
  apiKey: import.meta.env.VITE_RESULTS_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_RESULTS_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_RESULTS_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_RESULTS_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_RESULTS_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_RESULTS_FIREBASE_APP_ID,
};

export const resultsFirebaseDiagnostics = {
  hasApiKey: Boolean(resultsFirebaseConfig.apiKey),
  hasAuthDomain: Boolean(resultsFirebaseConfig.authDomain),
  hasProjectId: Boolean(resultsFirebaseConfig.projectId),
  hasStorageBucket: Boolean(resultsFirebaseConfig.storageBucket),
  hasMessagingSenderId: Boolean(resultsFirebaseConfig.messagingSenderId),
  hasAppId: Boolean(resultsFirebaseConfig.appId),
  projectId: resultsFirebaseConfig.projectId || null,
  missingKeys: [
    !resultsFirebaseConfig.apiKey && 'VITE_RESULTS_FIREBASE_API_KEY',
    !resultsFirebaseConfig.authDomain && 'VITE_RESULTS_FIREBASE_AUTH_DOMAIN',
    !resultsFirebaseConfig.projectId && 'VITE_RESULTS_FIREBASE_PROJECT_ID',
    !resultsFirebaseConfig.storageBucket && 'VITE_RESULTS_FIREBASE_STORAGE_BUCKET',
    !resultsFirebaseConfig.messagingSenderId && 'VITE_RESULTS_FIREBASE_MESSAGING_SENDER_ID',
    !resultsFirebaseConfig.appId && 'VITE_RESULTS_FIREBASE_APP_ID',
  ].filter(Boolean),
};

export const isResultsFirebaseConfigured = Boolean(
  resultsFirebaseConfig.apiKey &&
    resultsFirebaseConfig.projectId &&
    resultsFirebaseConfig.appId
);

let resultsApp = null;
let resultsDb = null;
let resultsInitError = null;

if (isResultsFirebaseConfigured) {
  try {
    const existingResults = getApps().find((a) => a.name === 'results');
    resultsApp = existingResults || initializeApp(resultsFirebaseConfig, 'results');
    resultsDb = createDb(resultsApp);
  } catch (err) {
    resultsInitError = err?.message || String(err);
    console.warn('Shared Results Firebase initialization failed.', err);
  }
}

export {
  app,
  db,
  initError,
  resultsApp,
  resultsDb,
  resultsInitError,
};
