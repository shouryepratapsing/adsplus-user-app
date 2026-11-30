import { initializeApp, getApp, getApps } from 'firebase/app';
import { Capacitor } from '@capacitor/core';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  GoogleAuthProvider
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyBF64dO3FmiJEp7wO4vUQmHVBNUNcOULGc",
  authDomain: "adsplus-user-app.firebaseapp.com",
  projectId: "adsplus-user-app",
  storageBucket: "adsplus-user-app.firebasestorage.app",
  messagingSenderId: "918151839730",
  appId: "1:918151839730:web:2e808bfa5457155067f56b",
  measurementId: "G-BD32ZX2368"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Native WebViews need explicit persistent Firebase JS auth storage so the
// native Google credential can also establish the app/API-facing JS session.
function createFirebaseAuth() {
  if (!Capacitor.isNativePlatform()) return getAuth(app);

  try {
    return initializeAuth(app, {
      persistence: indexedDBLocalPersistence
    });
  } catch (error) {
    if (error?.code === 'auth/already-initialized') return getAuth(app);
    throw error;
  }
}

export const auth = createFirebaseAuth();
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
