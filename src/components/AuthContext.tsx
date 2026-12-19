import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  getAuthErrorInfo,
  googleProvider,
  isValidUsernameFormat,
  usernameToInternalEmail,
} from '../lib/firebase';
import { resolveRegisteredUserProfile, updateUserShopName } from '../lib/firestoreService';
import {
  ROLE_PERMISSIONS,
  type RolePermissions,
  type UserProfile,
  type UserRole,
} from '../types/shopee';

export interface AuthErrorDisplay {
  title: string;
  message: string;
  linkUrl?: string;
  linkLabel?: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
  permissions: RolePermissions;
  authReady: boolean;
  signingIn: boolean;
  authError: AuthErrorDisplay | null;
  clearAuthError: () => void;
  signInWithUsername: (username: string, password: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  saveShopName: (shopName: string) => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const VIEWER_DEFAULT = ROLE_PERMISSIONS.viewer;
const AuthContext = createContext<AuthContextValue | null>(null);

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorDisplay | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!nextUser) {
        setUser(null);
        setProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const registered = await resolveRegisteredUserProfile(nextUser);
        if (!registered) {
          await signOut(auth);
          setUser(null);
          setProfile(null);
          setAuthError({
            title: 'Akun belum terdaftar',
            message:
              'Akses ditolak. Akun ini belum didaftarkan di database oleh Admin. Hubungi Admin untuk dibuatkan akses.',
          });
        } else if (!registered.isActive) {
          await signOut(auth);
          setUser(null);
          setProfile(null);
          setAuthError({
            title: 'Akun dinonaktifkan',
            message:
              'Akun Anda sedang dinonaktifkan oleh Admin. Silakan hubungi Admin untuk mengaktifkan kembali.',
          });
        } else {
          setUser(nextUser);
          setProfile(registered);
        }
      } catch (err) {
        console.error('Gagal memverifikasi registrasi pengguna:', err);
        await signOut(auth).catch(() => {});
        setUser(null);
        setProfile(null);
        setAuthError({
          title: 'Gagal memverifikasi akun',
          message: 'Tidak dapat memverifikasi status akun Anda di database Firestore.',
        });
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInWithUsername = useCallback(
    async (username: string, password: string): Promise<boolean> => {
      setAuthError(null);
      if (!isValidUsernameFormat(username)) {
        setAuthError({
          title: 'Format username tidak valid',
          message: 'Username minimal 3 karakter dan hanya boleh huruf, angka, titik, strip, atau garis bawah.',
        });
        return false;
      }
      if (!password || password.length < 6) {
        setAuthError({
          title: 'Password terlalu pendek',
          message: 'Masukkan password minimal 6 karakter.',
        });
        return false;
      }

      setSigningIn(true);
      try {
        const internalEmail = usernameToInternalEmail(username);
        const cred = await signInWithEmailAndPassword(auth, internalEmail, password);
        const registered = await resolveRegisteredUserProfile(cred.user);
        if (!registered || !registered.isActive) {
          await signOut(auth);
          setAuthError({
            title: !registered ? 'Akun belum terdaftar' : 'Akun dinonaktifkan',
            message: !registered
              ? 'Akun ini belum terdaftar di database oleh Admin.'
              : 'Akun Anda sedang dinonaktifkan oleh Admin.',
          });
          return false;
        }
        setUser(cred.user);
        setProfile(registered);
        return true;
      } catch (error) {
        setAuthError(getAuthErrorInfo(error));
        return false;
      } finally {
        setSigningIn(false);
      }
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const registered = await resolveRegisteredUserProfile(cred.user);
      if (!registered || !registered.isActive) {
        await signOut(auth);
        setAuthError({
          title: !registered ? 'Akun belum terdaftar' : 'Akun dinonaktifkan',
          message: !registered
            ? 'Akun Google ini belum terdaftar di database. Hubungi Admin untuk akses.'
            : 'Akun Anda sedang dinonaktifkan oleh Admin.',
        });
        return false;
      }
      setUser(cred.user);
      setProfile(registered);
      return true;
    } catch (error) {
      setAuthError(getAuthErrorInfo(error));
      return false;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async (): Promise<void> => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
    setAuthError(null);
  }, []);

  const saveShopName = useCallback(
    async (shopName: string): Promise<void> => {
      if (!user) return;
      const saved = await updateUserShopName(user.uid, shopName);
      setProfile((prev) => (prev ? { ...prev, shopName: saved } : prev));
    },
    [user]
  );

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const role: UserRole | null = profile?.role || null;
  const permissions: RolePermissions = useMemo(
    () => (role ? ROLE_PERMISSIONS[role] : VIEWER_DEFAULT),
    [role]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role,
        permissions,
        authReady,
        signingIn,
        authError,
        clearAuthError,
        signInWithUsername,
        signInWithGoogle,
        signOutUser,
        saveShopName,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam FirebaseAuthProvider.');
  }
  return ctx;
}
