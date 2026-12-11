import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, OWNER_ADMIN_EMAIL } from '../firebase';
import { signInWithGoogleSheets, signOutGoogleSheets } from '../utils/googleSheetsSync';

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  isOwnerAdmin: boolean;
  signInWithGoogle: () => Promise<User>;
  signOutGoogle: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const isOwnerAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()
  );

  const signInWithGoogle = async (): Promise<User> => {
    const res = await signInWithGoogleSheets();
    setUser(res.user);
    return res.user;
  };

  const signOutGoogle = async (): Promise<void> => {
    await signOutGoogleSheets();
    setUser(null);
  };

  return (
    <FirebaseContext.Provider
      value={{
        authReady,
        user,
        isOwnerAdmin,
        signInWithGoogle,
        signOutGoogle,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
