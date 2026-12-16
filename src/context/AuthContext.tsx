import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { ADMIN_EMAILS } from '../constants/defaults';
import { auth, db, handleFirestoreError } from '../lib/firebase';
import { OperationType, type UserProfile } from '../types/banking';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  profileLoading: boolean;
  logout: () => Promise<void>;
  refreshAdminStatus: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);

  const checkAdminFlag = async (firebaseUser: User): Promise<boolean> => {
    try {
      const adminDoc = await getDoc(doc(db, 'admins', firebaseUser.uid));
      if (adminDoc.exists()) {
        return true;
      }
    } catch {
      // ignore read failure for non-admin
    }
    try {
      const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (userDoc.exists() && (userDoc.data() as Partial<UserProfile>)?.role === 'admin') {
        return true;
      }
    } catch {
      // ignore if user profile doesn't exist yet
    }
    const normalizedEmail = firebaseUser.email?.toLowerCase() || '';
    if (
      Boolean(firebaseUser.emailVerified) &&
      ADMIN_EMAILS.some((e) => e.toLowerCase() === normalizedEmail)
    ) {
      return true;
    }
    return false;
  };

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setUser(firebaseUser);

      if (!firebaseUser) {
        setProfile(null);
        setIsAdmin(false);
        setProfileLoading(false);
        setAuthReady(true);
        return;
      }

      setProfileLoading(true);

      const adminFlag = await checkAdminFlag(firebaseUser);
      setIsAdmin(adminFlag);
      setAuthReady(true);

      const userPath = `users/${firebaseUser.uid}`;
      unsubProfile = onSnapshot(
        doc(db, 'users', firebaseUser.uid),
        (snapshot) => {
          if (snapshot.exists()) {
            const profileData = snapshot.data() as UserProfile;
            setProfile(profileData);
            if (profileData.role === 'admin') {
              setIsAdmin(true);
            }
          } else {
            setProfile(null);
          }
          setProfileLoading(false);
        },
        (error) => {
          setProfileLoading(false);
          handleFirestoreError(error, OperationType.GET, userPath);
        },
      );
    });

    return () => {
      if (unsubProfile) unsubProfile();
      unsubAuth();
    };
  }, []);

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdmin(false);
  };

  const refreshAdminStatus = async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    await current.getIdToken(true);
    const updated = auth.currentUser;
    if (!updated) return false;
    setUser(updated);
    const flag = await checkAdminFlag(updated);
    setIsAdmin(flag);
    return flag;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        authReady,
        profileLoading,
        logout,
        refreshAdminStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
