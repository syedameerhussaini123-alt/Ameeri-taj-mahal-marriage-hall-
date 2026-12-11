/**
 * Firestore Security Rules — Dirty Dozen Adversarial Verification Matrix
 * Mirrors the exact constraints enforced in firestore.rules and firebase-blueprint.json.
 */

export interface DirtyPayloadSpec {
  id: number;
  name: string;
  expectedOutcome: 'PERMISSION_DENIED';
  operation: 'create' | 'get' | 'list' | 'update' | 'delete';
  collection: 'bookings' | 'booking_status' | 'admins' | 'settings';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyPayloadSpec[] = [
  {
    id: 1,
    name: 'Self-confirmation on booking create',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'create',
    collection: 'bookings',
    payload: {
      id: 'bk_00000001',
      requestRef: 'ATM-2026-AB12',
      status: 'Confirmed',
    },
  },
  {
    id: 2,
    name: 'Price tampering for marriage event',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'create',
    collection: 'bookings',
    payload: {
      id: 'bk_00000002',
      eventType: 'marriage',
      packageId: 'marriage',
      estimatedPricePkr: 1,
    },
  },
  {
    id: 3,
    name: 'Shadow field injection (isAdmin)',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'create',
    collection: 'bookings',
    payload: {
      id: 'bk_00000003',
      isAdmin: true,
    },
  },
  {
    id: 4,
    name: 'Client-spoofed createdAt timestamp',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'create',
    collection: 'bookings',
    payload: {
      id: 'bk_00000004',
      createdAt: '2020-01-01T00:00:00Z',
    },
  },
  {
    id: 5,
    name: 'Unauthenticated PII document read',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'get',
    collection: 'bookings',
    payload: { auth: null },
  },
  {
    id: 6,
    name: 'Non-admin PII collection scrape',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'list',
    collection: 'bookings',
    payload: { auth: { uid: 'guest-uid', email: 'other@example.com', email_verified: true } },
  },
  {
    id: 7,
    name: 'Status summary collection listing',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'list',
    collection: 'booking_status',
    payload: { auth: null },
  },
  {
    id: 8,
    name: 'Orphaned booking_status creation without atomic booking doc',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'create',
    collection: 'booking_status',
    payload: { bookingId: 'nonexistent_id' },
  },
  {
    id: 9,
    name: 'Document ID poisoning with invalid characters',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'create',
    collection: 'bookings',
    payload: { id: '../escape/id$' },
  },
  {
    id: 10,
    name: 'Non-admin privilege escalation on admins collection',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'create',
    collection: 'admins',
    payload: { email: 'attacker@example.com', role: 'admin' },
  },
  {
    id: 11,
    name: 'Unverified email spoofing admin account',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'list',
    collection: 'bookings',
    payload: {
      auth: { email: 'syedameerhussaini123@gmail.com', email_verified: false },
    },
  },
  {
    id: 12,
    name: 'Immutable requestRef mutation during update',
    expectedOutcome: 'PERMISSION_DENIED',
    operation: 'update',
    collection: 'bookings',
    payload: { requestRef: 'ATM-2099-FFFF' },
  },
];
