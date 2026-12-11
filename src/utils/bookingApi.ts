import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Timestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  type EventCategory,
  getPackageForEventType,
  VENUE_CONFIG,
} from '../config/venueConfig';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { exportBookingsToExcel } from './excelExport';
import { isValidAppsScriptWebhookUrl } from './googleSheetsSync';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Rejected';

export interface BookingRecord {
  id: string;
  requestRef: string;
  fullName: string;
  phoneNumber: string;
  eventType: EventCategory;
  eventDate: string;
  expectedGuests: number;
  packageId: 'marriage' | 'khinah' | 'other';
  packageName: string;
  estimatedPricePkr: number;
  additionalRequirements: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt?: string;
  lookupHash?: string;
  source?: 'firestore' | 'server' | 'local';
}

const BOOKINGS_STORAGE_KEY = 'atm_static_bookings_v1';
const ADMIN_HASH_STORAGE_KEY = 'atm_static_admin_hash_v1';
const STATIC_WEBHOOK_STORAGE_KEY = 'atm_static_sheets_webhook_v1';

// In-memory session token & fallback storage (session tokens are never stored in localStorage)
let memoryBookings: BookingRecord[] = [];
let memoryAdminHash: string | null = null;
let memorySessionToken: string | null = null;

function readLocalStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalStorage(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function readStaticBookings(): BookingRecord[] {
  const raw = readLocalStorage(BOOKINGS_STORAGE_KEY);
  if (!raw) return memoryBookings;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : memoryBookings;
  } catch {
    return memoryBookings;
  }
}

function writeStaticBookings(items: BookingRecord[]): void {
  memoryBookings = items;
  writeLocalStorage(BOOKINGS_STORAGE_KEY, JSON.stringify(items));
}

function normalizeDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

function isValidFutureOrTodayDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const candidate = new Date(y, m - 1, d);
  if (
    candidate.getFullYear() !== y ||
    candidate.getMonth() !== m - 1 ||
    candidate.getDate() !== d
  ) {
    return false;
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return candidate.getTime() >= today.getTime();
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(value);
    const hashBuf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuf), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
  }
  // Deterministic 64-hex fallback when WebCrypto subtle is unavailable
  const blocks: string[] = [];
  for (let round = 0; round < 4; round++) {
    let h1 = 0xdeadbeef ^ (round * 0x9e3779b9);
    let h2 = 0x41c6ce57 ^ (round * 0x85ebca6b);
    for (let i = 0; i < value.length; i++) {
      const ch = value.charCodeAt(i) + round;
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    blocks.push(`${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`);
  }
  return blocks.join('');
}

export async function computeBookingLookupHash(
  requestRef: string,
  phoneNumber: string
): Promise<string> {
  const refNorm = requestRef.trim().toUpperCase();
  const phoneDigits = normalizeDigits(phoneNumber);
  return sha256Hex(`${refNorm}:${phoneDigits.slice(-6)}`);
}

function toIsoTimestamp(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'toDate' in value) {
    const ts = value as Timestamp;
    return ts.toDate().toISOString();
  }
  return new Date().toISOString();
}

async function tryApiFetch(
  url: string,
  init?: RequestInit
): Promise<{ available: true; ok: boolean; status: number; data: Record<string, unknown> } | { available: false }> {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return { available: false };
  }
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    // On Netlify / static hosts, unknown /api/* routes either 404 or rewrite to index.html (text/html)
    if (res.status === 404 || res.status === 405 || res.status === 501 || !contentType.includes('application/json')) {
      return { available: false };
    }
    const data = (await res.json()) as Record<string, unknown>;
    return { available: true, ok: res.ok, status: res.status, data };
  } catch {
    return { available: false };
  }
}

export interface CreateBookingInput {
  fullName: string;
  phoneNumber: string;
  eventType: EventCategory;
  eventDate: string;
  expectedGuests: number;
  additionalRequirements: string;
}

export async function submitBookingRequest(
  input: CreateBookingInput
): Promise<{ ok: true; booking: BookingRecord } | { ok: false; error: string }> {
  const cleanName = input.fullName.trim().slice(0, 120);
  const cleanPhone = input.phoneNumber.trim().slice(0, 30);
  const phoneDigits = normalizeDigits(cleanPhone);
  const cleanGuests = Math.trunc(Number(input.expectedGuests));
  const cleanNotes = input.additionalRequirements.trim().slice(0, 1000);

  if (cleanName.length < 2) {
    return { ok: false, error: 'Please provide a valid full name (2–120 characters).' };
  }
  if (phoneDigits.length < 7 || phoneDigits.length > 18) {
    return { ok: false, error: 'Please provide a valid phone number.' };
  }
  if (!isValidFutureOrTodayDate(input.eventDate)) {
    return { ok: false, error: 'Event date cannot be in the past.' };
  }
  if (!Number.isInteger(cleanGuests) || cleanGuests < 1 || cleanGuests > 50000) {
    return { ok: false, error: 'Expected guests must be between 1 and 50,000.' };
  }

  const pkg = getPackageForEventType(input.eventType);
  const cleanPkgName = pkg.name.trim().slice(0, 80);

  // Sync to Express server if available (AI Studio / full-stack Node host)
  let serverRecord: BookingRecord | null = null;
  const apiRes = await tryApiFetch('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: cleanName,
      phoneNumber: cleanPhone,
      eventType: input.eventType,
      eventDate: input.eventDate,
      expectedGuests: cleanGuests,
      additionalRequirements: cleanNotes,
      packageId: pkg.id,
    }),
  });

  if (apiRes.available) {
    if (!apiRes.ok) {
      return {
        ok: false,
        error:
          (typeof apiRes.data.error === 'string' && apiRes.data.error) ||
          'Could not submit booking request.',
      };
    }
    serverRecord = apiRes.data.booking as BookingRecord;
  }

  const nowIso = new Date().toISOString();
  const bookingId =
    serverRecord?.id && /^[a-zA-Z0-9_-]{8,64}$/.test(serverRecord.id)
      ? serverRecord.id
      : `bk_${randomHex(10)}`;
  const requestRef =
    serverRecord?.requestRef && /^ATM-[0-9]{4}-[A-Z0-9]{4,8}$/.test(serverRecord.requestRef)
      ? serverRecord.requestRef
      : `ATM-${new Date().getFullYear()}-${randomHex(2).toUpperCase()}`;

  const lookupHash = await computeBookingLookupHash(requestRef, cleanPhone);
  const guestFirstName = cleanName.split(/\s+/)[0].slice(0, 60) || 'Guest';

  // Atomic dual-write to Cloud Firestore (/bookings + /booking_status)
  try {
    const batch = writeBatch(db);
    const bookingDocRef = doc(db, 'bookings', bookingId);
    const statusDocRef = doc(db, 'booking_status', lookupHash);

    batch.set(bookingDocRef, {
      id: bookingId,
      requestRef,
      fullName: cleanName,
      phoneNumber: cleanPhone,
      eventType: input.eventType,
      eventDate: input.eventDate,
      expectedGuests: cleanGuests,
      packageId: pkg.id,
      packageName: cleanPkgName,
      estimatedPricePkr: pkg.pricePkr,
      additionalRequirements: cleanNotes,
      status: 'Pending',
      lookupHash,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(statusDocRef, {
      bookingId,
      requestRef,
      guestFirstName,
      eventType: input.eventType,
      eventDate: input.eventDate,
      expectedGuests: cleanGuests,
      packageName: cleanPkgName,
      estimatedPricePkr: pkg.pricePkr,
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
  }

  const finalRecord: BookingRecord = serverRecord
    ? { ...serverRecord, lookupHash, source: 'firestore' }
    : {
        id: bookingId,
        requestRef,
        fullName: cleanName,
        phoneNumber: cleanPhone,
        eventType: input.eventType,
        eventDate: input.eventDate,
        expectedGuests: cleanGuests,
        packageId: pkg.id,
        packageName: cleanPkgName,
        estimatedPricePkr: pkg.pricePkr,
        additionalRequirements: cleanNotes,
        status: 'Pending',
        createdAt: nowIso,
        updatedAt: nowIso,
        lookupHash,
        source: 'firestore',
      };

  // Forward to configured 24/7 webhook when running on static Netlify (Express handles it on Node)
  if (!serverRecord) {
    const existing = readStaticBookings();
    writeStaticBookings([finalRecord, ...existing]);

    const storedWebhook = readLocalStorage(STATIC_WEBHOOK_STORAGE_KEY) || '';
    const configWebhook = VENUE_CONFIG.contact.googleSheetsWebhookUrl || '';
    const targetWebhook = isValidAppsScriptWebhookUrl(storedWebhook)
      ? storedWebhook
      : isValidAppsScriptWebhookUrl(configWebhook)
      ? configWebhook
      : '';
    if (targetWebhook) {
      void fetch(targetWebhook, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'created', ...finalRecord }),
      }).catch(() => {});
    }
  }

  return { ok: true, booking: finalRecord };
}

export async function lookupBookingStatus(
  ref: string,
  phone: string
): Promise<{ ok: true; booking: BookingRecord } | { ok: false; error: string }> {
  const refUpper = ref.trim().toUpperCase();
  const phoneDigits = normalizeDigits(phone);
  if (!refUpper || phoneDigits.length < 4) {
    return {
      ok: false,
      error: 'Enter both your booking reference code and phone number.',
    };
  }

  // Query Cloud Firestore PII-isolated status summary doc by SHA-256 hash
  const lookupHash = await computeBookingLookupHash(refUpper, phone);
  try {
    const statusSnap = await getDoc(doc(db, 'booking_status', lookupHash));
    if (statusSnap.exists()) {
      const data = statusSnap.data();
      const eventType = (data.eventType as EventCategory) || 'other';
      const pkg = getPackageForEventType(eventType);
      return {
        ok: true,
        booking: {
          id: String(data.bookingId || statusSnap.id),
          requestRef: String(data.requestRef || refUpper),
          fullName: String(data.guestFirstName || 'Guest'),
          phoneNumber: '',
          eventType,
          eventDate: String(data.eventDate || ''),
          expectedGuests: Number(data.expectedGuests || 0),
          packageId: pkg.id,
          packageName: String(data.packageName || pkg.name),
          estimatedPricePkr: Number(data.estimatedPricePkr || pkg.pricePkr),
          additionalRequirements: '',
          status: (data.status as BookingStatus) || 'Pending',
          createdAt: toIsoTimestamp(data.createdAt),
          updatedAt: toIsoTimestamp(data.updatedAt),
          source: 'firestore',
        },
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `booking_status/${lookupHash}`);
  }

  // Fallback to Express backend lookup (e.g. legacy pre-Firestore bookings)
  const params = new URLSearchParams({
    ref: ref.trim(),
    phone: phone.trim(),
  });
  const apiRes = await tryApiFetch(`/api/bookings/lookup?${params.toString()}`);
  if (apiRes.available) {
    if (!apiRes.ok) {
      return {
        ok: false,
        error:
          (typeof apiRes.data.error === 'string' && apiRes.data.error) ||
          'No matching booking request found.',
      };
    }
    return { ok: true, booking: apiRes.data.booking as BookingRecord };
  }

  const bookings = readStaticBookings();
  const match = bookings.find(
    (b) =>
      b.requestRef.toUpperCase() === refUpper &&
      normalizeDigits(b.phoneNumber).endsWith(phoneDigits.slice(-6))
  );
  if (!match) {
    return {
      ok: false,
      error: 'No matching booking request found for that reference and phone number.',
    };
  }
  return { ok: true, booking: match };
}

export function subscribeFirestoreBookings(
  onBookings: (records: BookingRecord[]) => void
): () => void {
  const path = 'bookings';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: BookingRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const eventType = (d.eventType as EventCategory) || 'other';
        const pkg = getPackageForEventType(eventType);
        return {
          id: String(d.id || docSnap.id),
          requestRef: String(d.requestRef || ''),
          fullName: String(d.fullName || ''),
          phoneNumber: String(d.phoneNumber || ''),
          eventType,
          eventDate: String(d.eventDate || ''),
          expectedGuests: Number(d.expectedGuests || 0),
          packageId: (d.packageId as BookingRecord['packageId']) || pkg.id,
          packageName: String(d.packageName || pkg.name),
          estimatedPricePkr: Number(d.estimatedPricePkr || pkg.pricePkr),
          additionalRequirements: String(d.additionalRequirements || ''),
          status: (d.status as BookingStatus) || 'Pending',
          createdAt: toIsoTimestamp(d.createdAt),
          updatedAt: toIsoTimestamp(d.updatedAt),
          lookupHash: typeof d.lookupHash === 'string' ? d.lookupHash : undefined,
          source: 'firestore',
        };
      });
      onBookings(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function updateFirestoreBookingStatus(
  booking: BookingRecord,
  status: BookingStatus
): Promise<BookingRecord> {
  const path = `bookings/${booking.id}`;
  try {
    const batch = writeBatch(db);
    const bookingRef = doc(db, 'bookings', booking.id);
    batch.update(bookingRef, {
      status,
      updatedAt: serverTimestamp(),
    });

    const lookupHash =
      booking.lookupHash || (await computeBookingLookupHash(booking.requestRef, booking.phoneNumber));
    const statusRef = doc(db, 'booking_status', lookupHash);
    batch.update(statusRef, {
      status,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      ...booking,
      status,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getAdminDeskStatus(): Promise<{ configured: boolean }> {
  const apiRes = await tryApiFetch('/api/admin/status');
  if (apiRes.available) {
    return { configured: Boolean(apiRes.data.configured) };
  }
  const storedHash = readLocalStorage(ADMIN_HASH_STORAGE_KEY) ?? memoryAdminHash;
  return { configured: Boolean(storedHash) };
}

export async function setupAdminDeskPasscode(
  passcode: string
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const apiRes = await tryApiFetch('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  if (apiRes.available) {
    if (!apiRes.ok) {
      return {
        ok: false,
        error:
          (typeof apiRes.data.error === 'string' && apiRes.data.error) ||
          'Could not save passcode.',
      };
    }
    return { ok: true, token: String(apiRes.data.token) };
  }

  if (passcode.length < 6) {
    return { ok: false, error: 'Passcode must be at least 6 characters.' };
  }
  const hash = await sha256Hex(`atm:${passcode}`);
  memoryAdminHash = hash;
  writeLocalStorage(ADMIN_HASH_STORAGE_KEY, hash);
  const token = randomHex(24);
  memorySessionToken = token;
  return { ok: true, token };
}

export async function loginAdminDesk(
  passcode: string
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const apiRes = await tryApiFetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  if (apiRes.available) {
    if (!apiRes.ok) {
      return {
        ok: false,
        error:
          (typeof apiRes.data.error === 'string' && apiRes.data.error) ||
          'Invalid passcode.',
      };
    }
    return { ok: true, token: String(apiRes.data.token) };
  }

  const storedHash = readLocalStorage(ADMIN_HASH_STORAGE_KEY) ?? memoryAdminHash;
  if (!storedHash) {
    return { ok: false, error: 'Booking Desk passcode has not been set up yet.' };
  }
  const hash = await sha256Hex(`atm:${passcode}`);
  if (hash !== storedHash) {
    return { ok: false, error: 'Invalid passcode.' };
  }
  const token = randomHex(24);
  memorySessionToken = token;
  return { ok: true, token };
}

export async function fetchAdminBookings(
  token: string
): Promise<
  | { ok: true; bookings: BookingRecord[] }
  | { ok: false; unauthorized?: boolean; error: string }
> {
  const apiRes = await tryApiFetch('/api/admin/bookings', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (apiRes.available) {
    if (apiRes.status === 401) {
      return {
        ok: false,
        unauthorized: true,
        error: 'Session expired. Please sign in again.',
      };
    }
    if (!apiRes.ok) {
      return { ok: false, error: 'Failed to load booking requests.' };
    }
    return {
      ok: true,
      bookings: Array.isArray(apiRes.data.bookings)
        ? (apiRes.data.bookings as BookingRecord[]).map((b) => ({ ...b, source: 'server' }))
        : [],
    };
  }

  if (!memorySessionToken || token !== memorySessionToken) {
    return {
      ok: false,
      unauthorized: true,
      error: 'Session expired. Please sign in again.',
    };
  }
  return { ok: true, bookings: readStaticBookings() };
}

export async function updateAdminBookingStatus(
  token: string | null,
  booking: BookingRecord,
  status: BookingStatus,
  isFirestoreAdmin = false
): Promise<{ ok: true; booking: BookingRecord } | { ok: false; error: string }> {
  let updatedRecord: BookingRecord | null = null;

  if (isFirestoreAdmin && booking.source === 'firestore') {
    updatedRecord = await updateFirestoreBookingStatus(booking, status);
  }

  if (token) {
    const apiRes = await tryApiFetch(`/api/admin/bookings/${booking.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    if (apiRes.available) {
      if (!apiRes.ok && !updatedRecord) {
        return { ok: false, error: 'Could not update booking status.' };
      }
      if (apiRes.ok) {
        updatedRecord = updatedRecord ?? (apiRes.data.booking as BookingRecord);
      }
    } else if (!updatedRecord) {
      const bookings = readStaticBookings();
      const idx = bookings.findIndex((b) => b.id === booking.id);
      if (idx !== -1) {
        const nextItem: BookingRecord = {
          ...bookings[idx],
          status,
          updatedAt: new Date().toISOString(),
        };
        const next = [...bookings];
        next[idx] = nextItem;
        writeStaticBookings(next);
        updatedRecord = nextItem;
      }
    }
  }

  if (!updatedRecord) {
    return { ok: false, error: 'Could not update booking status.' };
  }
  return { ok: true, booking: updatedRecord };
}

export async function downloadAdminBookingsExcel(
  token: string | null,
  fallbackBookings: BookingRecord[]
): Promise<void> {
  if (token && typeof window !== 'undefined' && window.location.protocol !== 'file:') {
    try {
      const res = await fetch('/api/admin/bookings/export', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const contentType = res.headers.get('content-type') || '';
      if (
        res.ok &&
        contentType.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      ) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Ameeri_Taj_Mahal_Bookings.xlsx';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      }
    } catch {
      // Fall back to client-side Excel generation
    }
  }
  exportBookingsToExcel(fallbackBookings);
}

export async function getSheetsWebhookConfig(
  token: string
): Promise<{ configured: boolean; envLocked: boolean; webhookUrl: string }> {
  const apiRes = await tryApiFetch('/api/admin/sheets-webhook', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (apiRes.available && apiRes.ok) {
    return {
      configured: Boolean(apiRes.data.configured),
      envLocked: Boolean(apiRes.data.envLocked),
      webhookUrl: typeof apiRes.data.webhookUrl === 'string' ? apiRes.data.webhookUrl : '',
    };
  }
  const stored = readLocalStorage(STATIC_WEBHOOK_STORAGE_KEY) || '';
  const fallback = VENUE_CONFIG.contact.googleSheetsWebhookUrl || '';
  const active = isValidAppsScriptWebhookUrl(stored)
    ? stored
    : isValidAppsScriptWebhookUrl(fallback)
    ? fallback
    : '';
  return {
    configured: Boolean(active),
    envLocked: false,
    webhookUrl: active,
  };
}

export async function saveSheetsWebhookConfig(
  token: string | null,
  webhookUrl: string
): Promise<{ ok: true; configured: boolean; webhookUrl: string } | { ok: false; error: string }> {
  const trimmed = webhookUrl.trim();
  if (trimmed && !isValidAppsScriptWebhookUrl(trimmed)) {
    return {
      ok: false,
      error:
        'Enter a valid HTTPS Power Automate (*.logic.azure.com / *.api.powerplatform.com) or Google Apps Script (script.google.com) URL.',
    };
  }

  if (token) {
    const apiRes = await tryApiFetch('/api/admin/sheets-webhook', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ webhookUrl: trimmed }),
    });

    if (apiRes.available) {
      if (!apiRes.ok) {
        return {
          ok: false,
          error:
            (typeof apiRes.data.error === 'string' && apiRes.data.error) ||
            'Could not save webhook URL.',
        };
      }
      return {
        ok: true,
        configured: Boolean(apiRes.data.configured),
        webhookUrl: typeof apiRes.data.webhookUrl === 'string' ? apiRes.data.webhookUrl : '',
      };
    }
  }

  writeLocalStorage(STATIC_WEBHOOK_STORAGE_KEY, trimmed);
  return { ok: true, configured: Boolean(trimmed), webhookUrl: trimmed };
}

export interface MicrosoftAuthStatus {
  configured: boolean;
  connected: boolean;
  linkedItemId: string;
}

export async function getMicrosoftAuthStatus(): Promise<MicrosoftAuthStatus> {
  const apiRes = await tryApiFetch('/api/microsoft/auth/status', {
    credentials: 'include',
  });
  if (apiRes.available && apiRes.ok) {
    return {
      configured: Boolean(apiRes.data.configured),
      connected: Boolean(apiRes.data.connected),
      linkedItemId:
        typeof apiRes.data.linkedItemId === 'string'
          ? apiRes.data.linkedItemId
          : VENUE_CONFIG.contact.oneDriveExcel.itemId,
    };
  }
  return {
    configured: false,
    connected: false,
    linkedItemId: VENUE_CONFIG.contact.oneDriveExcel.itemId,
  };
}

export async function getMicrosoftAuthUrl(
  token: string
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const apiRes = await tryApiFetch('/api/microsoft/auth/url', {
    credentials: 'include',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!apiRes.available) {
    return {
      ok: false,
      error:
        'Live OneDrive OAuth sync requires the Node server with MICROSOFT_CLIENT_ID & MICROSOFT_CLIENT_SECRET. On static Netlify hosting, use 24/7 Power Automate Auto-Sync or Excel (.xlsx) download.',
    };
  }
  if (!apiRes.ok || typeof apiRes.data.url !== 'string') {
    return {
      ok: false,
      error:
        (typeof apiRes.data.error === 'string' && apiRes.data.error) ||
        'Could not start Microsoft sign-in.',
    };
  }
  return { ok: true, url: apiRes.data.url };
}

export async function logoutMicrosoftAuth(): Promise<void> {
  await tryApiFetch('/api/microsoft/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });
}

export async function syncBookingsToOneDrive(
  token: string,
  workbookUrl?: string
): Promise<{ ok: true; sheetName: string; rowCount: number } | { ok: false; error: string }> {
  const apiRes = await tryApiFetch('/api/microsoft/excel/sync', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ workbookUrl: workbookUrl?.trim() || undefined }),
  });
  if (!apiRes.available) {
    return {
      ok: false,
      error:
        'Live OneDrive Excel sync is unavailable on static hosting. Use 24/7 Power Automate Auto-Sync or download Excel (.xlsx).',
    };
  }
  if (!apiRes.ok) {
    return {
      ok: false,
      error:
        (typeof apiRes.data.error === 'string' && apiRes.data.error) ||
        'Could not sync bookings to OneDrive Excel.',
    };
  }
  return {
    ok: true,
    sheetName: typeof apiRes.data.sheetName === 'string' ? apiRes.data.sheetName : 'Sheet1',
    rowCount: typeof apiRes.data.rowCount === 'number' ? apiRes.data.rowCount : 0,
  };
}


