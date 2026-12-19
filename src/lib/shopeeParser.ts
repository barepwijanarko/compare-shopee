import * as XLSX from 'xlsx';
import type {
  AnalysisSummary,
  AnalyzedProduct,
  ColumnMap,
  RawRow,
  StatusCode,
} from '../types/shopee';

export const EMPTY_COL_MAP: ColumnMap = {
  id: '',
  name: '',
  varCode: '',
  varName: '',
  gmv: '',
  qty: '',
  orders: '',
  views: '',
  ctr: '',
};

export function formatRupiah(num: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatCompactRupiah(num: number): string {
  const value = Number.isFinite(num) ? num : 0;
  if (Math.abs(value) >= 1_000_000_000) {
    return `Rp ${(value / 1_000_000_000).toFixed(1)}M`;
  }
  if (Math.abs(value) >= 1_000_000) {
    return `Rp ${(value / 1_000_000).toFixed(1)}jt`;
  }
  if (Math.abs(value) >= 1_000) {
    return `Rp ${Math.round(value / 1_000)}rb`;
  }
  return `Rp ${Math.round(value)}`;
}

export function parseShopeeNumber(val: unknown): number {
  if (val === null || val === undefined || val === '' || val === '-') return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? Math.max(0, val) : 0;

  let str = String(val).trim();
  str = str.replace(/Rp|IDR|\s|%/gi, '');

  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(str)) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(str)) {
    str = str.replace(/,/g, '');
  } else {
    str = str.replace(',', '.');
  }

  const num = parseFloat(str);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

export function cleanProductId(val: unknown): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (str.endsWith('.0')) str = str.slice(0, -2);
  return str.slice(0, 80);
}

export function extractCleanProductName(
  row: RawRow,
  id: string,
  primaryNameCol: string
): string {
  let rawName = primaryNameCol ? String(row[primaryNameCol] ?? '').trim() : '';

  if (!rawName) {
    for (const [key, val] of Object.entries(row)) {
      const kLower = key.toLowerCase();
      if (
        kLower.includes('id') ||
        kLower.includes('kode') ||
        kLower.includes('sku') ||
        kLower.includes('status') ||
        kLower.includes('kategori')
      ) {
        continue;
      }
      const strVal = String(val ?? '').trim();
      if (strVal.length > 5 && Number.isNaN(Number(strVal.replace(/[.,RpIDR\s%-]/gi, '')))) {
        rawName = strVal;
        break;
      }
    }
  }

  if (!rawName) return '';

  const lines = rawName
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let cleaned = lines[0] || rawName;

  if (id && cleaned.startsWith(id)) {
    cleaned = cleaned.slice(id.length).replace(/^[\s\-–—:|]+/, '').trim();
  }

  if (!cleaned && lines.length > 1) {
    cleaned = lines[1];
  }

  return cleaned.slice(0, 250);
}

const MAX_SPREADSHEET_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv'];
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export async function readSpreadsheetFile(
  file: File
): Promise<{ headers: string[]; rows: RawRow[] }> {
  const lowerName = file.name.toLowerCase();
  if (!ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    throw new Error('Format file tidak didukung. Gunakan file .xlsx, .xls, atau .csv.');
  }
  if (file.size > MAX_SPREADSHEET_BYTES) {
    throw new Error('Ukuran file terlalu besar (maksimal 15 MB).');
  }

  const buffer = await file.arrayBuffer();
  const data = new Uint8Array(buffer);
  const workbook = XLSX.read(data, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { headers: [], rows: [] };
  }
  const worksheet = workbook.Sheets[firstSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' });
  if (!rawMatrix || rawMatrix.length === 0) {
    return { headers: [], rows: [] };
  }

  let headerRowIndex = 0;
  const keywords = [
    'kode produk',
    'id produk',
    'product id',
    'item id',
    'produk',
    'nama produk',
    'product',
    'product name',
    'total penjualan',
    'penjualan',
    'sales',
    'gmv',
    'produk terjual',
    'pesanan siap dikirim',
    'total pembeli',
    'pengunjung',
  ];

  for (let i = 0; i < Math.min(20, rawMatrix.length); i++) {
    const rowStr = (rawMatrix[i] || []).map((c) => String(c ?? '').toLowerCase()).join(' | ');
    let matchCount = 0;
    for (const kw of keywords) {
      if (rowStr.includes(kw)) matchCount++;
    }
    if (matchCount >= 2) {
      headerRowIndex = i;
      break;
    }
  }

  const headers = (rawMatrix[headerRowIndex] || [])
    .map((h) => String(h ?? '').trim())
    .filter((h) => h !== '' && !FORBIDDEN_KEYS.has(h));
  const rawRows = XLSX.utils.sheet_to_json<RawRow>(worksheet, {
    range: headerRowIndex,
    defval: '',
  });
  const rows = rawRows.map((raw) => {
    const clean: RawRow = {};
    for (const [k, v] of Object.entries(raw)) {
      if (!FORBIDDEN_KEYS.has(k)) {
        clean[k] = v;
      }
    }
    return clean;
  });

  return { headers, rows };
}

export function autoDetectColumns(headers: string[]): ColumnMap {
  const findCol = (patterns: string[], excludePatterns: string[] = []): string => {
    const isExcluded = (hLower: string) => excludePatterns.some((ex) => hLower.includes(ex));
    for (const p of patterns) {
      const exact = headers.find((h) => h.toLowerCase() === p && !isExcluded(h.toLowerCase()));
      if (exact) return exact;
    }
    for (const p of patterns) {
      const partial = headers.find(
        (h) => h.toLowerCase().includes(p) && !isExcluded(h.toLowerCase())
      );
      if (partial) return partial;
    }
    return '';
  };

  return {
    id: findCol(
      ['kode produk', 'id produk', 'product id', 'item id', 'sku induk'],
      ['nama', 'name', 'variasi', 'variation']
    ),
    varCode: findCol(
      ['kode variasi', 'variation id', 'id variasi', 'sku variasi'],
      ['nama', 'name']
    ),
    varName: findCol(['nama variasi', 'variation name', 'variasi', 'variation'], ['kode', 'id']),
    name: findCol(
      ['nama produk', 'product name', 'produk', 'product', 'informasi produk', 'judul produk'],
      [
        'id',
        'kode',
        'terjual',
        'dilihat',
        'diklik',
        'pengunjung',
        'pesanan',
        'konversi',
        'penjualan',
        'favorit',
        'keranjang',
        'status',
        'kategori',
        'variasi',
      ]
    ),
    gmv: findCol(
      [
        'total penjualan (idr)',
        'penjualan (pesanan siap dikirim) (idr)',
        'penjualan (pesanan dibuat) (idr)',
        'total penjualan',
        'penjualan (idr)',
        'sales (idr)',
        'gmv',
        'penjualan',
      ],
      ['per pembeli', 'per pesanan', 'rata-rata']
    ),
    qty: findCol(
      [
        'produk (pesanan siap dikirim)',
        'total produk terjual',
        'produk terjual',
        'produk (pesanan dibuat)',
        'jumlah terjual',
        'units sold',
        'items sold',
        'terjual',
      ],
      ['dilihat', 'diklik', 'favorit', 'keranjang']
    ),
    orders: findCol([
      'total pembeli (pesanan siap dikirim)',
      'pesanan (pesanan siap dikirim)',
      'total pembeli',
      'jumlah pesanan',
      'pesanan',
      'orders',
      'buyers',
    ]),
    views: findCol([
      'pengunjung produk (kunjungan)',
      'halaman produk dilihat',
      'pengunjung produk',
      'product visitors',
      'product page views',
      'tampilan halaman',
      'dilihat',
    ]),
    ctr: findCol([
      'tingkat konversi (pesanan siap dikirim)',
      'tingkat konversi',
      'conversion rate',
      'rasio klik',
      'ctr',
    ]),
  };
}

function isShopeeVariationRow(row: RawRow, colMap: ColumnMap): boolean {
  if (colMap.varCode) {
    const vCode = String(row[colMap.varCode] ?? '').trim();
    if (vCode !== '' && vCode !== '-' && vCode !== '0' && vCode.toLowerCase() !== 'tidak ada') {
      return true;
    }
  }
  if (colMap.varName) {
    const vName = String(row[colMap.varName] ?? '').trim();
    if (vName !== '' && vName !== '-' && vName.toLowerCase() !== 'tidak ada') {
      return true;
    }
  }
  return false;
}

export function analyzeShopeeData(params: {
  rawLastMonth: RawRow[];
  rawCurrentMonth: RawRow[];
  colMap: ColumnMap;
  lastMonthDays: number;
  currentMonthDays: number;
  targetCurrentMonthDays: number;
}): { items: AnalyzedProduct[]; summary: AnalysisSummary } {
  const { rawLastMonth, rawCurrentMonth, colMap, lastMonthDays, currentMonthDays, targetCurrentMonthDays } =
    params;

  interface AccItem {
    id: string;
    name: string;
    lastGmv: number;
    lastQty: number;
    lastOrders: number;
    lastViews: number;
    currGmv: number;
    currQty: number;
    currOrders: number;
    currViews: number;
  }

  const productMap = new Map<string, AccItem>();

  for (const row of rawLastMonth) {
    if (isShopeeVariationRow(row, colMap)) continue;
    const id = cleanProductId(row[colMap.id]);
    if (!id || id === '-' || id.toLowerCase() === 'total' || id.toLowerCase() === 'ringkasan') {
      continue;
    }

    const name = extractCleanProductName(row, id, colMap.name);
    const gmv = parseShopeeNumber(row[colMap.gmv]);
    const qty = colMap.qty ? parseShopeeNumber(row[colMap.qty]) : 0;
    const orders = colMap.orders ? parseShopeeNumber(row[colMap.orders]) : 0;
    const views = colMap.views ? parseShopeeNumber(row[colMap.views]) : 0;

    if (!productMap.has(id)) {
      productMap.set(id, {
        id,
        name: name || `Produk ${id}`,
        lastGmv: gmv,
        lastQty: qty,
        lastOrders: orders,
        lastViews: views,
        currGmv: 0,
        currQty: 0,
        currOrders: 0,
        currViews: 0,
      });
    } else {
      const item = productMap.get(id)!;
      if (name && (!item.name || item.name.startsWith('Produk '))) item.name = name;
      if (item.lastGmv === 0 && gmv > 0) {
        item.lastGmv = gmv;
        item.lastQty = qty;
        item.lastOrders = orders;
        item.lastViews = views;
      }
    }
  }

  for (const row of rawCurrentMonth) {
    if (isShopeeVariationRow(row, colMap)) continue;
    const id = cleanProductId(row[colMap.id]);
    if (!id || id === '-' || id.toLowerCase() === 'total' || id.toLowerCase() === 'ringkasan') {
      continue;
    }

    const name = extractCleanProductName(row, id, colMap.name);
    const gmv = parseShopeeNumber(row[colMap.gmv]);
    const qty = colMap.qty ? parseShopeeNumber(row[colMap.qty]) : 0;
    const orders = colMap.orders ? parseShopeeNumber(row[colMap.orders]) : 0;
    const views = colMap.views ? parseShopeeNumber(row[colMap.views]) : 0;

    if (!productMap.has(id)) {
      productMap.set(id, {
        id,
        name: name || `Produk ${id}`,
        lastGmv: 0,
        lastQty: 0,
        lastOrders: 0,
        lastViews: 0,
        currGmv: gmv,
        currQty: qty,
        currOrders: orders,
        currViews: views,
      });
    } else {
      const item = productMap.get(id)!;
      if (name) item.name = name;
      if (item.currGmv === 0 && gmv > 0) {
        item.currGmv = gmv;
        item.currQty = qty;
        item.currOrders = orders;
        item.currViews = views;
      }
    }
  }

  const items: AnalyzedProduct[] = [];
  let totalLastGmv = 0;
  let totalCurrGmv = 0;
  let totalLastQty = 0;
  let totalCurrQty = 0;
  let countUp = 0;
  let countDown = 0;
  let countNew = 0;

  productMap.forEach((item) => {
    totalLastGmv += item.lastGmv;
    totalCurrGmv += item.currGmv;
    totalLastQty += item.lastQty;
    totalCurrQty += item.currQty;

    const lastDailyGmv = item.lastGmv / lastMonthDays;
    const currDailyGmv = item.currGmv / currentMonthDays;
    const lastDailyQty = item.lastQty / lastMonthDays;
    const currDailyQty = item.currQty / currentMonthDays;

    const projGmv = currDailyGmv * targetCurrentMonthDays;
    const projQty = currDailyQty * targetCurrentMonthDays;

    let gmvTrendPct = 0;
    if (lastDailyGmv > 0) {
      gmvTrendPct = ((currDailyGmv - lastDailyGmv) / lastDailyGmv) * 100;
    } else if (currDailyGmv > 0) {
      gmvTrendPct = 100;
    }

    let qtyTrendPct = 0;
    if (lastDailyQty > 0) {
      qtyTrendPct = ((currDailyQty - lastDailyQty) / lastDailyQty) * 100;
    } else if (currDailyQty > 0) {
      qtyTrendPct = 100;
    }

    let statusCode: StatusCode = 'STABLE';
    let statusLabel = 'Stabil';
    let insightText = '';

    if (item.lastGmv === 0 && item.currGmv > 0) {
      statusCode = 'NEW';
      statusLabel = 'Produk Baru';
      countNew++;
      insightText = `Traksi baru menghasilkan ${formatRupiah(
        currDailyGmv
      )}/hari. Dorong dengan Iklan Pencarian Shopee & Shopee Live untuk scale-up.`;
    } else if (item.lastGmv > 0 && item.currGmv === 0) {
      statusCode = 'DORMANT';
      statusLabel = 'Nol Penjualan';
      countDown++;
      insightText = `Berhenti terjual (bulan lalu ${formatRupiah(
        lastDailyGmv
      )}/hr). Cek stok habis, produk nonaktif, atau harga kalah saing.`;
    } else if (gmvTrendPct > 20) {
      statusCode = 'ROCKET';
      statusLabel = 'Melonjak';
      countUp++;
      if (item.currQty > 0 && qtyTrendPct < gmvTrendPct - 15) {
        insightText = `Run-rate omzet naik +${gmvTrendPct.toFixed(
          1
        )}% didorong kenaikan nilai keranjang (AOV/Bundling). Pertahankan momentum promo & iklan.`;
      } else {
        insightText = `Kecepatan penjualan naik +${gmvTrendPct.toFixed(
          1
        )}%/hari. Pastikan stok & variasi utama aman hingga akhir bulan.`;
      }
    } else if (gmvTrendPct >= 0) {
      statusCode = 'GROWING';
      statusLabel = 'Tumbuh';
      countUp++;
      insightText = `Tren positif (+${gmvTrendPct.toFixed(
        1
      )}%/hari). Bisa didorong dengan Voucher Ikuti Toko, Paket Diskon, atau Shopee Video.`;
    } else if (gmvTrendPct >= -20) {
      statusCode = 'WARNING';
      statusLabel = 'Melambat';
      countDown++;
      insightText = `Pace harian turun ${gmvTrendPct.toFixed(
        1
      )}%. Evaluasi ROAS Iklan Shopee, segarkan foto utama, atau ikutkan Flash Sale Toko.`;
    } else {
      statusCode = 'CRITICAL';
      statusLabel = 'Anjlok';
      countDown++;
      if (
        item.lastViews > 0 &&
        item.currViews > 0 &&
        item.currViews / currentMonthDays < (item.lastViews / lastMonthDays) * 0.7
      ) {
        insightText = `Turun drastis ${gmvTrendPct.toFixed(
          1
        )}% karena pengunjung turun. Optimasi kata kunci judul, thumbnail, dan bid Iklan Shopee.`;
      } else {
        insightText = `Penurunan tajam ${gmvTrendPct.toFixed(
          1
        )}%/hari. Audit rating/ulasan terbaru, harga kompetitor, dan tingkat konversi halaman.`;
      }
    }

    items.push({
      ...item,
      lastDailyGmv,
      currDailyGmv,
      lastDailyQty,
      currDailyQty,
      projGmv,
      projQty,
      gmvTrendPct,
      qtyTrendPct,
      statusCode,
      statusLabel,
      insightText: insightText.slice(0, 500),
    });
  });

  const lastDailyGmv = totalLastGmv / lastMonthDays;
  const currDailyGmv = totalCurrGmv / currentMonthDays;
  const gmvDiffPct = lastDailyGmv > 0 ? ((currDailyGmv - lastDailyGmv) / lastDailyGmv) * 100 : 0;
  const projTotalGmv = currDailyGmv * targetCurrentMonthDays;

  const lastDailyQty = totalLastQty / lastMonthDays;
  const currDailyQty = totalCurrQty / currentMonthDays;
  const qtyDiffPct = lastDailyQty > 0 ? ((currDailyQty - lastDailyQty) / lastDailyQty) * 100 : 0;

  const sortedByGain = [...items].sort(
    (a, b) => b.currDailyGmv - b.lastDailyGmv - (a.currDailyGmv - a.lastDailyGmv)
  );
  const topWinner = sortedByGain[0];
  const topWinnerGainPerDay =
    topWinner && topWinner.currDailyGmv - topWinner.lastDailyGmv > 0
      ? topWinner.currDailyGmv - topWinner.lastDailyGmv
      : 0;

  const sortedByLoss = [...items].sort(
    (a, b) => a.currDailyGmv - a.lastDailyGmv - (b.currDailyGmv - b.lastDailyGmv)
  );
  const topLoser = sortedByLoss[0];
  const topLoserLossPerDay =
    topLoser && topLoser.currDailyGmv - topLoser.lastDailyGmv < 0
      ? Math.abs(topLoser.currDailyGmv - topLoser.lastDailyGmv)
      : 0;

  const sortedByCurr = [...items].sort((a, b) => b.currGmv - a.currGmv);
  const top3Gmv = sortedByCurr.slice(0, 3).reduce((acc, i) => acc + i.currGmv, 0);
  const paretoPct = totalCurrGmv > 0 ? Math.min(100, (top3Gmv / totalCurrGmv) * 100) : 0;

  return {
    items,
    summary: {
      lastMonthDays,
      currentMonthDays,
      targetCurrentMonthDays,
      totalLastGmv,
      totalCurrGmv,
      totalLastQty,
      totalCurrQty,
      lastDailyGmv,
      currDailyGmv,
      gmvDiffPct,
      projTotalGmv,
      lastDailyQty,
      currDailyQty,
      qtyDiffPct,
      countUp,
      countDown,
      countNew,
      totalSkus: items.length,
      topWinnerName: topWinnerGainPerDay > 0 ? topWinner.name.slice(0, 250) : '',
      topWinnerGainPerDay,
      topLoserName: topLoserLossPerDay > 0 ? topLoser.name.slice(0, 250) : '',
      topLoserLossPerDay,
      paretoPct,
    },
  };
}

export function exportAnalysisToExcel(
  rows: AnalyzedProduct[],
  summary: AnalysisSummary
): void {
  const { lastMonthDays, currentMonthDays, targetCurrentMonthDays } = summary;
  const excelRows = rows.map((item) => ({
    'ID Produk - Nama Produk': `${item.id} - ${item.name}`,
    'Status Tren': item.statusLabel,
    [`Omzet Bulan Lalu (${lastMonthDays} Hr)`]: Math.round(item.lastGmv),
    'Rata-rata Omzet/Hari (Bln Lalu)': Math.round(item.lastDailyGmv),
    [`Omzet Bulan Ini (${currentMonthDays} Hr)`]: Math.round(item.currGmv),
    'Rata-rata Omzet/Hari (Bln Ini)': Math.round(item.currDailyGmv),
    'Selisih Omzet/Hari (Rp)': Math.round(item.currDailyGmv - item.lastDailyGmv),
    'Pertumbuhan Tren Harian (%)': Number(item.gmvTrendPct.toFixed(2)),
    [`Proyeksi Omzet Akhir Bulan (${targetCurrentMonthDays} Hr)`]: Math.round(item.projGmv),
    'Terjual Bulan Lalu (Qty)': item.lastQty,
    'Terjual/Hari (Bln Lalu)': Number(item.lastDailyQty.toFixed(2)),
    'Terjual Bulan Ini (Qty)': item.currQty,
    'Terjual/Hari (Bln Ini)': Number(item.currDailyQty.toFixed(2)),
    'Pertumbuhan Qty Harian (%)': Number(item.qtyTrendPct.toFixed(2)),
    'Insight & Rekomendasi Aksi': item.insightText,
  }));

  const worksheet = XLSX.utils.json_to_sheet(excelRows);
  worksheet['!cols'] = [
    { wch: 62 },
    { wch: 16 },
    { wch: 22 },
    { wch: 24 },
    { wch: 22 },
    { wch: 24 },
    { wch: 22 },
    { wch: 20 },
    { wch: 26 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 58 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Analisa Tren Shopee');

  const todayStr = new Date().toISOString().slice(0, 10);
  const filename = `Analisa_Tren_Shopee_${currentMonthDays}Hr_vs_${lastMonthDays}Hr_${todayStr}_by_BarepWijanarko.xlsx`;
  XLSX.writeFile(workbook, filename);
}

export function getDemoDataset(): {
  rawLastMonth: RawRow[];
  rawCurrentMonth: RawRow[];
  headers: string[];
  colMap: ColumnMap;
} {
  const rawLastMonth: RawRow[] = [
    {
      'Kode Produk': '24891029384',
      Produk: 'Sepatu Loafers Pria Formal Kulit Sintetis Glossy Hitam',
      'Total Penjualan (IDR)': 'Rp 48.000.000',
      'Produk (Pesanan Siap Dikirim)': 320,
      'Pengunjung Produk (Kunjungan)': 18500,
    },
    {
      'Kode Produk': '24891029385',
      Produk: 'Sneakers Casual Pria Putih Breathable Anti Slip',
      'Total Penjualan (IDR)': 'Rp 66.000.000',
      'Produk (Pesanan Siap Dikirim)': 440,
      'Pengunjung Produk (Kunjungan)': 25400,
    },
    {
      'Kode Produk': '24891029386',
      Produk: 'Sandal Slide Pria Empuk Phylon Premium Daily',
      'Total Penjualan (IDR)': 'Rp 24.000.000',
      'Produk (Pesanan Siap Dikirim)': 480,
      'Pengunjung Produk (Kunjungan)': 16200,
    },
    {
      'Kode Produk': '24891029387',
      Produk: 'Sepatu Pantofel Kerja Pria Tali Kulit Asli',
      'Total Penjualan (IDR)': 'Rp 39.000.000',
      'Produk (Pesanan Siap Dikirim)': 195,
      'Pengunjung Produk (Kunjungan)': 12800,
    },
    {
      'Kode Produk': '24891029388',
      Produk: 'Kaos Kaki Invisible Hidden Socks Katun Pria (3 Pasang)',
      'Total Penjualan (IDR)': 'Rp 15.000.000',
      'Produk (Pesanan Siap Dikirim)': 500,
      'Pengunjung Produk (Kunjungan)': 11000,
    },
  ];

  const rawCurrentMonth: RawRow[] = [
    {
      'Kode Produk': '24891029384',
      Produk: 'Sepatu Loafers Pria Formal Kulit Sintetis Glossy Hitam',
      'Total Penjualan (IDR)': 'Rp 33.600.000',
      'Produk (Pesanan Siap Dikirim)': 224,
      'Pengunjung Produk (Kunjungan)': 13200,
    },
    {
      'Kode Produk': '24891029385',
      Produk: 'Sneakers Casual Pria Putih Breathable Anti Slip',
      'Total Penjualan (IDR)': 'Rp 21.000.000',
      'Produk (Pesanan Siap Dikirim)': 140,
      'Pengunjung Produk (Kunjungan)': 8100,
    },
    {
      'Kode Produk': '24891029386',
      Produk: 'Sandal Slide Pria Empuk Phylon Premium Daily',
      'Total Penjualan (IDR)': 'Rp 13.500.000',
      'Produk (Pesanan Siap Dikirim)': 270,
      'Pengunjung Produk (Kunjungan)': 9100,
    },
    {
      'Kode Produk': '24891029387',
      Produk: 'Sepatu Pantofel Kerja Pria Tali Kulit Asli',
      'Total Penjualan (IDR)': 'Rp 17.550.000',
      'Produk (Pesanan Siap Dikirim)': 88,
      'Pengunjung Produk (Kunjungan)': 5900,
    },
    {
      'Kode Produk': '24891029388',
      Produk: 'Kaos Kaki Invisible Hidden Socks Katun Pria (3 Pasang)',
      'Total Penjualan (IDR)': 'Rp 0',
      'Produk (Pesanan Siap Dikirim)': 0,
      'Pengunjung Produk (Kunjungan)': 320,
    },
    {
      'Kode Produk': '24891029399',
      Produk: 'Paket Kombo Sepatu Loafers + Kaos Kaki Invisible',
      'Total Penjualan (IDR)': 'Rp 25.500.000',
      'Produk (Pesanan Siap Dikirim)': 150,
      'Pengunjung Produk (Kunjungan)': 7400,
    },
  ];

  const headers = [
    'Kode Produk',
    'Produk',
    'Total Penjualan (IDR)',
    'Produk (Pesanan Siap Dikirim)',
    'Pengunjung Produk (Kunjungan)',
  ];

  return {
    rawLastMonth,
    rawCurrentMonth,
    headers,
    colMap: autoDetectColumns(headers),
  };
}
