import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Cloud,
  Download,
  Minus,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatRupiah } from '../lib/shopeeParser';
import type { AnalyzedProduct, SortDir, SortKey, StatusCode } from '../types/shopee';

interface AnalysisTableProps {
  items: AnalyzedProduct[];
  onExportExcel: (filtered: AnalyzedProduct[]) => void;
  onOpenSaveModal: () => void;
  isLoadedFromCloud?: boolean;
  canSave?: boolean;
  canExport?: boolean;
}

const ROWS_PER_PAGE = 25;

function renderStatusInline(statusCode: StatusCode, statusLabel: string) {
  switch (statusCode) {
    case 'ROCKET':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          {statusLabel}
        </span>
      );
    case 'GROWING':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          {statusLabel}
        </span>
      );
    case 'WARNING':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          {statusLabel}
        </span>
      );
    case 'CRITICAL':
    case 'DORMANT':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
          <TrendingDown className="w-3.5 h-3.5 shrink-0" />
          {statusLabel}
        </span>
      );
    case 'NEW':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          {statusLabel}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600">
          <Minus className="w-3.5 h-3.5 shrink-0" />
          {statusLabel}
        </span>
      );
  }
}

export function AnalysisTable({
  items,
  onExportExcel,
  onOpenSaveModal,
  isLoadedFromCloud = false,
  canSave = true,
  canExport = true,
}: AnalysisTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('currDailyGmv');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredData = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const filtered = items.filter((item) => {
      const combined = `${item.id} - ${item.name}`.toLowerCase();
      const matchQuery =
        !q ||
        item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        combined.includes(q);
      const matchStatus = statusFilter === 'ALL' || item.statusCode === statusFilter;
      return matchQuery && matchStatus;
    });

    return filtered.sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (typeof valA === 'string' && typeof valB === 'string') {
        const cmp = valA.toLowerCase().localeCompare(valB.toLowerCase());
        return sortDir === 'asc' ? cmp : -cmp;
      }
      return sortDir === 'asc' ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
  }, [items, searchQuery, statusFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredData.length / ROWS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ROWS_PER_PAGE;
  const pageItems = filteredData.slice(startIdx, startIdx + ROWS_PER_PAGE);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'id' || key === 'name' ? 'asc' : 'desc');
    }
    setCurrentPage(1);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-zinc-400 shrink-0" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-shopee-orange shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-shopee-orange shrink-0" />
    );
  };

  return (
    <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 sm:p-5 border-b border-zinc-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-zinc-50/60">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-grow">
          <div className="relative flex-grow max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari Kode Produk atau Nama Produk..."
              className="w-full bg-white border border-zinc-200 text-zinc-900 text-sm rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-shopee-orange placeholder:text-zinc-400"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter status tren"
            className="bg-white border border-zinc-200 text-zinc-800 text-sm font-medium rounded-lg px-3 py-2 focus:outline-none focus:border-shopee-orange"
          >
            <option value="ALL">Semua Status Tren</option>
            <option value="ROCKET">Melonjak Tinggi (&gt; +20%)</option>
            <option value="GROWING">Tumbuh Positif (0% s/d +20%)</option>
            <option value="WARNING">Mulai Melambat (-20% s/d 0%)</option>
            <option value="CRITICAL">Anjlok (&lt; -20%)</option>
            <option value="NEW">Produk Baru Bulan Ini</option>
            <option value="DORMANT">Nol Penjualan Bulan Ini</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 justify-between sm:justify-end">
          <span className="text-xs text-zinc-500 tabular-nums mr-1">
            {filteredData.length} produk
          </span>
          {!isLoadedFromCloud && canSave && (
            <button
              type="button"
              onClick={onOpenSaveModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 bg-white hover:border-shopee-orange hover:text-shopee-orange text-zinc-800 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              Simpan Cloud
            </button>
          )}
          {canExport && (
            <button
              type="button"
              onClick={() => onExportExcel(filteredData)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-shopee-orange hover:bg-shopee-dark text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Excel
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-auto max-h-[66vh] relative">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-20 bg-zinc-50 border-b border-zinc-200">
            <tr className="text-[11px] font-semibold text-zinc-600 select-none">
              <th className="py-3 px-4 min-w-[290px] bg-zinc-50">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSort('id')}
                    className="inline-flex items-center gap-1 hover:text-shopee-orange transition-colors cursor-pointer"
                  >
                    ID Produk {renderSortIcon('id')}
                  </button>
                  <span className="text-zinc-300">-</span>
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-shopee-orange transition-colors cursor-pointer"
                  >
                    Nama Produk {renderSortIcon('name')}
                  </button>
                </div>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap bg-zinc-50">
                <button
                  type="button"
                  onClick={() => handleSort('lastGmv')}
                  className="inline-flex items-center gap-1 hover:text-shopee-orange transition-colors cursor-pointer"
                >
                  Omzet Lalu {renderSortIcon('lastGmv')}
                </button>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap bg-zinc-50">
                <button
                  type="button"
                  onClick={() => handleSort('lastDailyGmv')}
                  className="inline-flex items-center gap-1 hover:text-shopee-orange transition-colors cursor-pointer"
                >
                  Omzet/Hr Lalu {renderSortIcon('lastDailyGmv')}
                </button>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap bg-zinc-50">
                <button
                  type="button"
                  onClick={() => handleSort('currGmv')}
                  className="inline-flex items-center gap-1 hover:text-shopee-orange transition-colors cursor-pointer"
                >
                  Omzet Ini {renderSortIcon('currGmv')}
                </button>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap bg-shopee-light text-shopee-orange">
                <button
                  type="button"
                  onClick={() => handleSort('currDailyGmv')}
                  className="inline-flex items-center gap-1 hover:text-shopee-dark transition-colors cursor-pointer"
                >
                  Omzet/Hr Ini {renderSortIcon('currDailyGmv')}
                </button>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap bg-zinc-50">
                <button
                  type="button"
                  onClick={() => handleSort('gmvTrendPct')}
                  className="inline-flex items-center gap-1 hover:text-shopee-orange transition-colors cursor-pointer"
                >
                  Tren (%) {renderSortIcon('gmvTrendPct')}
                </button>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap bg-zinc-50">
                <button
                  type="button"
                  onClick={() => handleSort('currDailyQty')}
                  className="inline-flex items-center gap-1 hover:text-shopee-orange transition-colors cursor-pointer"
                >
                  Qty/Hr {renderSortIcon('currDailyQty')}
                </button>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap bg-zinc-50">
                <button
                  type="button"
                  onClick={() => handleSort('projGmv')}
                  className="inline-flex items-center gap-1 hover:text-shopee-orange transition-colors cursor-pointer"
                >
                  Proyeksi Bln Ini {renderSortIcon('projGmv')}
                </button>
              </th>
              <th className="py-3 px-4 min-w-[240px] bg-zinc-50">Status &amp; Rekomendasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-xs">
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-zinc-500 text-sm">
                  Tidak ditemukan produk yang sesuai dengan filter pencarian Anda.
                </td>
              </tr>
            ) : (
              pageItems.map((item) => {
                const trendText =
                  item.statusCode === 'NEW'
                    ? 'Baru'
                    : item.gmvTrendPct > 0
                      ? `+${item.gmvTrendPct.toFixed(1)}%`
                      : `${item.gmvTrendPct.toFixed(1)}%`;
                const trendColor =
                  item.statusCode === 'NEW'
                    ? 'text-sky-700'
                    : item.gmvTrendPct > 0
                      ? 'text-emerald-700'
                      : item.gmvTrendPct < 0
                        ? 'text-rose-700'
                        : 'text-zinc-600';

                return (
                  <tr key={item.id} className="hover:bg-zinc-50/90 transition-colors">
                    <td className="py-3 px-4 select-all">
                      <div
                        className="line-clamp-2 leading-snug"
                        title={`${item.id} - ${item.name}`}
                      >
                        <span className="font-mono text-[11px] font-medium text-shopee-orange">
                          {item.id}
                        </span>
                        <span className="text-zinc-300 mx-1.5">-</span>
                        <span className="font-medium text-zinc-900">{item.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-500 whitespace-nowrap">
                      {formatRupiah(item.lastGmv)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600 whitespace-nowrap">
                      {formatRupiah(item.lastDailyGmv)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600 whitespace-nowrap">
                      {formatRupiah(item.currGmv)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-shopee-orange whitespace-nowrap bg-shopee-light/40">
                      {formatRupiah(item.currDailyGmv)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${trendColor}`}
                    >
                      {trendText}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-zinc-900">
                        {item.currDailyQty.toFixed(1)}
                      </span>
                      <span className="text-zinc-400"> / {item.lastDailyQty.toFixed(1)}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-zinc-800 whitespace-nowrap">
                      {formatRupiah(item.projGmv)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        {renderStatusInline(item.statusCode, item.statusLabel)}
                        <p className="text-[11px] text-zinc-500 leading-snug">
                          {item.insightText}
                        </p>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="p-4 border-t border-zinc-200 bg-zinc-50/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
        <div className="tabular-nums">
          {filteredData.length > 0
            ? `Menampilkan ${startIdx + 1}–${Math.min(
                startIdx + ROWS_PER_PAGE,
                filteredData.length
              )} dari ${filteredData.length} produk`
            : 'Tidak ada data yang cocok'}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-md bg-white border border-zinc-200 hover:border-shopee-orange hover:text-shopee-orange disabled:opacity-40 disabled:cursor-not-allowed text-zinc-700 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Sebelumnya
          </button>
          <span className="px-2 font-semibold text-zinc-800 tabular-nums whitespace-nowrap">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-md bg-white border border-zinc-200 hover:border-shopee-orange hover:text-shopee-orange disabled:opacity-40 disabled:cursor-not-allowed text-zinc-700 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </section>
  );
}
