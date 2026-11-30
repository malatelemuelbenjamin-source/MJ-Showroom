import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_OWNER_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase/config';
import type { UserRecord, UserRole } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserRecord | null;
  authReady: boolean;
  role: UserRole;
  isOwner: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  updateOwnProfile: (updates: { displayName: string; phone: string; address: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const syncUserProfile = async (firebaseUser: User): Promise<UserRecord | null> => {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const isBootstrappedOwner =
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase();

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as Omit<UserRecord, 'id'>;
        const effectiveRole: UserRole = isBootstrappedOwner ? 'OWNER' : data.role;
        const record: UserRecord = { id: snap.id, ...data, role: effectiveRole };
        setProfile(record);
        return record;
      }

      const initialRole: UserRole = isBootstrappedOwner ? 'OWNER' : 'CUSTOMER';
      const newDoc = {
        uid: firebaseUser.uid,
        email: (firebaseUser.email || 'user@example.com').slice(0, 254),
        displayName: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Customer').slice(0, 120),
        role: initialRole,
        phone: '',
        address: '',
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, newDoc);
      const created: UserRecord = {
        id: firebaseUser.uid,
        uid: newDoc.uid,
        email: newDoc.email,
        displayName: newDoc.displayName,
        role: initialRole,
        phone: '',
        address: '',
        isActive: true,
      };
      setProfile(created);
      return created;
    } catch (err) {
      console.error('Error syncing user profile:', err);
      const fallbackRole: UserRole = isBootstrappedOwner ? 'OWNER' : 'CUSTOMER';
      const fallback: UserRecord = {
        id: firebaseUser.uid,
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: firebaseUser.displayName || 'Customer',
        role: fallbackRole,
        isActive: true,
      };
      setProfile(fallback);
      return fallback;
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await syncUserProfile(firebaseUser);
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    if (result.user) {
      await syncUserProfile(result.user);
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (result.user) {
        await syncUserProfile(result.user);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password sign-in is not yet enabled in Firebase Console. Use "Continue with Google" right now, or enable Email/Password under Firebase Console → Authentication → Sign-in method.'
        );
      }
      throw err;
    }
  };

  const registerWithEmail = async (params: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
      await updateProfile(cred.user, { displayName: params.name.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-fatal
      }
      const userRef = doc(db, 'users', cred.user.uid);
      await setDoc(userRef, {
        uid: cred.user.uid,
        email: params.email.trim().slice(0, 254),
        displayName: params.name.trim().slice(0, 120),
        role: 'CUSTOMER',
        phone: (params.phone || '').trim().slice(0, 40),
        address: '',
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await syncUserProfile(cred.user);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password registration is not yet enabled in Firebase Console. Use "Continue with Google" for instant access, or enable Email/Password in Firebase Console → Authentication → Sign-in method.'
        );
      }
      throw err;
    }
  };

  const sendResetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) throw new Error('Please sign in first.');
    await sendEmailVerification(auth.currentUser);
  };

  const updateOwnProfile = async (updates: { displayName: string; phone: string; address: string }) => {
    if (!user) throw new Error('Not authenticated.');
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: updates.displayName.trim().slice(0, 120),
        phone: updates.phone.trim().slice(0, 40),
        address: updates.address.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      await updateProfile(user, { displayName: updates.displayName.trim() });
      await syncUserProfile(user);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (auth.currentUser) {
      await syncUserProfile(auth.currentUser);
    }
  };

  const isBootstrappedOwner = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase()
  );
  const role: UserRole = isBootstrappedOwner ? 'OWNER' : profile?.role || 'CUSTOMER';
  const isOwner = Boolean(user && (isBootstrappedOwner || (user.emailVerified && role === 'OWNER')));
  const isAdmin = Boolean(isOwner || (user?.emailVerified && role === 'ADMIN'));
  const isStaff = Boolean(isAdmin || (user?.emailVerified && role === 'STAFF'));

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        role,
        isOwner,
        isAdmin,
        isStaff,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendResetPassword,
        resendVerificationEmail,
        updateOwnProfile,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
