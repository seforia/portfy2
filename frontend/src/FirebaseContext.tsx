import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { 
  initializeApp, 
  FirebaseApp,
  getApp,
  getApps
} from 'firebase/app';
import { 
  getAuth, 
  Auth, 
  User,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signOut
} from 'firebase/auth';
import { 
  getFirestore, 
  Firestore, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc 
} from 'firebase/firestore';

interface FirebaseContextType {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  user: User | null;
  loading: boolean;
  logout: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [app, setApp] = useState<FirebaseApp | null>(null);
  const [auth, setAuth] = useState<Auth | null>(null);
  const [db, setDb] = useState<Firestore | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const firebaseConfig = {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };

    const firebaseExplicitlyDisabled = import.meta.env.VITE_ENABLE_FIREBASE === 'false';
    const firebaseConfigured = Object.values(firebaseConfig).every(val => val);

    if (firebaseExplicitlyDisabled || !firebaseConfigured) {
      setLoading(false);
      return;
    }

    const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
    const firebaseAuth = getAuth(firebaseApp);
    const firebaseDb = getFirestore(firebaseApp);

    setPersistence(firebaseAuth, browserLocalPersistence);

    setApp(firebaseApp);
    setAuth(firebaseAuth);
    setDb(firebaseDb);

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const logout = async () => {
    if (auth) {
      await signOut(auth);
      setUser(null);
    }
  };

  return (
    <FirebaseContext.Provider value={{ app, auth, db, user, loading, logout }}>
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase must be used within FirebaseProvider');
  }
  return context;
}

export async function createUserProfile(
  db: Firestore,
  uid: string,
  email: string,
  displayName?: string
) {
  const userDocRef = doc(db, 'users', uid);
  await setDoc(userDocRef, {
    email,
    displayName: displayName || email.split('@')[0],
    createdAt: new Date(),
    tutorialCompleted: false,
    language: localStorage.getItem('language') || 'tr',
    profile: {}
  });
}

export async function getUserProfile(db: Firestore, uid: string) {
  const userDocRef = doc(db, 'users', uid);
  const userDoc = await getDoc(userDocRef);
  return userDoc.exists() ? userDoc.data() : null;
}

export async function updateUserProfile(
  db: Firestore,
  uid: string,
  data: Record<string, any>
) {
  const userDocRef = doc(db, 'users', uid);
  await updateDoc(userDocRef, data);
}

export async function markTutorialCompleted(db: Firestore, uid: string) {
  await updateUserProfile(db, uid, { tutorialCompleted: true });
}

export async function updateUserLanguage(db: Firestore, uid: string, language: string) {
  await updateUserProfile(db, uid, { language });
}
