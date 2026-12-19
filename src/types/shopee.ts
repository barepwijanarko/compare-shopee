export type UserRole = 'admin' | 'manager' | 'analyst' | 'viewer';

export interface RolePermissions {
  label: string;
  description: string;
  canManageUsers: boolean;
  canSaveAnalysis: boolean;
  canEditOwnAnalysis: boolean;
  canDeleteOwnAnalysis: boolean;
  canViewAllTeamAnalyses: boolean;
  canManageAllAnalyses: boolean;
  canExportExcel: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  admin: {
    label: 'Admin',
    description: 'Akses penuh: analisa, kelola semua riwayat tim, serta tambah/ubah/nonaktifkan user & role.',
    canManageUsers: true,
    canSaveAnalysis: true,
    canEditOwnAnalysis: true,
    canDeleteOwnAnalysis: true,
    canViewAllTeamAnalyses: true,
    canManageAllAnalyses: true,
    canExportExcel: true,
  },
  manager: {
    label: 'Manajer',
    description: 'Dapat menjalankan analisa, menyimpan & ekspor Excel, serta melihat seluruh riwayat tim.',
    canManageUsers: false,
    canSaveAnalysis: true,
    canEditOwnAnalysis: true,
    canDeleteOwnAnalysis: true,
    canViewAllTeamAnalyses: true,
    canManageAllAnalyses: false,
    canExportExcel: true,
  },
  analyst: {
    label: 'Analis',
    description: 'Dapat menjalankan analisa, menyimpan ke cloud, ekspor Excel, dan mengelola riwayat milik sendiri.',
    canManageUsers: false,
    canSaveAnalysis: true,
    canEditOwnAnalysis: true,
    canDeleteOwnAnalysis: true,
    canViewAllTeamAnalyses: false,
    canManageAllAnalyses: false,
    canExportExcel: true,
  },
  viewer: {
    label: 'Viewer',
    description: 'Akses baca saja: melihat dashboard, grafik, dan riwayat analisa tim tanpa menyimpan atau menghapus.',
    canManageUsers: false,
    canSaveAnalysis: false,
    canEditOwnAnalysis: false,
    canDeleteOwnAnalysis: false,
    canViewAllTeamAnalyses: true,
    canManageAllAnalyses: false,
    canExportExcel: false,
  },
};

export const ALL_ROLES: UserRole[] = ['admin', 'manager', 'analyst', 'viewer'];

export type StatusCode =
  | 'ROCKET'
  | 'GROWING'
  | 'WARNING'
  | 'CRITICAL'
  | 'NEW'
  | 'DORMANT'
  | 'STABLE';

export type SortKey =
  | 'id'
  | 'name'
  | 'lastGmv'
  | 'lastDailyGmv'
  | 'currGmv'
  | 'currDailyGmv'
  | 'gmvTrendPct'
  | 'currDailyQty'
  | 'projGmv';

export type SortDir = 'asc' | 'desc';

export type RawRow = Record<string, unknown>;

export interface ColumnMap {
  id: string;
  name: string;
  varCode: string;
  varName: string;
  gmv: string;
  qty: string;
  orders: string;
  views: string;
  ctr: string;
}

export interface AnalyzedProduct {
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
  lastDailyGmv: number;
  currDailyGmv: number;
  lastDailyQty: number;
  currDailyQty: number;
  projGmv: number;
  projQty: number;
  gmvTrendPct: number;
  qtyTrendPct: number;
  statusCode: StatusCode;
  statusLabel: string;
  insightText: string;
}

export interface AnalysisSummary {
  lastMonthDays: number;
  currentMonthDays: number;
  targetCurrentMonthDays: number;
  totalLastGmv: number;
  totalCurrGmv: number;
  totalLastQty: number;
  totalCurrQty: number;
  lastDailyGmv: number;
  currDailyGmv: number;
  gmvDiffPct: number;
  projTotalGmv: number;
  lastDailyQty: number;
  currDailyQty: number;
  qtyDiffPct: number;
  countUp: number;
  countDown: number;
  countNew: number;
  totalSkus: number;
  topWinnerName: string;
  topWinnerGainPerDay: number;
  topLoserName: string;
  topLoserLossPerDay: number;
  paretoPct: number;
}

export interface UserProfile {
  uid: string;
  username: string;
  email: string;
  displayName: string;
  photoURL?: string;
  shopName?: string;
  role: UserRole;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMillis?: number;
}

export interface SavedAnalysisDoc extends AnalysisSummary {
  id: string;
  ownerId: string;
  title: string;
  shopName: string;
  notes: string;
  lastMonthFileName: string;
  currentMonthFileName: string;
  colMap: ColumnMap;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}
