import React, { createContext, use, useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, signOut as fbSignOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, firestore } from '../config/firebaseConfig';
import { signOutGoogle } from '../services/googleSignin';
import { isUniversityEmail } from '../utils/authHelpers';
import { User as AppUser } from '../types/firebaseModels';

interface AuthContextUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
}

type AuthState = {
  user: AuthContextUser | null;
  userData: AppUser | null;
  loading: boolean;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  user: null,
  userData: null,
  loading: true,
  logout: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<AuthContextUser | null>(null);
  const [userData, setUserData] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const signedInUid = useRef<string | null>(null);

  // Safety timer so a slow network never leaves the splash screen hanging.
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(
      auth,
      (currentUser) => {
        // The server gives no data to other emails, so end that session. This runs again after sign-out.
        if (currentUser && !isUniversityEmail(currentUser.email)) {
          fbSignOut(auth).catch((err) => console.warn('[useAuth] sign-out failed:', err));
          return;
        }
        if (currentUser) {
          // A new account signed in: hold the splash until its profile loads.
          if (signedInUid.current !== currentUser.uid) {
            signedInUid.current = currentUser.uid;
            setLoading(true);
          }
          setUser({
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
          });
        } else {
          signedInUid.current = null;
          setUser(null);
          setUserData(null);
          setLoading(false);
        }
      },
      (error) => {
        console.warn('[useAuth] onAuthStateChanged error:', error);
        setLoading(false);
      },
    );
    return unsubscribeAuth;
  }, []);

  // Load the signed-in user's profile; hold the splash until it arrives
  // so onboarding never flashes for users who already completed it.
  useEffect(() => {
    if (!user?.uid) return;
    const unsubscribeDoc = onSnapshot(
      doc(firestore, 'users', user.uid),
      (docSnap) => {
        setUserData(docSnap.exists() ? (docSnap.data() as AppUser) : null);
        setLoading(false);
      },
      (error) => {
        console.warn('[useAuth] profile snapshot error:', error);
        setLoading(false);
      },
    );
    return unsubscribeDoc;
  }, [user?.uid]);

  const logout = useCallback(async () => {
    await signOutGoogle();
    await fbSignOut(auth);
  }, []);

  const value = useMemo(
    () => ({ user, userData, loading, logout }),
    [user, userData, loading, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => use(AuthContext);
