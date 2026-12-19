import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-config.json';

export const FIREBASE_CONFIG = firebaseConfig;
export const INTERNAL_USERNAME_DOMAIN = 'local.shopeeanalyzer.app';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'barepwijanarko10@gmail.com';

const app = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

// WAJIB passing firestoreDatabaseId secara eksplisit agar tidak salah mengarah ke (default)
export const db =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsernameFormat(raw: string): boolean {
  const normalized = normalizeUsername(raw);
  return /^[a-z0-9._-]{3,32}$/.test(normalized);
}

export function usernameToInternalEmail(rawUsername: string): string {
  return `${normalizeUsername(rawUsername)}@${INTERNAL_USERNAME_DOMAIN}`;
}

/**
 * Secondary Firebase App terisolasi untuk mendaftarkan user baru ke Firebase Auth
 * tanpa mengganggu atau me-logout sesi Admin yang sedang aktif.
 */
export async function createUserInSecondaryAuth(
  username: string,
  password: string
): Promise<{ uid: string; email: string }> {
  const secondaryName = 'secondary-user-creator';
  const secondaryApp =
    getApps().find((a) => a.name === secondaryName) ||
    initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  const internalEmail = usernameToInternalEmail(username);

  try {
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      internalEmail,
      password
    );
    const uid = credential.user.uid;
    return { uid, email: internalEmail };
  } finally {
    await firebaseSignOut(secondaryAuth).catch(() => {});
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getAuthErrorInfo(error: unknown): {
  title: string;
  message: string;
  linkUrl?: string;
  linkLabel?: string;
} {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (code === 'auth/unauthorized-domain') {
    const hostname = typeof window !== 'undefined' ? window.location.hostname : 'domain-ini';
    return {
      title: 'Domain belum diizinkan',
      message: `Tambahkan domain persis berikut ke Authorized domains di Firebase Console: ${hostname}`,
      linkUrl: `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`,
      linkLabel: 'Buka pengaturan Authorized domains',
    };
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      title: 'Metode login Username/Password belum aktif',
      message:
        'Aktifkan provider "Email/Password" di Firebase Console agar login menggunakan username dan password dapat digunakan.',
      linkUrl: `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`,
      linkLabel: 'Aktifkan provider di Firebase Console',
    };
  }

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/user-not-found' ||
    code === 'auth/wrong-password'
  ) {
    return {
      title: 'Username atau password salah',
      message: 'Pastikan username dan password benar, atau hubungi Admin jika belum terdaftar.',
    };
  }

  if (code === 'auth/email-already-in-use') {
    return {
      title: 'Username sudah terdaftar',
      message: 'Username tersebut sudah digunakan di Firebase Authentication. Pilih username lain.',
    };
  }

  if (code === 'auth/weak-password') {
    return {
      title: 'Password terlalu lemah',
      message: 'Gunakan minimal 6 karakter untuk password akun.',
    };
  }

  if (code === 'auth/too-many-requests') {
    return {
      title: 'Terlalu banyak percobaan',
      message: 'Tunggu beberapa saat sebelum mencoba masuk kembali.',
    };
  }

  if (code === 'auth/popup-closed-by-user') {
    return {
      title: 'Login dibatalkan',
      message: 'Jendela login Google ditutup sebelum proses selesai.',
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      title: 'Popup diblokir browser',
      message: 'Izinkan popup untuk situs ini lalu coba lagi.',
    };
  }

  return {
    title: 'Gagal memproses autentikasi',
    message: rawMessage || 'Terjadi kesalahan saat menghubungi layanan autentikasi Firebase.',
  };
}

let connectionChecked = false;

export async function testConnection(): Promise<boolean> {
  if (connectionChecked) return true;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Konfigurasi Firebase bermasalah: klien sedang offline.', error.message);
      return false;
    }
    return true;
  }
}

void testConnection();
