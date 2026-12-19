import { useCallback, useState } from 'react';
import {
  AlertCircle,
  AlertOctagon,
  Award,
  CheckCircle2,
  Info,
  PieChart,
  Sliders,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { AnalysisTable } from './components/AnalysisTable';
import { useAuth } from './components/AuthContext';
import { HistoryView } from './components/HistoryView';
import { LoginPage } from './components/LoginPage';
import { MappingModal } from './components/MappingModal';
import { SaveAnalysisModal } from './components/SaveAnalysisModal';
import { TopBar, type ActiveTab } from './components/TopBar';
import { TrendCharts } from './components/TrendCharts';
import { UploadSection } from './components/UploadSection';
import { UserManagementView } from './components/UserManagementView';
import { loadAnalysisItems, saveAnalysisToCloud } from './lib/firestoreService';
import {
  analyzeShopeeData,
  autoDetectColumns,
  EMPTY_COL_MAP,
  exportAnalysisToExcel,
  formatRupiah,
  getDemoDataset,
  readSpreadsheetFile,
} from './lib/shopeeParser';
import type {
  AnalysisSummary,
  AnalyzedProduct,
  ColumnMap,
  RawRow,
  SavedAnalysisDoc,
  ToastItem,
} from './types/shopee';

export default function App() {
  const { user, profile, permissions, authReady } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('analyzer');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Raw spreadsheet state
  const [rawLastMonth, setRawLastMonth] = useState<RawRow[]>([]);
  const [rawCurrentMonth, setRawCurrentMonth] = useState<RawRow[]>([]);
  const [lastMonthFileName, setLastMonthFileName] = useState('');
  const [currentMonthFileName, setCurrentMonthFileName] = useState('');
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [colMap, setColMap] = useState<ColumnMap>(EMPTY_COL_MAP);

  // Day settings
  const [lastMonthDays, setLastMonthDays] = useState(30);
  const [currentMonthDays, setCurrentMonthDays] = useState(15);
  const [targetCurrentMonthDays, setTargetCurrentMonthDays] = useState(31);

  // Analysis output state
  const [analyzedItems, setAnalyzedItems] = useState<AnalyzedProduct[]>([]);
  const [summary, setSummary] = useState<AnalysisSummary | null>(null);
  const [loadedDocTitle, setLoadedDocTitle] = useState<string | null>(null);

  // Modals
  const [mappingOpen, setMappingOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);

  const notify = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const runAnalysis = useCallback(
    (
      lastRows: RawRow[],
      currRows: RawRow[],
      activeMap: ColumnMap,
      lDays: number,
      cDays: number,
      tDays: number
    ) => {
      if (lastRows.length === 0 || currRows.length === 0) {
        notify('Harap unggah kedua file (Bulan Lalu & Bulan Ini) terlebih dahulu.', 'warning');
        return;
      }

      if (!activeMap.id || !activeMap.gmv) {
        notify(
          'Kolom Kode Produk atau Total Penjualan belum terdeteksi. Silakan sesuaikan pemetaan kolom.',
          'error'
        );
        setMappingOpen(true);
        return;
      }

      const result = analyzeShopeeData({
        rawLastMonth: lastRows,
        rawCurrentMonth: currRows,
        colMap: activeMap,
        lastMonthDays: lDays,
        currentMonthDays: cDays,
        targetCurrentMonthDays: tDays,
      });

      setAnalyzedItems(result.items);
      setSummary(result.summary);
      setLoadedDocTitle(null);
      notify(`Analisa selesai. ${result.items.length} produk Shopee berhasil dibandingkan.`, 'success');
    },
    [notify]
  );

  const handleUploadFile = async (file: File, period: 'last' | 'current') => {
    try {
      const extracted = await readSpreadsheetFile(file);
      if (extracted.rows.length === 0) {
        notify('File kosong atau format tabel tidak terbaca.', 'error');
        return;
      }

      const mergedHeaders = Array.from(new Set([...detectedHeaders, ...extracted.headers]));
      const nextMap = autoDetectColumns(mergedHeaders);
      setDetectedHeaders(mergedHeaders);
      setColMap(nextMap);

      const nextLast = period === 'last' ? extracted.rows : rawLastMonth;
      const nextCurr = period === 'current' ? extracted.rows : rawCurrentMonth;

      if (period === 'last') {
        setRawLastMonth(extracted.rows);
        setLastMonthFileName(file.name);
        notify(`Data Bulan Lalu dimuat (${extracted.rows.length} baris).`, 'success');
      } else {
        setRawCurrentMonth(extracted.rows);
        setCurrentMonthFileName(file.name);
        notify(`Data Bulan Ini dimuat (${extracted.rows.length} baris).`, 'success');
      }

      if (nextLast.length > 0 && nextCurr.length > 0) {
        runAnalysis(
          nextLast,
          nextCurr,
          nextMap,
          lastMonthDays,
          currentMonthDays,
          targetCurrentMonthDays
        );
      }
    } catch (err) {
      console.error(err);
      notify(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file. Pastikan format .xlsx, .xls, atau .csv valid.',
        'error'
      );
    }
  };

  const handleLoadDemo = () => {
    const demo = getDemoDataset();
    setRawLastMonth(demo.rawLastMonth);
    setRawCurrentMonth(demo.rawCurrentMonth);
    setDetectedHeaders(demo.headers);
    setColMap(demo.colMap);
    setLastMonthDays(30);
    setCurrentMonthDays(15);
    setTargetCurrentMonthDays(31);
    setLastMonthFileName('Demo_Shopee_Bulan_Lalu.xlsx');
    setCurrentMonthFileName('Demo_Shopee_Bulan_Ini.xlsx');
    runAnalysis(demo.rawLastMonth, demo.rawCurrentMonth, demo.colMap, 30, 15, 31);
  };

  const handleReset = () => {
    setRawLastMonth([]);
    setRawCurrentMonth([]);
    setLastMonthFileName('');
    setCurrentMonthFileName('');
    setDetectedHeaders([]);
    setColMap(EMPTY_COL_MAP);
    setAnalyzedItems([]);
    setSummary(null);
    setLoadedDocTitle(null);
    notify('Data analisa telah direset.', 'info');
  };

  const handleApplyMapping = (nextMap: ColumnMap) => {
    setColMap(nextMap);
    setMappingOpen(false);
    if (rawLastMonth.length > 0 && rawCurrentMonth.length > 0) {
      runAnalysis(
        rawLastMonth,
        rawCurrentMonth,
        nextMap,
        lastMonthDays,
        currentMonthDays,
        targetCurrentMonthDays
      );
    }
  };

  const handleOpenSaveModal = () => {
    if (!summary || analyzedItems.length === 0) return;
    if (!permissions.canSaveAnalysis) {
      notify('Role Anda tidak memiliki izin untuk menyimpan analisa ke cloud.', 'warning');
      return;
    }
    setSaveModalOpen(true);
  };

  const handleSaveToCloud = async (payload: {
    title: string;
    shopName: string;
    notes: string;
  }) => {
    if (!user || !summary || analyzedItems.length === 0) return;
    setSavingCloud(true);
    try {
      await saveAnalysisToCloud({
        uid: user.uid,
        title: payload.title,
        shopName: payload.shopName,
        notes: payload.notes,
        lastMonthFileName,
        currentMonthFileName,
        summary,
        items: analyzedItems,
        colMap,
      });
      setSaveModalOpen(false);
      setLoadedDocTitle(payload.title);
      notify('Analisa berhasil disimpan ke Riwayat Cloud Firestore.', 'success');
    } catch (error) {
      notify(
        error instanceof Error ? error.message : 'Gagal menyimpan analisa ke Firestore.',
        'error'
      );
    } finally {
      setSavingCloud(false);
    }
  };

  const handleOpenSavedAnalysis = async (doc: SavedAnalysisDoc) => {
    if (!user) return;
    try {
      const items = await loadAnalysisItems(
        doc.id,
        doc.ownerId,
        permissions.canViewAllTeamAnalyses
      );
      setAnalyzedItems(items);
      setSummary({
        lastMonthDays: doc.lastMonthDays,
        currentMonthDays: doc.currentMonthDays,
        targetCurrentMonthDays: doc.targetCurrentMonthDays,
        totalLastGmv: doc.totalLastGmv,
        totalCurrGmv: doc.totalCurrGmv,
        totalLastQty: doc.totalLastQty,
        totalCurrQty: doc.totalCurrQty,
        lastDailyGmv: doc.lastDailyGmv,
        currDailyGmv: doc.currDailyGmv,
        gmvDiffPct: doc.gmvDiffPct,
        projTotalGmv: doc.projTotalGmv,
        lastDailyQty: doc.lastDailyQty,
        currDailyQty: doc.currDailyQty,
        qtyDiffPct: doc.qtyDiffPct,
        countUp: doc.countUp,
        countDown: doc.countDown,
        countNew: doc.countNew,
        totalSkus: doc.totalSkus,
        topWinnerName: doc.topWinnerName,
        topWinnerGainPerDay: doc.topWinnerGainPerDay,
        topLoserName: doc.topLoserName,
        topLoserLossPerDay: doc.topLoserLossPerDay,
        paretoPct: doc.paretoPct,
      });
      setColMap(doc.colMap);
      setLastMonthDays(doc.lastMonthDays);
      setCurrentMonthDays(doc.currentMonthDays);
      setTargetCurrentMonthDays(doc.targetCurrentMonthDays);
      setLastMonthFileName(doc.lastMonthFileName);
      setCurrentMonthFileName(doc.currentMonthFileName);
      setLoadedDocTitle(doc.title);
      setActiveTab('analyzer');
      notify(`Memuat analisa "${doc.title}" (${items.length} SKU).`, 'success');
    } catch (error) {
      notify(
        error instanceof Error ? error.message : 'Gagal memuat detail analisa.',
        'error'
      );
    }
  };

  // Gerbang Autentikasi Wajib: tunggu kesiapan auth terlebih dahulu
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F7F8] flex items-center justify-center p-6">
        <div className="text-sm text-zinc-500 font-medium">Memeriksa sesi akun...</div>
      </div>
    );
  }

  // User WAJIB login & terdaftar aktif di database sebelum masuk ke tools
  if (!user || !profile || !profile.isActive) {
    return <LoginPage />;
  }

  const defaultSaveTitle = `Analisa Shopee ${currentMonthDays}Hr vs ${lastMonthDays}Hr`;
  const effectiveTab: ActiveTab =
    activeTab === 'users' && !permissions.canManageUsers ? 'analyzer' : activeTab;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F8] text-zinc-900">
      <TopBar activeTab={effectiveTab} onTabChange={setActiveTab} />

      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {effectiveTab === 'users' ? (
          <UserManagementView onNotify={notify} />
        ) : effectiveTab === 'history' ? (
          <HistoryView
            onOpenAnalysis={(doc) => void handleOpenSavedAnalysis(doc)}
            onNotify={notify}
            onGoToAnalyzer={() => setActiveTab('analyzer')}
          />
        ) : (
          <>
            {/* Intro Heading */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 text-balance">
                  Komparasi Run-Rate Harian Shopee
                </h1>
                <p className="text-sm text-zinc-500 mt-1">
                  Bandingkan kecepatan penjualan harian bulan ini dengan periode penuh bulan lalu dan proyeksi tutup bulan.
                </p>
              </div>
              {loadedDocTitle && (
                <div className="text-xs text-zinc-500 whitespace-nowrap">
                  Tersimpan: <span className="font-semibold text-zinc-800">{loadedDocTitle}</span>
                </div>
              )}
            </div>

            {/* Steps 1–3 Upload Section */}
            <UploadSection
              lastMonthDays={lastMonthDays}
              currentMonthDays={currentMonthDays}
              targetCurrentMonthDays={targetCurrentMonthDays}
              lastMonthFileName={lastMonthFileName}
              currentMonthFileName={currentMonthFileName}
              lastMonthRowCount={rawLastMonth.length}
              currentMonthRowCount={rawCurrentMonth.length}
              hasDataReady={Boolean(lastMonthFileName || currentMonthFileName || summary)}
              onChangeLastMonthDays={setLastMonthDays}
              onChangeCurrentMonthDays={setCurrentMonthDays}
              onChangeTargetDays={setTargetCurrentMonthDays}
              onUploadFile={(file, period) => void handleUploadFile(file, period)}
              onAnalyze={() =>
                runAnalysis(
                  rawLastMonth,
                  rawCurrentMonth,
                  colMap,
                  lastMonthDays,
                  currentMonthDays,
                  targetCurrentMonthDays
                )
              }
              onLoadDemo={handleLoadDemo}
              onReset={handleReset}
            />

            {/* Auto Mapping Summary Strip */}
            {detectedHeaders.length > 0 && (
              <div className="bg-white border border-zinc-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Sliders className="w-4 h-4 text-shopee-orange shrink-0" />
                  <p className="text-xs text-zinc-600 truncate">
                    Pemetaan aktif: ID <strong className="text-zinc-900">{colMap.id || '?'}</strong>
                    <span className="mx-1.5 text-zinc-300">·</span>
                    Nama <strong className="text-zinc-900">{colMap.name || '?'}</strong>
                    <span className="mx-1.5 text-zinc-300">·</span>
                    Omzet <strong className="text-zinc-900">{colMap.gmv || '?'}</strong>
                    <span className="mx-1.5 text-zinc-300">·</span>
                    Qty <strong className="text-zinc-900">{colMap.qty || '-'}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMappingOpen(true)}
                  className="text-xs font-semibold text-shopee-orange hover:text-shopee-dark transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ubah Pemetaan Kolom
                </button>
              </div>
            )}

            {/* Analysis Results */}
            {summary && (
              <div className="space-y-6">
                {/* Executive KPI Strip */}
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-zinc-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-zinc-500">Penjualan Rata-rata / Hari</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1.5 tracking-tight">
                      {formatRupiah(summary.currDailyGmv)}
                    </p>
                    <p className="mt-2 text-xs flex items-center gap-1.5 tabular-nums">
                      <span
                        className={`inline-flex items-center gap-0.5 font-semibold ${
                          summary.gmvDiffPct >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {summary.gmvDiffPct >= 0 ? (
                          <TrendingUp className="w-3.5 h-3.5" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5" />
                        )}
                        {summary.gmvDiffPct >= 0 ? '+' : ''}
                        {summary.gmvDiffPct.toFixed(1)}%
                      </span>
                      <span className="text-zinc-400">·</span>
                      <span className="text-zinc-500">
                        vs {formatRupiah(summary.lastDailyGmv)}/hr
                      </span>
                    </p>
                  </div>

                  <div className="bg-white border border-zinc-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-zinc-500">
                      Proyeksi Omzet ({summary.targetCurrentMonthDays} Hr)
                    </p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-shopee-orange mt-1.5 tracking-tight">
                      {formatRupiah(summary.projTotalGmv)}
                    </p>
                    <p className="mt-2 text-xs text-zinc-500 tabular-nums">
                      Aktual bln lalu: {formatRupiah(summary.totalLastGmv)}
                    </p>
                  </div>

                  <div className="bg-white border border-zinc-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-zinc-500">Produk Terjual / Hari</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1.5 tracking-tight">
                      {summary.currDailyQty.toFixed(1)} pcs
                    </p>
                    <p className="mt-2 text-xs flex items-center gap-1.5 tabular-nums">
                      <span
                        className={`inline-flex items-center gap-0.5 font-semibold ${
                          summary.qtyDiffPct >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {summary.qtyDiffPct >= 0 ? '+' : ''}
                        {summary.qtyDiffPct.toFixed(1)}%
                      </span>
                      <span className="text-zinc-400">·</span>
                      <span className="text-zinc-500">
                        vs {summary.lastDailyQty.toFixed(1)} pcs/hr
                      </span>
                    </p>
                  </div>

                  <div className="bg-white border border-zinc-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-zinc-500">Distribusi Tren SKU</p>
                    <div className="flex items-baseline gap-3 mt-1.5 tabular-nums">
                      <span>
                        <span className="text-2xl font-bold font-mono text-emerald-700">
                          {summary.countUp}
                        </span>{' '}
                        <span className="text-xs text-zinc-500">Naik</span>
                      </span>
                      <span className="text-zinc-200">/</span>
                      <span>
                        <span className="text-2xl font-bold font-mono text-rose-700">
                          {summary.countDown}
                        </span>{' '}
                        <span className="text-xs text-zinc-500">Turun</span>
                      </span>
                      <span className="text-zinc-200">/</span>
                      <span>
                        <span className="text-xl font-bold font-mono text-sky-700">
                          {summary.countNew}
                        </span>{' '}
                        <span className="text-xs text-zinc-500">Baru</span>
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-zinc-500 tabular-nums">
                      {summary.totalSkus} SKU induk ({summary.currentMonthDays} hr vs{' '}
                      {summary.lastMonthDays} hr)
                    </p>
                  </div>
                </section>

                {/* Strategic Insights 3-Column Row */}
                <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                      <Award className="w-4 h-4 shrink-0" />
                      Motor Pertumbuhan Utama
                    </div>
                    {summary.topWinnerGainPerDay > 0 ? (
                      <>
                        <p className="text-sm font-bold text-zinc-900 line-clamp-1">
                          {summary.topWinnerName}
                        </p>
                        <p className="text-xs text-zinc-600 leading-relaxed tabular-nums">
                          Menyumbang kenaikan pace tercepat{' '}
                          <span className="font-semibold text-emerald-700">
                            +{formatRupiah(summary.topWinnerGainPerDay)}/hari
                          </span>{' '}
                          dibanding bulan lalu. Prioritaskan stok dan budget iklan Shopee.
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-zinc-500 leading-relaxed">
                        Belum ada SKU dengan kenaikan run-rate signifikan. Fokus pada aktivasi promo kampanye Twin Date atau Payday Shopee.
                      </p>
                    )}
                  </div>

                  <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-rose-700">
                      <AlertOctagon className="w-4 h-4 shrink-0" />
                      Prioritas Perbaikan
                    </div>
                    {summary.topLoserLossPerDay > 0 ? (
                      <>
                        <p className="text-sm font-bold text-zinc-900 line-clamp-1">
                          {summary.topLoserName}
                        </p>
                        <p className="text-xs text-zinc-600 leading-relaxed tabular-nums">
                          Kehilangan kecepatan{' '}
                          <span className="font-semibold text-rose-700">
                            -{formatRupiah(summary.topLoserLossPerDay)}/hari
                          </span>
                          . Potensi selisih akhir bulan{' '}
                          {formatRupiah(summary.topLoserLossPerDay * summary.targetCurrentMonthDays)}.
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-zinc-500 leading-relaxed">
                        Seluruh SKU utama berhasil menjaga run-rate harian di atas rata-rata bulan sebelumnya.
                      </p>
                    )}
                  </div>

                  <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-shopee-orange">
                      <PieChart className="w-4 h-4 shrink-0" />
                      Konsentrasi Pareto Toko
                    </div>
                    <p className="text-sm font-bold text-zinc-900 tabular-nums">
                      Top 3 Produk = {summary.paretoPct.toFixed(1)}% Total Omzet
                    </p>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      {summary.paretoPct > 70
                        ? 'Ketergantungan tinggi pada 3 produk teratas. Pertimbangkan Kombo Hemat untuk meratakan penjualan.'
                        : 'Distribusi omzet cukup merata antar SKU. Pertahankan variasi katalog dan ketersediaan stok.'}
                    </p>
                  </div>
                </section>

                {/* Recharts Comparison Bar Chart */}
                <TrendCharts items={analyzedItems} />

                {/* Detailed Sortable Table */}
                <AnalysisTable
                  items={analyzedItems}
                  isLoadedFromCloud={Boolean(loadedDocTitle)}
                  canSave={permissions.canSaveAnalysis}
                  canExport={permissions.canExportExcel}
                  onOpenSaveModal={handleOpenSaveModal}
                  onExportExcel={(filtered) => {
                    if (filtered.length === 0) {
                      notify('Tidak ada data untuk diekspor.', 'warning');
                      return;
                    }
                    exportAnalysisToExcel(filtered, summary);
                    notify('File Excel Shopee berhasil diunduh.', 'success');
                  }}
                />
              </div>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-zinc-200 bg-white py-5 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
          <p>Shopee Product Trend Analyzer · Data Excel diproses di browser Anda.</p>
          <p>
            Created by <span className="font-semibold text-shopee-orange">Barep Wijanarko</span>
          </p>
        </div>
      </footer>

      {/* Modals */}
      <MappingModal
        open={mappingOpen}
        headers={detectedHeaders}
        colMap={colMap}
        onClose={() => setMappingOpen(false)}
        onApply={handleApplyMapping}
      />

      <SaveAnalysisModal
        open={saveModalOpen}
        defaultTitle={defaultSaveTitle}
        defaultShopName={profile?.shopName || ''}
        skuCount={analyzedItems.length}
        saving={savingCloud}
        onClose={() => setSaveModalOpen(false)}
        onSave={(payload) => void handleSaveToCloud(payload)}
      />

      {/* Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => {
          const border =
            toast.type === 'success'
              ? 'border-emerald-300'
              : toast.type === 'error'
                ? 'border-rose-300'
                : toast.type === 'warning'
                  ? 'border-amber-300'
                  : 'border-zinc-200';
          const Icon =
            toast.type === 'success'
              ? CheckCircle2
              : toast.type === 'error'
                ? AlertCircle
                : toast.type === 'warning'
                  ? AlertCircle
                  : Info;
          const iconColor =
            toast.type === 'success'
              ? 'text-emerald-600'
              : toast.type === 'error'
                ? 'text-rose-600'
                : toast.type === 'warning'
                  ? 'text-amber-600'
                  : 'text-shopee-orange';
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto bg-white border ${border} text-zinc-800 px-4 py-3 rounded-lg shadow-lg flex items-center gap-2.5 text-xs font-medium`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
              <span>{toast.message}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
