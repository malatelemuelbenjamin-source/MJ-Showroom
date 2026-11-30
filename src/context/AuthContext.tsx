import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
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
  const syncInFlightRef = useRef<Map<string, Promise<UserRecord | null>>>(new Map());

  const performSyncUserProfile = async (
    firebaseUser: User,
    overrides?: { displayName?: string; phone?: string }
  ): Promise<UserRecord | null> => {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const isBootstrappedOwner =
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase();

    try {
      await firebaseUser.getIdToken();
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as Omit<UserRecord, 'id'>;
        const effectiveRole: UserRole = isBootstrappedOwner ? 'OWNER' : data.role;
        const record: UserRecord = { id: snap.id, ...data, role: effectiveRole };
        setProfile(record);
        return record;
      }

      const initialRole: UserRole = isBootstrappedOwner ? 'OWNER' : 'CUSTOMER';
      const displayName = (
        overrides?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Customer'
      )
        .trim()
        .slice(0, 120) || 'Customer';
      const phone = (overrides?.phone || '').trim().slice(0, 40);
      const email = (firebaseUser.email || 'user@example.com').trim().slice(0, 254);

      const newDoc = {
        uid: firebaseUser.uid,
        email,
        displayName,
        role: initialRole,
        phone,
        address: '',
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(userRef, newDoc);
      } catch (writeErr) {
        // If another tab or concurrent listener created the user document first, read it instead of failing
        const retrySnap = await getDoc(userRef);
        if (retrySnap.exists()) {
          const data = retrySnap.data() as Omit<UserRecord, 'id'>;
          const effectiveRole: UserRole = isBootstrappedOwner ? 'OWNER' : data.role;
          const record: UserRecord = { id: retrySnap.id, ...data, role: effectiveRole };
          setProfile(record);
          return record;
        }
        throw writeErr;
      }

      const created: UserRecord = {
        id: firebaseUser.uid,
        uid: newDoc.uid,
        email: newDoc.email,
        displayName: newDoc.displayName,
        role: initialRole,
        phone,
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

  const syncUserProfile = (
    firebaseUser: User,
    overrides?: { displayName?: string; phone?: string }
  ): Promise<UserRecord | null> => {
    const existingPromise = syncInFlightRef.current.get(firebaseUser.uid);
    if (existingPromise) {
      return existingPromise;
    }
    const promise = performSyncUserProfile(firebaseUser, overrides).finally(() => {
      syncInFlightRef.current.delete(firebaseUser.uid);
    });
    syncInFlightRef.current.set(firebaseUser.uid, promise);
    return promise;
  };

  useEffect(() => {
    void getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          void syncUserProfile(res.user);
        }
      })
      .catch(() => {
        // Ignore stale redirect errors on initial load
      });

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
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await syncUserProfile(result.user);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

      if (code === 'auth/unauthorized-domain') {
        throw new Error(
          `Google Sign-In is blocked on "${currentHost}" because this domain is not yet listed in Firebase Auth Authorized Domains. Add "${currentHost}" in Firebase Console → Authentication → Settings → Authorized domains, or sign in with Email & Password.`
        );
      }

      if (
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') &&
        typeof window !== 'undefined' &&
        window.self === window.top
      ) {
        // Top-level mobile/desktop browser with blocked popups: fall back seamlessly to redirect sign-in
        await signInWithRedirect(auth, googleProvider);
        return;
      }

      if (code === 'auth/popup-blocked') {
        throw new Error(
          'Your browser blocked the Google Sign-In popup. Please allow popups for this site or open the app in a standalone browser tab.'
        );
      }

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error('Google sign-in popup was closed before completing.');
      }

      throw err;
    }
  };

  const formatAuthError = (err: unknown): Error => {
    const code = (err as { code?: string })?.code;
    switch (code) {
      case 'auth/operation-not-allowed':
        return new Error(
          'Email/Password sign-in is not enabled in Firebase Console. Use "Continue with Google" or enable Email/Password under Authentication → Sign-in method.'
        );
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return new Error('Invalid email address or password. Please check your credentials and try again.');
      case 'auth/email-already-in-use':
        return new Error('An account with this email already exists. Please sign in instead or reset your password.');
      case 'auth/weak-password':
        return new Error('Password is too weak. Please use at least 6 characters.');
      case 'auth/invalid-email':
        return new Error('Please enter a valid email address.');
      case 'auth/too-many-requests':
        return new Error('Too many failed sign-in attempts. Please wait a few minutes or reset your password.');
      default:
        return err instanceof Error ? err : new Error('Authentication failed. Please try again.');
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (result.user) {
        await syncUserProfile(result.user);
      }
    } catch (err: unknown) {
      throw formatAuthError(err);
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
      const synced = await syncUserProfile(cred.user, {
        displayName: params.name.trim(),
        phone: params.phone || '',
      });
      if (synced && (synced.displayName !== params.name.trim() || (params.phone && synced.phone !== params.phone.trim()))) {
        await updateDoc(doc(db, 'users', cred.user.uid), {
          displayName: params.name.trim().slice(0, 120),
          phone: (params.phone || '').trim().slice(0, 40),
          updatedAt: serverTimestamp(),
        });
        await syncUserProfile(cred.user);
      }
    } catch (err: unknown) {
      throw formatAuthError(err);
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
