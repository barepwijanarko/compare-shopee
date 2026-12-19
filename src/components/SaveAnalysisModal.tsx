import { useEffect, useState, type FormEvent } from 'react';
import { Cloud, X } from 'lucide-react';

interface SaveAnalysisModalProps {
  open: boolean;
  defaultTitle: string;
  defaultShopName: string;
  skuCount: number;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: { title: string; shopName: string; notes: string }) => void;
}

export function SaveAnalysisModal({
  open,
  defaultTitle,
  defaultShopName,
  skuCount,
  saving,
  onClose,
  onSave,
}: SaveAnalysisModalProps) {
  const [title, setTitle] = useState(defaultTitle);
  const [shopName, setShopName] = useState(defaultShopName);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setTitle(defaultTitle);
      setShopName(defaultShopName);
      setNotes('');
    }
  }, [open, defaultTitle, defaultShopName]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      title: title.trim().slice(0, 120),
      shopName: shopName.trim().slice(0, 100),
      notes: notes.trim().slice(0, 500),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-shopee-orange" />
            <h3 className="text-base font-bold text-zinc-900">Simpan ke Riwayat Cloud</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal simpan"
            className="text-zinc-400 hover:text-zinc-700 p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-zinc-500">
          Menyimpan ringkasan metrik dan maksimal {Math.min(skuCount, 500)} produk teratas ke Firestore milik akun Anda.
        </p>

        <div className="space-y-3">
          <div>
            <label htmlFor="save-title" className="block text-xs font-semibold text-zinc-700 mb-1">
              Judul Analisa <span className="text-shopee-orange">*</span>
            </label>
            <input
              id="save-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mis. Evaluasi Tengah Bulan Desember 2026"
              className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-shopee-orange"
            />
          </div>

          <div>
            <label htmlFor="save-shop" className="block text-xs font-semibold text-zinc-700 mb-1">
              Nama Toko Shopee
            </label>
            <input
              id="save-shop"
              type="text"
              maxLength={100}
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Mis. Toko Sepatu Official"
              className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-shopee-orange"
            />
          </div>

          <div>
            <label htmlFor="save-notes" className="block text-xs font-semibold text-zinc-700 mb-1">
              Catatan Evaluasi (Opsional)
            </label>
            <textarea
              id="save-notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan kampanye 12.12, iklan, atau stok..."
              className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-shopee-orange resize-none"
            />
            <span className="block text-right text-[11px] text-zinc-400 mt-1 tabular-nums">
              {notes.length}/500
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="px-4 py-2 rounded-lg bg-shopee-orange hover:bg-shopee-dark text-white text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {saving ? 'Menyimpan...' : 'Simpan Analisa'}
          </button>
        </div>
      </form>
    </div>
  );
}
