# Firestore Security Specification — Ameeri Taj Mahal

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every undefined collection or subcollection is denied (`allow read, write: if false`).
2. **PII Isolation**: `/bookings/{bookingId}` stores guest phone numbers and notes; `get` and `list` are restricted strictly to `isAdmin()` (verified email matching bootstrapped owner `syedameerhussaini123@gmail.com` or verified user present in `/admins/{uid}`).
3. **Cryptographic Status Lookup**: `/booking_status/{lookupHash}` excludes phone numbers, full names, and notes, is keyed by 64-char hex `SHA-256(requestRef + ':' + phoneLast6)`, forbids `list` queries (`allow list: if false`), and can only be fetched with exact hash knowledge.
4. **Atomic Dual-Write Creation**: Creating a booking requires an atomic `writeBatch` writing both `/bookings/{bookingId}` and `/booking_status/{lookupHash}` verified with `existsAfter(...)`.
5. **Server Pricing & Initial State Integrity**: Guest `create` enforces `status == 'Pending'`, authoritative `estimatedPricePkr` matching `eventType`/`packageId`, and `request.time` server timestamps.
6. **Verified Admin Only Updates/Deletes**: Only `isAdmin()` (`email_verified == true`) can mutate `status` or delete bookings, and immutable fields (`id`, `requestRef`, `createdAt`) cannot be altered.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Self-Confirmation on Create**: Guest sets `status: "Confirmed"` on `/bookings/{id}` create.
2. **Price Tampering on Create**: Guest selects `eventType: "marriage"` with `estimatedPricePkr: 1` instead of `79999`.
3. **Shadow Field Injection on Create**: Payload adds `"isAdmin": true` or `"discountApproved": true`.
4. **Backdated Timestamp Spoof**: Guest submits client timestamp `createdAt` not equal to `request.time`.
5. **Unauthenticated PII Read**: Anonymous user calls `getDoc(doc(db, 'bookings', bookingId))`.
6. **Unauthenticated PII Collection Scrape**: Anonymous or non-admin signed-in user calls `getDocs(collection(db, 'bookings'))`.
7. **Status List Scraping**: Any non-admin calls `getDocs(collection(db, 'booking_status'))`.
8. **Orphaned Status Creation**: Guest creates `/booking_status/{hash}` without creating matching `/bookings/{bookingId}` in the same atomic batch.
9. **ID Poisoning**: Document ID contains `/` or exceeds 64 chars or invalid symbols.
10. **Non-Admin Privilege Escalation**: Signed-in non-admin writes `/admins/{uid}` with `role: "admin"`.
11. **Unverified Admin Email Spoof**: Signed-in account with `email_verified: false` tries to read/write `/bookings`.
12. **Immutable Field Mutation**: Update attempts to change `requestRef` or `createdAt` or inject unsupported fields.
