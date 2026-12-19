# Security Specification — Shopee Product Trend Analyzer

## 1. Data Invariants
1. Every `/users/{userId}` document contains PII (`email`) and may only be read or updated by `userId` itself or a verified admin.
2. Users cannot self-assign `role: "admin"` during profile creation or modify `role`, `isActive`, `uid`, or `createdAt` during update.
3. Every `/analyses/{analysisId}` document must have `ownerId == request.auth.uid`, valid day counts (`lastMonthDays` and `targetCurrentMonthDays` in 28–31, `currentMonthDays` in 1–31), and server timestamps (`request.time`).
4. Every `/analyses/{analysisId}/items/{itemId}` subcollection document must match an existing parent `/analyses/{analysisId}` owned by the caller (or admin), and carry `ownerId == request.auth.uid`.
5. No client may read or list another user's analyses or items, and no unauthenticated or unverified-email client may write any document.
6. All document IDs match `^[a-zA-Z0-9_-]+$` with length `<= 128`, and all strings enforce explicit `size()` limits matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Be Denied)
1. **Self-Promotion Create** (`/users/u1`): `{ uid: "u1", email: "a@b.com", displayName: "A", role: "admin", isActive: true, createdAt: serverTimestamp, updatedAt: serverTimestamp }`
2. **Role Escalation Update** (`/users/u1`): `{ role: "admin", updatedAt: serverTimestamp }`
3. **Cross-User PII Read** (`get /users/victimUid` as `attackerUid`)
4. **Unverified Admin Email Spoof** (`token.email: "barepwijanarko10@gmail.com"`, `token.email_verified: false`)
5. **Shadow Ghost Field Create** (`/analyses/a1` adding `{ isVerified: true }`)
6. **Owner Spoofing Create** (`/analyses/a1` with `{ ownerId: "victimUid" }`)
7. **Immutable Owner Rewrite** (`update /analyses/a1` changing `ownerId`)
8. **Fake Client Timestamp** (`create /analyses/a1` with `createdAt: "2020-01-01T00:00:00Z"`)
9. **Oversized String Poisoning** (`update /analyses/a1` with `title` of 5,000 chars)
10. **ID Poisoning** (`create /analyses/bad$id%20with!chars`)
11. **Orphan Subcollection Write** (`create /analyses/nonexistent/items/i1`)
12. **Blanket List Scraping** (`list /analyses` without `where('ownerId', '==', uid)`)
