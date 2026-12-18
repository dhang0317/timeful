import React, { createContext, useContext, useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

export interface CustomUser {
  uid: string;
  username: string;
  displayName: string;
}

interface StoredUserDoc {
  uid: string;
  username: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

interface AuthContextValue {
  user: CustomUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, displayName?: string) => Promise<void>;
  signOut: () => void;
}

const SESSION_KEY = 'timeful_custom_auth_session_v1';
const LOCAL_USERS_KEY = 'timeful_local_users_v1';

const BUILTIN_USERS: Record<string, StoredUserDoc> = {
  jeffery: {
    uid: 'u_jeffery',
    username: 'jeffery',
    displayName: 'Jeffery',
    salt: '7f3a9c1e5b2d8046a1f0e9c2b3d4a5e6',
    passwordHash: 'ed4bacf097984179cb35d9500d7951a065208e949520536a6df25ee8747c1294',
    createdAt: 1734480000000,
  },
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  login: async () => {},
  register: async () => {},
  signOut: () => {},
});

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readLocalUsers(): Record<string, StoredUserDoc> {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalUser(usernameKey: string, userDoc: StoredUserDoc) {
  try {
    const all = readLocalUsers();
    all[usernameKey] = userDoc;
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CustomUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      if (saved) {
        setUser(JSON.parse(saved));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  const persistSession = (u: CustomUser) => {
    setUser(u);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(u));
    } catch {
      // ignore
    }
  };

  const register = async (rawUsername: string, password: string, rawDisplayName?: string) => {
    const usernameKey = normalizeUsername(rawUsername);
    if (!/^[a-z0-9_.-]{3,24}$/.test(usernameKey)) {
      throw new Error('帳號需為 3~24 碼英數字或 _ . -');
    }
    if (password.length < 6) {
      throw new Error('密碼至少需要 6 個字元');
    }

    const displayName = rawDisplayName?.trim() || rawUsername.trim();
    const userRef = doc(db, 'users', usernameKey);

    // Check if username already exists in Firestore (fallback to local)
    let existing: StoredUserDoc | null = null;
    try {
      const snap = await Promise.race([
        getDoc(userRef),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4500)),
      ]);
      if (snap.exists()) {
        existing = snap.data() as StoredUserDoc;
      }
    } catch {
      existing = readLocalUsers()[usernameKey] || null;
    }

    if (existing) {
      throw new Error('此帳號已被註冊，請換一個帳號或直接登入');
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(password, salt);
    const newUserDoc: StoredUserDoc = {
      uid: `u_${usernameKey}`,
      username: usernameKey,
      displayName,
      salt,
      passwordHash,
      createdAt: Date.now(),
    };

    writeLocalUser(usernameKey, newUserDoc);
    try {
      await Promise.race([
        setDoc(userRef, newUserDoc),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4500)),
      ]);
    } catch (err) {
      console.warn('[Timeful] Firestore user write failed, saved locally:', err);
    }

    persistSession({
      uid: newUserDoc.uid,
      username: newUserDoc.username,
      displayName: newUserDoc.displayName,
    });
  };

  const login = async (rawUsername: string, password: string) => {
    const usernameKey = normalizeUsername(rawUsername);
    if (!usernameKey || !password) {
      throw new Error('請輸入帳號與密碼');
    }

    const userRef = doc(db, 'users', usernameKey);
    let stored: StoredUserDoc | null = null;

    try {
      const snap = await Promise.race([
        getDoc(userRef),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4500)),
      ]);
      if (snap.exists()) {
        stored = snap.data() as StoredUserDoc;
      }
    } catch {
      // fallback to local cache
    }

    if (!stored) {
      stored = readLocalUsers()[usernameKey] || BUILTIN_USERS[usernameKey] || null;
    }

    if (!stored) {
      throw new Error('帳號或密碼錯誤');
    }

    const computedHash = await hashPassword(password, stored.salt);
    if (computedHash !== stored.passwordHash) {
      throw new Error('帳號或密碼錯誤');
    }

    persistSession({
      uid: stored.uid,
      username: stored.username,
      displayName: stored.displayName,
    });
  };

  const signOut = () => {
    setUser(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
