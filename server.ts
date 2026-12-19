import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth, publicFirebaseConfig } from './src/lib/firebase-admin.ts';

interface AuthenticatedRequest extends Request {
  firebaseUser?: DecodedIdToken;
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Header keamanan dasar
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Middleware verifikasi Firebase ID Token (tanpa service account / tanpa IAM)
async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      ok: false,
      error: 'Akses ditolak. Token autentikasi Firebase tidak ditemukan.',
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({
      ok: false,
      error: 'Akses ditolak. Token Bearer kosong.',
    });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.firebaseUser = decoded;
    next();
  } catch (err) {
    console.error('Token verification failed:', err instanceof Error ? err.message : String(err));
    res.status(401).json({
      ok: false,
      error: 'Sesi tidak valid atau telah kedaluwarsa. Silakan login kembali.',
    });
  }
}

// Endpoint publik status server & konfigurasi database Firebase (tanpa rahasia)
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    ok: true,
    status: 'healthy',
    service: 'shopee-product-trend-analyzer',
    firebase: {
      projectId: publicFirebaseConfig.projectId,
      databaseId: publicFirebaseConfig.firestoreDatabaseId || '(default)',
      mode: 'public-config-json',
    },
    runtime: process.env['VERCEL'] ? 'vercel-serverless' : 'node-server',
    timestamp: new Date().toISOString(),
  });
});

// Endpoint terproteksi untuk verifikasi token autentikasi Firebase sisi server
app.get('/api/session', requireFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.firebaseUser;
  if (!user) {
    res.status(401).json({ ok: false, error: 'Tidak terautentikasi.' });
    return;
  }

  res.status(200).json({
    ok: true,
    user: {
      uid: user.uid,
      email: user.email || null,
      emailVerified: Boolean(user.email_verified),
      name: typeof user.name === 'string' ? user.name : null,
      picture: typeof user.picture === 'string' ? user.picture : null,
      authTime: user.auth_time,
    },
    projectId: publicFirebaseConfig.projectId,
  });
});

// 404 JSON khusus route /api/* agar tidak pernah mengembalikan HTML
app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    ok: false,
    error: `Endpoint API tidak ditemukan: ${req.method} ${req.path}`,
  });
});

// Global error handler JSON untuk /api/* dan middleware Express
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : 'Terjadi kesalahan server internal.';
  const isSyntaxError =
    err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400;

  if (isSyntaxError) {
    res.status(400).json({
      ok: false,
      error: 'Format JSON pada permintaan tidak valid.',
    });
    return;
  }

  console.error(`[Server Error] ${req.method} ${req.path}:`, message);
  res.status(500).json({
    ok: false,
    error: req.path.startsWith('/api/') ? 'Terjadi kesalahan pada server API.' : message,
  });
});

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    // Lazy-load Vite hanya pada mode development agar bundle produksi/Vercel ringan
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const distCandidates = [
      path.resolve(process.cwd(), 'dist'),
      path.resolve(currentDir, '../dist'),
    ];
    const distDir = distCandidates.find((d) => fs.existsSync(d)) || distCandidates[0];
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server berjalan di http://localhost:${port}`);
  });
}

// Guard startServer() agar tidak dijalankan saat dieksekusi sebagai Vercel Serverless Function
if (!process.env['VERCEL']) {
  void startServer();
}

export { app };
export default app;
