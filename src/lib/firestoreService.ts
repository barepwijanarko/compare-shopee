import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AnalysisSummary,
  AnalyzedProduct,
  ColumnMap,
  SavedAnalysisDoc,
  UserProfile,
  UserRole,
} from '../types/shopee';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  createUserInSecondaryAuth,
  db,
  handleFirestoreError,
  normalizeUsername,
  OperationType,
} from './firebase';

function sanitizeColMap(colMap: ColumnMap): ColumnMap {
  return {
    id: (colMap.id || '').slice(0, 120),
    name: (colMap.name || '').slice(0, 120),
    varCode: (colMap.varCode || '').slice(0, 120),
    varName: (colMap.varName || '').slice(0, 120),
    gmv: (colMap.gmv || '').slice(0, 120),
    qty: (colMap.qty || '').slice(0, 120),
    orders: (colMap.orders || '').slice(0, 120),
    views: (colMap.views || '').slice(0, 120),
    ctr: (colMap.ctr || '').slice(0, 120),
  };
}

function toSafeFinite(val: number): number {
  return Number.isFinite(val) ? val : 0;
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  return Date.now();
}

function safeDocId(prefix: string, raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'item';
  return `${prefix}_${cleaned}`.slice(0, 120);
}

function mapUserDoc(d: { id: string; data: () => Record<string, unknown> }): UserProfile {
  const data = d.data();
  const rawRole = String(data.role || 'viewer');
  const validRole: UserRole =
    rawRole === 'admin' || rawRole === 'manager' || rawRole === 'analyst' || rawRole === 'viewer'
      ? rawRole
      : 'viewer';

  return {
    uid: String(data.uid || d.id),
    username: String(data.username || ''),
    email: String(data.email || ''),
    displayName: String(data.displayName || ''),
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
    shopName: typeof data.shopName === 'string' ? data.shopName : '',
    role: validRole,
    isActive: Boolean(data.isActive),
    createdAtMillis: toMillis(data.createdAt),
  };
}

/**
 * Mengambil profil user terdaftar di Firestore.
 * Hanya akun initial Admin (terverifikasi Google) yang boleh dibuat otomatis pada login pertama.
 * User biasa yang belum didaftarkan Admin akan mengembalikan null sehingga akses ditolak.
 */
export async function resolveRegisteredUserProfile(user: User): Promise<UserProfile | null> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapUserDoc({ id: snap.id, data: () => snap.data() as Record<string, unknown> });
    }

    const isInitialAdmin =
      user.emailVerified &&
      (user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    if (!isInitialAdmin) {
      return null;
    }

    const displayName = (user.displayName || 'Admin Utama').slice(0, 120);
    const adminPayload = {
      uid: user.uid,
      username: 'admin',
      email: (user.email || '').slice(0, 254),
      displayName,
      photoURL: (user.photoURL || '').slice(0, 500),
      shopName: '',
      role: 'admin' as const,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, adminPayload);
    return {
      uid: user.uid,
      username: 'admin',
      email: adminPayload.email,
      displayName,
      photoURL: adminPayload.photoURL,
      shopName: '',
      role: 'admin',
      isActive: true,
      createdAtMillis: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateUserShopName(uid: string, shopName: string): Promise<string> {
  const safeName = shopName.trim().slice(0, 100);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      shopName: safeName,
      updatedAt: serverTimestamp(),
    });
    return safeName;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Admin User & Role Management ----
export async function listAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapUserDoc({ id: d.id, data: () => d.data() as Record<string, unknown> }))
      .sort((a, b) => (b.createdAtMillis || 0) - (a.createdAtMillis || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createManagedUser(params: {
  username: string;
  password: string;
  displayName: string;
  shopName: string;
  role: UserRole;
  isActive: boolean;
}): Promise<UserProfile> {
  const normalized = normalizeUsername(params.username);
  // 1. Daftarkan ke Firebase Auth menggunakan secondary app terisolasi (sesi Admin tetap aktif)
  const { uid, email } = await createUserInSecondaryAuth(normalized, params.password);

  // 2. Simpan sekaligus aktifkan dokumen user di Firestore menggunakan sesi Admin
  const path = `users/${uid}`;
  const displayName = (params.displayName.trim() || normalized).slice(0, 120);
  const shopName = params.shopName.trim().slice(0, 100);
  const payload = {
    uid,
    username: normalized,
    email,
    displayName,
    photoURL: '',
    shopName,
    role: params.role,
    isActive: params.isActive,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), payload);
    return {
      uid,
      username: normalized,
      email,
      displayName,
      photoURL: '',
      shopName,
      role: params.role,
      isActive: params.isActive,
      createdAtMillis: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateManagedUser(
  uid: string,
  updates: {
    displayName: string;
    shopName: string;
    role: UserRole;
    isActive: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, 120),
      shopName: updates.shopName.trim().slice(0, 100),
      role: updates.role,
      isActive: updates.isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteManagedUser(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Analyses CRUD ----
export async function saveAnalysisToCloud(params: {
  uid: string;
  title: string;
  shopName: string;
  notes: string;
  lastMonthFileName: string;
  currentMonthFileName: string;
  summary: AnalysisSummary;
  items: AnalyzedProduct[];
  colMap: ColumnMap;
}): Promise<string> {
  const { uid, summary, items, colMap } = params;
  const parentRef = doc(collection(db, 'analyses'));
  const analysisId = parentRef.id;
  const safeTitle = (params.title.trim() || 'Analisa Tren Shopee').slice(0, 120);
  const safeShopName = params.shopName.trim().slice(0, 100);
  const safeNotes = params.notes.trim().slice(0, 500);
  const safeLastFile = params.lastMonthFileName.trim().slice(0, 180);
  const safeCurrFile = params.currentMonthFileName.trim().slice(0, 180);

  const sortedItems = [...items].sort((a, b) => b.currDailyGmv - a.currDailyGmv).slice(0, 500);

  const parentPayload = {
    ownerId: uid,
    title: safeTitle,
    shopName: safeShopName,
    notes: safeNotes,
    lastMonthFileName: safeLastFile,
    currentMonthFileName: safeCurrFile,
    lastMonthDays: Math.min(31, Math.max(28, Math.round(summary.lastMonthDays))),
    currentMonthDays: Math.min(31, Math.max(1, Math.round(summary.currentMonthDays))),
    targetCurrentMonthDays: Math.min(
      31,
      Math.max(28, Math.round(summary.targetCurrentMonthDays))
    ),
    totalLastGmv: Math.max(0, toSafeFinite(summary.totalLastGmv)),
    totalCurrGmv: Math.max(0, toSafeFinite(summary.totalCurrGmv)),
    totalLastQty: Math.max(0, toSafeFinite(summary.totalLastQty)),
    totalCurrQty: Math.max(0, toSafeFinite(summary.totalCurrQty)),
    lastDailyGmv: Math.max(0, toSafeFinite(summary.lastDailyGmv)),
    currDailyGmv: Math.max(0, toSafeFinite(summary.currDailyGmv)),
    gmvDiffPct: toSafeFinite(summary.gmvDiffPct),
    projTotalGmv: Math.max(0, toSafeFinite(summary.projTotalGmv)),
    lastDailyQty: Math.max(0, toSafeFinite(summary.lastDailyQty)),
    currDailyQty: Math.max(0, toSafeFinite(summary.currDailyQty)),
    qtyDiffPct: toSafeFinite(summary.qtyDiffPct),
    countUp: Math.max(0, Math.round(summary.countUp)),
    countDown: Math.max(0, Math.round(summary.countDown)),
    countNew: Math.max(0, Math.round(summary.countNew)),
    totalSkus: Math.min(5000, Math.max(0, Math.round(sortedItems.length))),
    topWinnerName: (summary.topWinnerName || '').slice(0, 250),
    topWinnerGainPerDay: toSafeFinite(summary.topWinnerGainPerDay),
    topLoserName: (summary.topLoserName || '').slice(0, 250),
    topLoserLossPerDay: toSafeFinite(summary.topLoserLossPerDay),
    paretoPct: Math.min(100, Math.max(0, toSafeFinite(summary.paretoPct))),
    colMap: sanitizeColMap(colMap),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const firstChunk = sortedItems.slice(0, 400);
    const firstBatch = writeBatch(db);
    firstBatch.set(parentRef, parentPayload);

    firstChunk.forEach((item, index) => {
      const itemId = safeDocId(`sku_${index}`, item.id);
      const itemRef = doc(db, 'analyses', analysisId, 'items', itemId);
      firstBatch.set(itemRef, {
        ownerId: uid,
        productId: (item.id || `SKU_${index}`).slice(0, 80),
        name: (item.name || `Produk ${item.id}`).slice(0, 250),
        lastGmv: Math.max(0, toSafeFinite(item.lastGmv)),
        lastQty: Math.max(0, toSafeFinite(item.lastQty)),
        lastOrders: Math.max(0, toSafeFinite(item.lastOrders)),
        lastViews: Math.max(0, toSafeFinite(item.lastViews)),
        currGmv: Math.max(0, toSafeFinite(item.currGmv)),
        currQty: Math.max(0, toSafeFinite(item.currQty)),
        currOrders: Math.max(0, toSafeFinite(item.currOrders)),
        currViews: Math.max(0, toSafeFinite(item.currViews)),
        lastDailyGmv: Math.max(0, toSafeFinite(item.lastDailyGmv)),
        currDailyGmv: Math.max(0, toSafeFinite(item.currDailyGmv)),
        lastDailyQty: Math.max(0, toSafeFinite(item.lastDailyQty)),
        currDailyQty: Math.max(0, toSafeFinite(item.currDailyQty)),
        projGmv: Math.max(0, toSafeFinite(item.projGmv)),
        projQty: Math.max(0, toSafeFinite(item.projQty)),
        gmvTrendPct: toSafeFinite(item.gmvTrendPct),
        qtyTrendPct: toSafeFinite(item.qtyTrendPct),
        statusCode: item.statusCode,
        statusLabel: (item.statusLabel || '').slice(0, 60),
        insightText: (item.insightText || '').slice(0, 500),
        sortOrder: index,
      });
    });

    await firstBatch.commit();

    for (let offset = 400; offset < sortedItems.length; offset += 400) {
      const chunk = sortedItems.slice(offset, offset + 400);
      const batch = writeBatch(db);
      chunk.forEach((item, idx) => {
        const globalIndex = offset + idx;
        const itemId = safeDocId(`sku_${globalIndex}`, item.id);
        const itemRef = doc(db, 'analyses', analysisId, 'items', itemId);
        batch.set(itemRef, {
          ownerId: uid,
          productId: (item.id || `SKU_${globalIndex}`).slice(0, 80),
          name: (item.name || `Produk ${item.id}`).slice(0, 250),
          lastGmv: Math.max(0, toSafeFinite(item.lastGmv)),
          lastQty: Math.max(0, toSafeFinite(item.lastQty)),
          lastOrders: Math.max(0, toSafeFinite(item.lastOrders)),
          lastViews: Math.max(0, toSafeFinite(item.lastViews)),
          currGmv: Math.max(0, toSafeFinite(item.currGmv)),
          currQty: Math.max(0, toSafeFinite(item.currQty)),
          currOrders: Math.max(0, toSafeFinite(item.currOrders)),
          currViews: Math.max(0, toSafeFinite(item.currViews)),
          lastDailyGmv: Math.max(0, toSafeFinite(item.lastDailyGmv)),
          currDailyGmv: Math.max(0, toSafeFinite(item.currDailyGmv)),
          lastDailyQty: Math.max(0, toSafeFinite(item.lastDailyQty)),
          currDailyQty: Math.max(0, toSafeFinite(item.currDailyQty)),
          projGmv: Math.max(0, toSafeFinite(item.projGmv)),
          projQty: Math.max(0, toSafeFinite(item.projQty)),
          gmvTrendPct: toSafeFinite(item.gmvTrendPct),
          qtyTrendPct: toSafeFinite(item.qtyTrendPct),
          statusCode: item.statusCode,
          statusLabel: (item.statusLabel || '').slice(0, 60),
          insightText: (item.insightText || '').slice(0, 500),
          sortOrder: globalIndex,
        });
      });
      await batch.commit();
    }

    return analysisId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `analyses/${analysisId}`);
  }
}

export async function listAnalyses(
  uid: string,
  includeAllTeam = false
): Promise<SavedAnalysisDoc[]> {
  const path = 'analyses';
  const mapDoc = (d: { id: string; data: () => Record<string, unknown> }): SavedAnalysisDoc => {
    const data = d.data();
    return {
      id: d.id,
      ownerId: String(data.ownerId || ''),
      title: String(data.title || 'Tanpa Judul'),
      shopName: String(data.shopName || ''),
      notes: String(data.notes || ''),
      lastMonthFileName: String(data.lastMonthFileName || ''),
      currentMonthFileName: String(data.currentMonthFileName || ''),
      lastMonthDays: Number(data.lastMonthDays || 30),
      currentMonthDays: Number(data.currentMonthDays || 15),
      targetCurrentMonthDays: Number(data.targetCurrentMonthDays || 30),
      totalLastGmv: Number(data.totalLastGmv || 0),
      totalCurrGmv: Number(data.totalCurrGmv || 0),
      totalLastQty: Number(data.totalLastQty || 0),
      totalCurrQty: Number(data.totalCurrQty || 0),
      lastDailyGmv: Number(data.lastDailyGmv || 0),
      currDailyGmv: Number(data.currDailyGmv || 0),
      gmvDiffPct: Number(data.gmvDiffPct || 0),
      projTotalGmv: Number(data.projTotalGmv || 0),
      lastDailyQty: Number(data.lastDailyQty || 0),
      currDailyQty: Number(data.currDailyQty || 0),
      qtyDiffPct: Number(data.qtyDiffPct || 0),
      countUp: Number(data.countUp || 0),
      countDown: Number(data.countDown || 0),
      countNew: Number(data.countNew || 0),
      totalSkus: Number(data.totalSkus || 0),
      topWinnerName: String(data.topWinnerName || ''),
      topWinnerGainPerDay: Number(data.topWinnerGainPerDay || 0),
      topLoserName: String(data.topLoserName || ''),
      topLoserLossPerDay: Number(data.topLoserLossPerDay || 0),
      paretoPct: Number(data.paretoPct || 0),
      colMap: sanitizeColMap((data.colMap as ColumnMap) || ({} as ColumnMap)),
      createdAtMillis: toMillis(data.createdAt),
      updatedAtMillis: toMillis(data.updatedAt),
    };
  };

  try {
    const q = includeAllTeam
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(50))
      : query(
          collection(db, path),
          where('ownerId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(30)
        );
    const snap = await getDocs(q);
    return snap.docs.map(mapDoc);
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('index') || msg.includes('failed-precondition')) {
      try {
        const fallbackQ = includeAllTeam
          ? query(collection(db, path), limit(50))
          : query(collection(db, path), where('ownerId', '==', uid), limit(30));
        const fallbackSnap = await getDocs(fallbackQ);
        return fallbackSnap.docs
          .map(mapDoc)
          .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAnalysisItems(
  analysisId: string,
  ownerId: string,
  canReadAll = false
): Promise<AnalyzedProduct[]> {
  const path = `analyses/${analysisId}/items`;
  const mapItem = (d: { id: string; data: () => Record<string, unknown> }) => {
    const data = d.data();
    return {
      sortOrder: Number(data.sortOrder || 0),
      product: {
        id: String(data.productId || d.id),
        name: String(data.name || ''),
        lastGmv: Number(data.lastGmv || 0),
        lastQty: Number(data.lastQty || 0),
        lastOrders: Number(data.lastOrders || 0),
        lastViews: Number(data.lastViews || 0),
        currGmv: Number(data.currGmv || 0),
        currQty: Number(data.currQty || 0),
        currOrders: Number(data.currOrders || 0),
        currViews: Number(data.currViews || 0),
        lastDailyGmv: Number(data.lastDailyGmv || 0),
        currDailyGmv: Number(data.currDailyGmv || 0),
        lastDailyQty: Number(data.lastDailyQty || 0),
        currDailyQty: Number(data.currDailyQty || 0),
        projGmv: Number(data.projGmv || 0),
        projQty: Number(data.projQty || 0),
        gmvTrendPct: Number(data.gmvTrendPct || 0),
        qtyTrendPct: Number(data.qtyTrendPct || 0),
        statusCode: (data.statusCode as AnalyzedProduct['statusCode']) || 'STABLE',
        statusLabel: String(data.statusLabel || 'Stabil'),
        insightText: String(data.insightText || ''),
      },
    };
  };

  try {
    const q = canReadAll
      ? query(collection(db, path), orderBy('sortOrder', 'asc'), limit(500))
      : query(
          collection(db, path),
          where('ownerId', '==', ownerId),
          orderBy('sortOrder', 'asc'),
          limit(500)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapItem(d).product);
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('index') || msg.includes('failed-precondition')) {
      try {
        const fallbackQ = canReadAll
          ? query(collection(db, path), limit(500))
          : query(collection(db, path), where('ownerId', '==', ownerId), limit(500));
        const fallbackSnap = await getDocs(fallbackQ);
        return fallbackSnap.docs
          .map(mapItem)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((x) => x.product);
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateAnalysisMeta(
  analysisId: string,
  meta: { title: string; shopName: string; notes: string }
): Promise<void> {
  const path = `analyses/${analysisId}`;
  try {
    await updateDoc(doc(db, 'analyses', analysisId), {
      title: (meta.title.trim() || 'Analisa Tren Shopee').slice(0, 120),
      shopName: meta.shopName.trim().slice(0, 100),
      notes: meta.notes.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Cascade delete wajib: hapus seluruh subkoleksi items per batch terlebih dahulu
 * sebelum menghapus dokumen induk analyses/{analysisId}.
 */
export async function deleteAnalysisCascade(
  analysisId: string,
  ownerId: string,
  isAdminAction = false
): Promise<void> {
  const itemsPath = `analyses/${analysisId}/items`;
  try {
    while (true) {
      const q = isAdminAction
        ? query(collection(db, itemsPath), limit(400))
        : query(collection(db, itemsPath), where('ownerId', '==', ownerId), limit(400));
      const snap = await getDocs(q);
      if (snap.empty) break;

      const batch = writeBatch(db);
      snap.docs.forEach((itemDoc) => {
        batch.delete(itemDoc.ref);
      });
      await batch.commit();
      if (snap.size < 400) break;
    }

    await deleteDoc(doc(db, 'analyses', analysisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `analyses/${analysisId}`);
  }
}
