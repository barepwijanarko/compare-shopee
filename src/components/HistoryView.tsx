import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, FolderOpen, Pencil, Server, Trash2, X } from 'lucide-react';
import { checkServerHealth, verifyServerSession } from '../lib/api';
import {
  deleteAnalysisCascade,
  listAnalyses,
  updateAnalysisMeta,
} from '../lib/firestoreService';
import { formatRupiah } from '../lib/shopeeParser';
import { ROLE_PERMISSIONS, type SavedAnalysisDoc } from '../types/shopee';
import { useAuth } from './AuthContext';

interface HistoryViewProps {
  onOpenAnalysis: (doc: SavedAnalysisDoc) => void;
  onNotify: (message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
  onGoToAnalyzer: () => void;
}

export function HistoryView({
  onOpenAnalysis,
  onNotify,
  onGoToAnalyzer,
}: HistoryViewProps) {
  const { user, profile, permissions, saveShopName, getIdToken } = useAuth();

  const [analyses, setAnalyses] = useState<SavedAnalysisDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [scope, setScope] = useState<'mine' | 'all'>(
    permissions.canViewAllTeamAnalyses && profile?.role === 'viewer' ? 'all' : 'mine'
  );
  const [shopDraft, setShopDraft] = useState('');
  const [savingShop, setSavingShop] = useState(false);

  // Edit metadata modal state
  const [editing, setEditing] = useState<SavedAnalysisDoc | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editShop, setEditShop] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation modal state
  const [deletingTarget, setDeletingTarget] = useState<SavedAnalysisDoc | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Connection verification state (manual user action)
  const [checkingApi, setCheckingApi] = useState(false);
  const [apiCheckResult, setApiCheckResult] = useState<string | null>(null);

  useEffect(() => {
    setShopDraft(profile?.shopName || '');
  }, [profile?.shopName]);

  const effectiveIncludeAll = permissions.canViewAllTeamAnalyses && scope === 'all';

  const fetchHistory = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await listAnalyses(user.uid, effectiveIncludeAll);
      setAnalyses(list);
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Gagal memuat riwayat analisa.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [user, effectiveIncludeAll, onNotify]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const handleSaveShop = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingShop(true);
    try {
      await saveShopName(shopDraft);
      onNotify('Nama toko default berhasil diperbarui.', 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Gagal menyimpan nama toko.',
        'error'
      );
    } finally {
      setSavingShop(false);
    }
  };

  const handleConfirmEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !editTitle.trim()) return;
    setSavingEdit(true);
    try {
      await updateAnalysisMeta(editing.id, {
        title: editTitle,
        shopName: editShop,
        notes: editNotes,
      });
      setAnalyses((prev) =>
        prev.map((item) =>
          item.id === editing.id
            ? {
                ...item,
                title: editTitle.trim().slice(0, 120),
                shopName: editShop.trim().slice(0, 100),
                notes: editNotes.trim().slice(0, 500),
              }
            : item
        )
      );
      setEditing(null);
      onNotify('Detail analisa berhasil diperbarui.', 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Gagal memperbarui analisa.',
        'error'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget || !user) return;
    setDeleting(true);
    try {
      await deleteAnalysisCascade(
        deletingTarget.id,
        deletingTarget.ownerId,
        permissions.canManageAllAnalyses
      );
      setAnalyses((prev) => prev.filter((item) => item.id !== deletingTarget.id));
      setDeletingTarget(null);
      onNotify('Analisa dan seluruh data produknya berhasil dihapus.', 'success');
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Gagal menghapus analisa.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleCheckBackend = async () => {
    setCheckingApi(true);
    setApiCheckResult(null);
    try {
      const health = await checkServerHealth();
      const token = await getIdToken();
      if (token) {
        const session = await verifyServerSession(token);
        setApiCheckResult(
          `Terhubung ke ${health.firebase.projectId} (${health.firebase.databaseId}) · Sesi terverifikasi (${profile?.username || session.user.uid}).`
        );
      } else {
        setApiCheckResult(
          `Server sehat (${health.firebase.projectId} / ${health.firebase.databaseId}).`
        );
      }
    } catch (error) {
      setApiCheckResult(
        error instanceof Error ? error.message : 'Gagal memverifikasi koneksi server.'
      );
    } finally {
      setCheckingApi(false);
    }
  };

  const roleLabel = profile?.role ? ROLE_PERMISSIONS[profile.role].label : 'User';

  return (
    <div className="space-y-6">
      {/* Account & Shop Settings */}
      <section className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-zinc-900">
            {profile?.displayName || profile?.username || 'Akun'}
          </h2>
          <p className="text-xs text-zinc-500">
            <span className="font-mono">{profile?.username}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Role: {roleLabel}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="tabular-nums">{analyses.length} sesi ditampilkan</span>
          </p>
        </div>

        <form onSubmit={handleSaveShop} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            type="text"
            maxLength={100}
            value={shopDraft}
            onChange={(e) => setShopDraft(e.target.value)}
            placeholder="Nama toko Shopee default..."
            aria-label="Nama toko Shopee default"
            className="bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-shopee-orange sm:w-56"
          />
          <button
            type="submit"
            disabled={savingShop}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            {savingShop ? 'Menyimpan...' : 'Simpan Toko'}
          </button>
          <button
            type="button"
            disabled={checkingApi}
            onClick={() => void handleCheckBackend()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Server className="w-3.5 h-3.5 text-zinc-500" />
            {checkingApi ? 'Memeriksa...' : 'Uji API'}
          </button>
        </form>
      </section>

      {apiCheckResult && (
        <div className="bg-zinc-50 border border-zinc-200 rounded-lg px-4 py-3 text-xs text-zinc-700 font-mono">
          {apiCheckResult}
        </div>
      )}

      {/* History List */}
      <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-zinc-900">Riwayat Analisa Tersimpan</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Klik Buka untuk memuat kembali tabel SKU dan grafik ke layar analisa.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {permissions.canViewAllTeamAnalyses && (
              <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setScope('mine')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    scope === 'mine'
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Milik Saya
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    scope === 'all'
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Semua Tim
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onGoToAnalyzer}
              className="px-3.5 py-2 rounded-lg bg-shopee-orange hover:bg-shopee-dark text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Analisa Baru
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-16 bg-zinc-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : analyses.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-zinc-700">Belum ada analisa yang tersimpan.</p>
            <p className="text-xs text-zinc-500">
              {permissions.canSaveAnalysis
                ? 'Unggah file Excel Shopee atau muat Data Demo pada tab Analisa, lalu klik Simpan Cloud.'
                : 'Belum ada laporan tim yang dibagikan untuk dilihat.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {analyses.map((doc) => {
              const createdDate = new Date(doc.createdAtMillis).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });
              const diffColor = doc.gmvDiffPct >= 0 ? 'text-emerald-700' : 'text-rose-700';
              const isOwnDoc = doc.ownerId === user?.uid;
              const canEditDoc =
                permissions.canManageAllAnalyses || (permissions.canEditOwnAnalysis && isOwnDoc);
              const canDeleteDoc =
                permissions.canManageAllAnalyses || (permissions.canDeleteOwnAnalysis && isOwnDoc);

              return (
                <div
                  key={doc.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-zinc-50/70 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <h4 className="text-sm font-bold text-zinc-900 truncate">{doc.title}</h4>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
                      <span>{createdDate}</span>
                      {doc.shopName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{doc.shopName}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{doc.totalSkus} SKU</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {doc.currentMonthDays} hr vs {doc.lastMonthDays} hr
                      </span>
                    </div>
                    {doc.notes && (
                      <p className="text-xs text-zinc-600 line-clamp-1">{doc.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-5 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] text-zinc-500">Omzet/Hr Ini</p>
                      <p className="text-sm font-mono font-bold text-zinc-900 tabular-nums">
                        {formatRupiah(doc.currDailyGmv)}{' '}
                        <span className={`text-xs font-semibold ${diffColor}`}>
                          {doc.gmvDiffPct >= 0 ? '+' : ''}
                          {doc.gmvDiffPct.toFixed(1)}%
                        </span>
                      </p>
                    </div>

                    <div className="text-left sm:text-right hidden sm:block">
                      <p className="text-[11px] text-zinc-500">Proyeksi</p>
                      <p className="text-sm font-mono font-semibold text-shopee-orange tabular-nums">
                        {formatRupiah(doc.projTotalGmv)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenAnalysis(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-shopee-light hover:bg-shopee-soft text-shopee-orange text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Buka
                      </button>
                      {canEditDoc && (
                        <button
                          type="button"
                          aria-label="Edit detail analisa"
                          onClick={() => {
                            setEditing(doc);
                            setEditTitle(doc.title);
                            setEditShop(doc.shopName);
                            setEditNotes(doc.notes);
                          }}
                          className="p-2 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDeleteDoc && (
                        <button
                          type="button"
                          aria-label="Hapus analisa"
                          onClick={() => setDeletingTarget(doc)}
                          className="p-2 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Edit Metadata Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmEdit}
            className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-bold text-zinc-900">Edit Detail Analisa</h3>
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
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Judul</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-shopee-orange"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Nama Toko</label>
                <input
                  type="text"
                  maxLength={100}
                  value={editShop}
                  onChange={(e) => setEditShop(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-shopee-orange"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Catatan</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-shopee-orange resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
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

      {/* Cascade Delete Confirmation Modal */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-zinc-900">Hapus Riwayat Analisa?</h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Analisa <span className="font-semibold text-zinc-900">{deletingTarget.title}</span> beserta seluruh {deletingTarget.totalSkus} data SKU di dalamnya akan dihapus permanen dari Firestore.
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
                {deleting ? 'Menghapus...' : 'Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
