import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  FIREBASE_CONFIG,
  getAuthErrorInfo,
  isValidUsernameFormat,
  normalizeUsername,
} from '../lib/firebase';
import {
  createManagedUser,
  deleteManagedUser,
  listAllUsers,
  updateManagedUser,
} from '../lib/firestoreService';
import {
  ALL_ROLES,
  ROLE_PERMISSIONS,
  type UserProfile,
  type UserRole,
} from '../types/shopee';
import { useAuth } from './AuthContext';

interface UserManagementViewProps {
  onNotify: (message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
}

export function UserManagementView({ onNotify }: UserManagementViewProps) {
  const { user, profile } = useAuth();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newShopName, setNewShopName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('analyst');
  const [newIsActive, setNewIsActive] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<{
    title: string;
    message: string;
    linkUrl?: string;
    linkLabel?: string;
  } | null>(null);

  // Edit modal state
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editShopName, setEditShopName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('analyst');
  const [editIsActive, setEditIsActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete modal state
  const [deletingTarget, setDeletingTarget] = useState<UserProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listAllUsers();
      setUsers(list);
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Gagal memuat daftar user.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const normalized = normalizeUsername(newUsername);
    if (!isValidUsernameFormat(normalized)) {
      setCreateError({
        title: 'Format username tidak valid',
        message: 'Gunakan 3–32 karakter huruf kecil, angka, titik (.), strip (-), atau garis bawah (_).',
      });
      return;
    }

    if (users.some((u) => u.username.toLowerCase() === normalized)) {
      setCreateError({
        title: 'Username sudah ada',
        message: `Username "${normalized}" sudah terdaftar di database. Pilih username lain.`,
      });
      return;
    }

    if (newPassword.length < 6) {
      setCreateError({
        title: 'Password terlalu pendek',
        message: 'Password minimal 6 karakter.',
      });
      return;
    }

    setCreating(true);
    try {
      const created = await createManagedUser({
        username: normalized,
        password: newPassword,
        displayName: newDisplayName || normalized,
        shopName: newShopName,
        role: newRole,
        isActive: newIsActive,
      });
      setUsers((prev) => [created, ...prev]);
      setCreateOpen(false);
      setNewUsername('');
      setNewPassword('');
      setNewDisplayName('');
      setNewShopName('');
      setNewRole('analyst');
      setNewIsActive(true);
      onNotify(`User "${created.username}" berhasil didaftarkan dan diaktifkan.`, 'success');
    } catch (error) {
      setCreateError(getAuthErrorInfo(error));
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      await updateManagedUser(editing.uid, {
        displayName: editDisplayName || editing.username,
        shopName: editShopName,
        role: editRole,
        isActive: editIsActive,
      });
      setUsers((prev) =>
        prev.map((item) =>
          item.uid === editing.uid
            ? {
                ...item,
                displayName: editDisplayName.trim() || editing.username,
                shopName: editShopName.trim(),
                role: editRole,
                isActive: editIsActive,
              }
            : item
        )
      );
      setEditing(null);
      onNotify('Pengaturan user dan role berhasil diperbarui.', 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Gagal memperbarui user.',
        'error'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setDeleting(true);
    try {
      await deleteManagedUser(deletingTarget.uid);
      setUsers((prev) => prev.filter((item) => item.uid !== deletingTarget.uid));
      setDeletingTarget(null);
      onNotify(`Akses user "${deletingTarget.username}" telah dihapus dari database.`, 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Gagal menghapus akses user.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      (u.shopName || '').toLowerCase().includes(q) ||
      ROLE_PERMISSIONS[u.role].label.toLowerCase().includes(q)
    );
  });

  if (profile?.role !== 'admin') {
    return (
      <section className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-2">
        <h2 className="text-lg font-bold text-zinc-900">Akses Terbatas</h2>
        <p className="text-sm text-zinc-500">
          Halaman pengaturan user dan role hanya dapat diakses oleh akun dengan role Admin.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Pengaturan User &amp; Role Akses
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Kelola akun yang diizinkan login menggunakan username &amp; password serta pembagian hak aksesnya.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setCreateOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-shopee-orange hover:bg-shopee-dark text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah User
        </button>
      </div>

      {/* Role Permissions Matrix */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ALL_ROLES.map((r) => {
          const info = ROLE_PERMISSIONS[r];
          const count = users.filter((u) => u.role === r && u.isActive).length;
          return (
            <div key={r} className="bg-white border border-zinc-200 rounded-xl p-4 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-zinc-900">{info.label}</h2>
                <span className="text-xs font-mono text-zinc-500 tabular-nums">
                  {count} aktif
                </span>
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed">{info.description}</p>
            </div>
          );
        })}
      </section>

      {/* Firebase Provider Notice */}
      <div className="bg-white border border-zinc-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-zinc-600">
        <p>
          Agar user baru dapat login dengan username &amp; password, pastikan metode <strong className="text-zinc-900">Email/Password</strong> sudah diaktifkan di Firebase Authentication.
        </p>
        <a
          href={`https://console.firebase.google.com/project/${FIREBASE_CONFIG.projectId}/authentication/providers`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-shopee-orange hover:text-shopee-dark whitespace-nowrap shrink-0"
        >
          Buka Provider Auth
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Users Table */}
      <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-50/60">
          <div className="relative flex-grow max-w-sm">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari username, nama, atau role..."
              className="w-full bg-white border border-zinc-200 rounded-lg pl-9 pr-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-shopee-orange"
            />
          </div>
          <span className="text-xs text-zinc-500 tabular-nums">
            Total {filteredUsers.length} user terdaftar
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold text-zinc-600">
              <tr>
                <th className="py-3 px-4 whitespace-nowrap">Username</th>
                <th className="py-3 px-4 whitespace-nowrap">Nama Lengkap</th>
                <th className="py-3 px-4 whitespace-nowrap">Toko Default</th>
                <th className="py-3 px-4 whitespace-nowrap">Role Akses</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500">
                    Memuat daftar user...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500">
                    Tidak ada user yang cocok.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((item) => {
                  const isSelf = item.uid === user?.uid;
                  return (
                    <tr key={item.uid} className="hover:bg-zinc-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-zinc-900 whitespace-nowrap">
                        {item.username}
                        {isSelf && (
                          <span className="ml-2 font-sans font-normal text-[11px] text-zinc-400">
                            (Anda)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-zinc-800 whitespace-nowrap">
                        {item.displayName}
                      </td>
                      <td className="py-3 px-4 text-zinc-500 whitespace-nowrap">
                        {item.shopName || '-'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-zinc-800 whitespace-nowrap">
                        {ROLE_PERMISSIONS[item.role].label}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            item.isActive ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {item.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Edit user"
                            onClick={() => {
                              setEditing(item);
                              setEditDisplayName(item.displayName);
                              setEditShopName(item.shopName || '');
                              setEditRole(item.role);
                              setEditIsActive(item.isActive);
                            }}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              aria-label="Hapus akses user"
                              onClick={() => setDeletingTarget(item)}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreateUser(e)}
            className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-bold text-zinc-900">Tambah User Baru</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-zinc-400 hover:text-zinc-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">{createError.title}</p>
                  <p>{createError.message}</p>
                  {createError.linkUrl && (
                    <a
                      href={createError.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-shopee-orange underline"
                    >
                      {createError.linkLabel || 'Buka Firebase Console'}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Username <span className="text-shopee-orange">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Mis. manager1 atau budi_analis"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-shopee-orange"
                />
                <p className="text-[11px] text-zinc-400 mt-1">
                  Huruf kecil, angka, titik, strip, atau underscore (tanpa spasi/email).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Password <span className="text-shopee-orange">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 pr-10 py-2 text-sm focus:outline-none focus:border-shopee-orange"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    {showNewPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Nama Lengkap <span className="text-shopee-orange">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="Mis. Budi Santoso"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-shopee-orange"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Role Akses
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:border-shopee-orange"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_PERMISSIONS[r].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Toko Default
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={newShopName}
                    onChange={(e) => setNewShopName(e.target.value)}
                    placeholder="Opsional"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-shopee-orange"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newIsActive}
                  onChange={(e) => setNewIsActive(e.target.checked)}
                  className="rounded border-zinc-300 text-shopee-orange focus:ring-shopee-orange"
                />
                Aktifkan akun langsung setelah disimpan
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
              <button
                type="button"
                disabled={creating}
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-lg bg-shopee-orange hover:bg-shopee-dark text-white text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {creating ? 'Mendaftarkan...' : 'Simpan User'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit User Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-bold text-zinc-900">
                Edit User: <span className="font-mono">{editing.username}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-zinc-400 hover:text-zinc-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-shopee-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Toko Default
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={editShopName}
                  onChange={(e) => setEditShopName(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-shopee-orange"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Role Akses
                </label>
                <select
                  value={editRole}
                  disabled={editing.uid === user?.uid}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-60 focus:outline-none focus:border-shopee-orange"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_PERMISSIONS[r].label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  disabled={editing.uid === user?.uid}
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  className="rounded border-zinc-300 text-shopee-orange focus:ring-shopee-orange"
                />
                Akun aktif (diizinkan masuk ke tools)
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-lg bg-shopee-orange hover:bg-shopee-dark text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-zinc-900">Hapus Akses User?</h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              User <span className="font-mono font-semibold text-zinc-900">{deletingTarget.username}</span> akan dihapus dari database Firestore sehingga langsung tidak dapat mengakses tools lagi.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeletingTarget(null)}
                className="px-4 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'Menghapus...' : 'Hapus Akses'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
