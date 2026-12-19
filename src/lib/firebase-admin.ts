import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface PublicFirebaseConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadPublicFirebaseConfig(): PublicFirebaseConfig {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), 'firebase-config.json'),
    path.resolve(currentDir, '../firebase-config.json'),
    path.resolve(currentDir, '../../firebase-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const raw = fs.readFileSync(candidate, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PublicFirebaseConfig>;
      if (parsed.projectId && typeof parsed.projectId === 'string') {
        return {
          projectId: parsed.projectId,
          firestoreDatabaseId: parsed.firestoreDatabaseId || '(default)',
        };
      }
    }
  }

  throw new Error('Tidak dapat menemukan firebase-config.json yang berisi projectId publik.');
}

export const publicFirebaseConfig = loadPublicFirebaseConfig();

// Inisialisasi Firebase Admin SDK HANYA menggunakan projectId publik untuk verifyIdToken()
// Tanpa service account, tanpa IAM, dan tanpa akses Firestore server-side.
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: publicFirebaseConfig.projectId });

export const adminAuth = getAuth(adminApp);
