import { useRef, useState, type DragEvent } from 'react';
import { BarChart2, FileSpreadsheet, RotateCcw, UploadCloud } from 'lucide-react';

interface UploadSectionProps {
  lastMonthDays: number;
  currentMonthDays: number;
  targetCurrentMonthDays: number;
  lastMonthFileName: string;
  currentMonthFileName: string;
  lastMonthRowCount: number;
  currentMonthRowCount: number;
  hasDataReady: boolean;
  onChangeLastMonthDays: (val: number) => void;
  onChangeCurrentMonthDays: (val: number) => void;
  onChangeTargetDays: (val: number) => void;
  onUploadFile: (file: File, period: 'last' | 'current') => void;
  onAnalyze: () => void;
  onLoadDemo: () => void;
  onReset: () => void;
}

export function UploadSection({
  lastMonthDays,
  currentMonthDays,
  targetCurrentMonthDays,
  lastMonthFileName,
  currentMonthFileName,
  lastMonthRowCount,
  currentMonthRowCount,
  hasDataReady,
  onChangeLastMonthDays,
  onChangeCurrentMonthDays,
  onChangeTargetDays,
  onUploadFile,
  onAnalyze,
  onLoadDemo,
  onReset,
}: UploadSectionProps) {
  const lastInputRef = useRef<HTMLInputElement>(null);
  const currInputRef = useRef<HTMLInputElement>(null);
  const [dragTarget, setDragTarget] = useState<'last' | 'current' | null>(null);

  const handleDrop = (e: DragEvent<HTMLDivElement>, period: 'last' | 'current') => {
    e.preventDefault();
    setDragTarget(null);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onUploadFile(file, period);
    }
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Langkah 1: Bulan Lalu */}
      <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-3 mb-3">
            <span className="text-xs font-semibold text-zinc-500">01. Periode Baseline</span>
            <div className="flex items-center gap-2">
              <label htmlFor="lastMonthDays" className="text-xs text-zinc-500 whitespace-nowrap">
                Durasi:
              </label>
              <select
                id="lastMonthDays"
                value={lastMonthDays}
                onChange={(e) => onChangeLastMonthDays(Number(e.target.value))}
                className="bg-zinc-50 border border-zinc-200 text-zinc-800 text-xs font-semibold rounded-md px-2.5 py-1.5 focus:outline-none focus:border-shopee-orange tabular-nums"
              >
                <option value={30}>30 Hari</option>
                <option value={31}>31 Hari</option>
                <option value={28}>28 Hari</option>
                <option value={29}>29 Hari</option>
              </select>
            </div>
          </div>

          <h2 className="text-base font-bold text-zinc-900 mb-1">Data Penjualan Bulan Lalu</h2>
          <p className="text-xs text-zinc-500 mb-4 leading-relaxed">
            Unggah ekspor Excel atau CSV dari Shopee Bisnis Saya (Performa Produk) untuk periode 1 bulan penuh sebelumnya.
          </p>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => lastInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              lastInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('last');
          }}
          onDragLeave={() => setDragTarget(null)}
          onDrop={(e) => handleDrop(e, 'last')}
          className={`border border-dashed rounded-lg p-5 text-center transition-colors cursor-pointer ${
            dragTarget === 'last'
              ? 'border-shopee-orange bg-shopee-light'
              : lastMonthFileName
                ? 'border-emerald-400 bg-emerald-50/40'
                : 'border-zinc-300 bg-zinc-50/70 hover:border-shopee-orange hover:bg-shopee-light/40'
          }`}
        >
          <input
            ref={lastInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file, 'last');
              e.target.value = '';
            }}
          />
          <UploadCloud
            className={`w-5 h-5 mx-auto mb-2 ${
              lastMonthFileName ? 'text-emerald-600' : 'text-zinc-400'
            }`}
          />
          <p
            className={`text-sm font-semibold truncate ${
              lastMonthFileName ? 'text-emerald-700' : 'text-zinc-800'
            }`}
          >
            {lastMonthFileName || 'Pilih atau seret file Bulan Lalu'}
          </p>
          <p className="text-xs text-zinc-500 mt-1 tabular-nums">
            {lastMonthFileName
              ? `${lastMonthRowCount} baris dimuat`
              : 'Format .xlsx, .xls, atau .csv Shopee Seller Centre'}
          </p>
        </div>
      </div>

      {/* Langkah 2: Bulan Berjalan */}
      <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-3 mb-3">
            <span className="text-xs font-semibold text-shopee-orange">02. Periode Berjalan</span>
            <div className="flex items-center gap-2">
              <label
                htmlFor="currentMonthDays"
                className="text-xs text-zinc-600 font-medium whitespace-nowrap"
              >
                Data hari:
              </label>
              <input
                id="currentMonthDays"
                type="number"
                min={1}
                max={31}
                value={currentMonthDays}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  onChangeCurrentMonthDays(Number.isNaN(val) ? 1 : Math.min(31, Math.max(1, val)));
                }}
                className="w-16 bg-shopee-light border border-orange-200 text-shopee-orange text-xs font-bold text-center rounded-md px-2 py-1.5 focus:outline-none focus:border-shopee-orange font-mono tabular-nums"
              />
            </div>
          </div>

          <h2 className="text-base font-bold text-zinc-900 mb-1">Data Penjualan Bulan Ini</h2>
          <p className="text-xs text-zinc-500 mb-4 leading-relaxed">
            Unggah data bulan berjalan dan sesuaikan jumlah hari agar perhitungan rata-rata per hari (run-rate) akurat.
          </p>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => currInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              currInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('current');
          }}
          onDragLeave={() => setDragTarget(null)}
          onDrop={(e) => handleDrop(e, 'current')}
          className={`border border-dashed rounded-lg p-5 text-center transition-colors cursor-pointer ${
            dragTarget === 'current'
              ? 'border-shopee-orange bg-shopee-light'
              : currentMonthFileName
                ? 'border-shopee-orange bg-shopee-light/50'
                : 'border-zinc-300 bg-zinc-50/70 hover:border-shopee-orange hover:bg-shopee-light/40'
          }`}
        >
          <input
            ref={currInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file, 'current');
              e.target.value = '';
            }}
          />
          <FileSpreadsheet
            className={`w-5 h-5 mx-auto mb-2 ${
              currentMonthFileName ? 'text-shopee-orange' : 'text-zinc-400'
            }`}
          />
          <p
            className={`text-sm font-semibold truncate ${
              currentMonthFileName ? 'text-shopee-orange' : 'text-zinc-800'
            }`}
          >
            {currentMonthFileName || 'Pilih atau seret file Bulan Ini'}
          </p>
          <p className="text-xs text-zinc-500 mt-1 tabular-nums">
            {currentMonthFileName
              ? `${currentMonthRowCount} baris dimuat`
              : 'Otomatis mendeteksi Kode Produk, Nama, Omzet, dan Qty'}
          </p>
        </div>
      </div>

      {/* Langkah 3: Konfigurasi Proyeksi & Eksekusi */}
      <div className="lg:col-span-2 bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div>
            <span className="text-xs font-semibold text-zinc-500">03. Proyeksi</span>
            <h3 className="text-base font-bold text-zinc-900 mt-1">Eksekusi</h3>
          </div>

          <div>
            <label
              htmlFor="targetCurrentMonthDays"
              className="block text-xs text-zinc-600 font-medium mb-1.5"
            >
              Total hari bulan ini
            </label>
            <select
              id="targetCurrentMonthDays"
              value={targetCurrentMonthDays}
              onChange={(e) => onChangeTargetDays(Number(e.target.value))}
              className="w-full bg-zinc-50 border border-zinc-200 text-zinc-800 text-xs font-semibold rounded-md px-2.5 py-2 focus:outline-none focus:border-shopee-orange tabular-nums"
            >
              <option value={31}>31 Hari</option>
              <option value={30}>30 Hari</option>
              <option value={29}>29 Hari</option>
              <option value={28}>28 Hari</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onAnalyze}
            className="w-full py-2.5 px-3 rounded-lg bg-shopee-orange hover:bg-shopee-dark text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BarChart2 className="w-3.5 h-3.5 shrink-0" />
            Analisa
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className="w-full py-2 px-3 rounded-lg border border-zinc-200 hover:border-orange-200 hover:bg-shopee-light text-zinc-700 hover:text-shopee-orange font-medium text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Data Demo
          </button>
          {hasDataReady && (
            <button
              type="button"
              onClick={onReset}
              className="w-full py-1.5 px-3 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
