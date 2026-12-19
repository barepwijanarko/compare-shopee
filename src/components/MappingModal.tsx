import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { ColumnMap } from '../types/shopee';

interface MappingModalProps {
  open: boolean;
  headers: string[];
  colMap: ColumnMap;
  onClose: () => void;
  onApply: (nextMap: ColumnMap) => void;
}

export function MappingModal({ open, headers, colMap, onClose, onApply }: MappingModalProps) {
  const [draft, setDraft] = useState<ColumnMap>(colMap);

  useEffect(() => {
    setDraft(colMap);
  }, [colMap, open]);

  if (!open) return null;

  const renderSelect = (
    id: keyof ColumnMap,
    label: string,
    required = false
  ) => (
    <div>
      <label htmlFor={`map-${id}`} className="block text-xs font-semibold text-zinc-700 mb-1">
        {label} {required && <span className="text-shopee-orange">*</span>}
      </label>
      <select
        id={`map-${id}`}
        value={draft[id]}
        onChange={(e) => setDraft((prev) => ({ ...prev, [id]: e.target.value }))}
        className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-shopee-orange"
      >
        <option value="">-- Tidak digunakan --</option>
        {headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white border border-zinc-200 rounded-xl max-w-lg w-full p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
          <h3 className="text-base font-bold text-zinc-900">Pemetaan Kolom Excel Shopee</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pemetaan"
            className="text-zinc-400 hover:text-zinc-700 p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-zinc-500 leading-relaxed">
          Sesuaikan pemetaan kolom apabila file ekspor Shopee Bisnis Saya Anda menggunakan bahasa atau nama header yang berbeda.
        </p>

        <div className="space-y-3">
          {renderSelect('id', 'Kolom Kode Produk / ID Produk', true)}
          {renderSelect('name', 'Kolom Nama Produk', true)}
          {renderSelect('gmv', 'Kolom Total Penjualan / Omzet (IDR)', true)}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {renderSelect('qty', 'Kolom Produk Terjual (Qty)')}
            {renderSelect('orders', 'Kolom Pesanan / Pembeli')}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {renderSelect('views', 'Kolom Pengunjung / Dilihat')}
            {renderSelect('ctr', 'Kolom Tingkat Konversi (%)')}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
            {renderSelect('varCode', 'Kolom Kode Variasi (Filter Anak)')}
            {renderSelect('varName', 'Kolom Nama Variasi (Filter Anak)')}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="px-4 py-2 rounded-lg bg-shopee-orange hover:bg-shopee-dark text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Simpan &amp; Analisa Ulang
          </button>
        </div>
      </div>
    </div>
  );
}
