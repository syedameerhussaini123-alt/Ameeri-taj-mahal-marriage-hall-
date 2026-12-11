import {
  type EventCategory,
  getPackageForEventType,
  VENUE_CONFIG,
} from '../config/venueConfig';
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
  // Minimal deterministic fallback when WebCrypto subtle is unavailable (insecure file:// in some browsers)
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < value.length; i++) {
    const ch = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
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
  const pkg = getPackageForEventType(input.eventType);
  const apiRes = await tryApiFetch('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...input,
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
    return { ok: true, booking: apiRes.data.booking as BookingRecord };
  }

  // Static hosting / offline fallback
  if (input.fullName.trim().length < 2) {
    return { ok: false, error: 'Please provide a valid full name.' };
  }
  const phoneDigits = normalizeDigits(input.phoneNumber);
  if (phoneDigits.length < 7 || phoneDigits.length > 18) {
    return { ok: false, error: 'Please provide a valid phone number.' };
  }
  if (!isValidFutureOrTodayDate(input.eventDate)) {
    return { ok: false, error: 'Event date cannot be in the past.' };
  }
  if (!Number.isInteger(input.expectedGuests) || input.expectedGuests < 1) {
    return { ok: false, error: 'Please enter a valid expected guest count.' };
  }

  const nowIso = new Date().toISOString();
  const record: BookingRecord = {
    id: randomHex(12),
    requestRef: `ATM-${new Date().getFullYear()}-${randomHex(2).toUpperCase()}`,
    fullName: input.fullName.trim(),
    phoneNumber: input.phoneNumber.trim(),
    eventType: input.eventType,
    eventDate: input.eventDate,
    expectedGuests: input.expectedGuests,
    packageId: pkg.id,
    packageName: pkg.name,
    estimatedPricePkr: pkg.pricePkr,
    additionalRequirements: input.additionalRequirements.trim(),
    status: 'Pending',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const existing = readStaticBookings();
  writeStaticBookings([record, ...existing]);

  // Forward to configured Google Apps Script Web App URL on static hosts (Netlify)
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
      body: JSON.stringify({ action: 'created', ...record }),
    }).catch(() => {});
  }

  return { ok: true, booking: record };
}

export async function lookupBookingStatus(
  ref: string,
  phone: string
): Promise<{ ok: true; booking: BookingRecord } | { ok: false; error: string }> {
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

  const refUpper = ref.trim().toUpperCase();
  const phoneDigits = normalizeDigits(phone);
  if (!refUpper || phoneDigits.length < 4) {
    return {
      ok: false,
      error: 'Enter both your booking reference code and phone number.',
    };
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
  const { hash } = { hash: await sha256Hex(`atm:${passcode}`) };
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
        ? (apiRes.data.bookings as BookingRecord[])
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
  token: string,
  id: string,
  status: BookingStatus
): Promise<{ ok: true; booking: BookingRecord } | { ok: false; error: string }> {
  const apiRes = await tryApiFetch(`/api/admin/bookings/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  if (apiRes.available) {
    if (!apiRes.ok) {
      return { ok: false, error: 'Could not update booking status.' };
    }
    return { ok: true, booking: apiRes.data.booking as BookingRecord };
  }

  const bookings = readStaticBookings();
  const idx = bookings.findIndex((b) => b.id === id);
  if (idx === -1) {
    return { ok: false, error: 'Booking request not found.' };
  }
  const updated: BookingRecord = {
    ...bookings[idx],
    status,
    updatedAt: new Date().toISOString(),
  };
  const next = [...bookings];
  next[idx] = updated;
  writeStaticBookings(next);
  return { ok: true, booking: updated };
}

export async function downloadAdminBookingsExcel(
  token: string,
  fallbackBookings: BookingRecord[]
): Promise<void> {
  if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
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
      // Fall back to client-side Excel generation on static hosts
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
  token: string,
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

