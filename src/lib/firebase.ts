import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyD8F0HpxO3vYimIjA0ghzgRTmYY_TMAZAE',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'timeful-34174.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'timeful-34174',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'timeful-34174.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '696625510611',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:696625510611:web:7f1927020393d86e2b7c26',
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
