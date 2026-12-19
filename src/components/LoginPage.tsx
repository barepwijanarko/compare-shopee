import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from './AuthContext';

export function LoginPage() {
  const { signInWithUsername, signInWithGoogle, signingIn, authError, clearAuthError } =
    useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await signInWithUsername(username, password);
  };

  return (
    <div className="min-h-screen bg-[#F7F7F8] flex flex-col">
      <main className="flex-grow flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white border border-zinc-200 rounded-2xl overflow-hidden items-stretch">
          {/* Left Panel: Clean Product Overview */}
          <div className="lg:col-span-5 bg-zinc-900 text-white p-8 sm:p-10 flex flex-col justify-between gap-10">
            <div className="space-y-6">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-shopee-orange text-white font-extrabold text-base flex items-center justify-center shrink-0">
                  S
                </span>
                <span className="text-base font-bold tracking-tight whitespace-nowrap">
                  Shopee Trend Analyzer
                </span>
              </div>

              <div className="space-y-3">
                <h1 className="text-2xl font-bold tracking-tight leading-snug text-balance">
                  Pantau run-rate harian &amp; proyeksi omzet toko Shopee.
                </h1>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Akses dashboard terbatas hanya untuk akun yang telah terdaftar di database oleh Admin.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-6 border-t border-zinc-800 text-xs text-zinc-300">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-shopee-amber shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Dilengkapi pengaturan role akses (Admin, Manajer, Analis, dan Viewer) untuk tim toko Anda.
                </p>
              </div>
            </div>
          </div>

          {/* Right Panel: Username & Password Login Form */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center space-y-6">
            <div>
              <h2 className="text-xl font-bold text-zinc-900">Masuk ke Workspace</h2>
              <p className="text-xs text-zinc-500 mt-1">
                Gunakan username dan password yang sudah didaftarkan oleh Admin.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 rounded-lg p-3.5 text-xs text-rose-800 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">{authError.title}</p>
                  <p className="leading-relaxed">{authError.message}</p>
                  {authError.linkUrl && (
                    <a
                      href={authError.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-shopee-orange underline pt-0.5"
                    >
                      {authError.linkLabel || 'Buka Firebase Console'}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (authError) clearAuthError();
                    }}
                    placeholder="Masukkan username Anda"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-lg pl-9 pr-3 py-2.5 text-sm text-zinc-900 focus:outline-none focus:bg-white focus:border-shopee-orange placeholder:text-zinc-400"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (authError) clearAuthError();
                    }}
                    placeholder="Masukkan password"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-lg pl-9 pr-10 py-2.5 text-sm text-zinc-900 focus:outline-none focus:bg-white focus:border-shopee-orange placeholder:text-zinc-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={signingIn || !username.trim() || !password}
                className="w-full py-2.5 px-4 rounded-lg bg-shopee-orange hover:bg-shopee-dark text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {signingIn ? 'Memverifikasi akun...' : 'Masuk'}
              </button>
            </form>

            <div className="pt-4 border-t border-zinc-100 space-y-3">
              <p className="text-[11px] text-zinc-500 text-center">
                Akses awal Admin terdaftar (SSO Google)
              </p>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="w-full py-2 px-4 rounded-lg border border-zinc-200 hover:border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                Masuk Admin dengan Google
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-zinc-500">
        Created by <span className="font-semibold text-shopee-orange">Barep Wijanarko</span>
      </footer>
    </div>
  );
}
