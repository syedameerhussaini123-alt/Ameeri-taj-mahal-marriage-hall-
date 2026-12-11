import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  consumeOAuthState,
  createOAuthState,
  deleteMicrosoftSession,
  getLatestMicrosoftSession,
  getMicrosoftSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  MS_SESSION_COOKIE_NAME,
  MS_STATE_COOKIE_NAME,
  type MicrosoftSessionEntry,
  renderOAuthCallbackHtml,
  saveMicrosoftSession,
} from './server/oauthHelpers.ts';
import { buildBookingsSheetData, buildBookingsXlsxBytes } from './src/utils/excelExport.ts';

dotenv.config();

const DEFAULT_ONEDRIVE_ITEM_ID = '45409BCCF79656CD!s9c6f474296ac43f1a2095a550886027a';
const MS_AUTHORIZE_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize';
const MS_TOKEN_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/token';
const MS_SCOPES = 'offline_access User.Read Files.ReadWrite';

const PORT = 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const BOOKINGS_FILE = path.resolve(DATA_DIR, 'bookings.json');
const ADMIN_FILE = path.resolve(DATA_DIR, 'admin.json');
const EXCEL_FILE = path.resolve(DATA_DIR, 'Ameeri_Taj_Mahal_Bookings.xlsx');
const SHEETS_CONFIG_FILE = path.resolve(DATA_DIR, 'sheets-config.json');

// Path confinement safeguard
if (
  !BOOKINGS_FILE.startsWith(DATA_DIR + path.sep) ||
  !ADMIN_FILE.startsWith(DATA_DIR + path.sep) ||
  !EXCEL_FILE.startsWith(DATA_DIR + path.sep) ||
  !SHEETS_CONFIG_FILE.startsWith(DATA_DIR + path.sep)
) {
  throw new Error('Invalid data storage path configuration');
}

export type BookingStatus = 'Pending' | 'Confirmed' | 'Rejected';
export type EventType = 'marriage' | 'khinah' | 'birthday' | 'engagement' | 'other';
export type PackageId = 'marriage' | 'khinah' | 'other';

interface BookingRecord {
  id: string;
  requestRef: string;
  fullName: string;
  phoneNumber: string;
  eventType: EventType;
  eventDate: string;
  expectedGuests: number;
  packageId: PackageId;
  packageName: string;
  estimatedPricePkr: number;
  additionalRequirements: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

interface AdminCredentialStore {
  salt: string;
  hash: string;
  createdAt: string;
}

const AUTHORITATIVE_PACKAGES: Record<
  EventType,
  { packageId: PackageId; packageName: string; pricePkr: number }
> = {
  marriage: {
    packageId: 'marriage',
    packageName: 'MARRIAGE CELEBRATION',
    pricePkr: 79999,
  },
  khinah: {
    packageId: 'khinah',
    packageName: 'KHINAH / MEHNDI',
    pricePkr: 49999,
  },
  birthday: {
    packageId: 'other',
    packageName: 'OTHER EVENTS',
    pricePkr: 29999,
  },
  engagement: {
    packageId: 'other',
    packageName: 'OTHER EVENTS',
    pricePkr: 29999,
  },
  other: {
    packageId: 'other',
    packageName: 'OTHER EVENTS',
    pricePkr: 29999,
  },
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readBookings(): BookingRecord[] {
  ensureDataDir();
  if (!fs.existsSync(BOOKINGS_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(BOOKINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeBookings(bookings: BookingRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(BOOKINGS_FILE, JSON.stringify(bookings, null, 2), 'utf8');
  syncExcelWorkbookOnDisk(bookings);
}

function buildExcelBuffer(bookings: BookingRecord[]): Buffer {
  return Buffer.from(buildBookingsXlsxBytes(bookings));
}

function syncExcelWorkbookOnDisk(bookings: BookingRecord[]): void {
  try {
    ensureDataDir();
    const buf = buildExcelBuffer(bookings);
    fs.writeFileSync(EXCEL_FILE, buf);
  } catch {
    // Do not interrupt booking persistence if disk spreadsheet write encounters a transient lock
  }
}

function isAllowedSheetsWebhookUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'script.google.com' ||
      host === 'script.googleusercontent.com' ||
      host.endsWith('.logic.azure.com') ||
      host.endsWith('.api.powerplatform.com')
    );
  } catch {
    return false;
  }
}

function extractOneDriveItemId(input?: string): string {
  const raw = (input || '').trim();
  if (!raw) return DEFAULT_ONEDRIVE_ITEM_ID;
  try {
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const parsed = new URL(raw);
      const docId = parsed.searchParams.get('docId') || parsed.searchParams.get('resid');
      if (docId && /^[a-zA-Z0-9!._-]+$/.test(docId)) {
        return docId;
      }
    }
  } catch {
    // Fall through to raw ID check
  }
  if (/^[a-zA-Z0-9!._-]+$/.test(raw)) {
    return raw;
  }
  return DEFAULT_ONEDRIVE_ITEM_ID;
}

async function ensureFreshMicrosoftToken(
  sessionId: string,
  entry: MicrosoftSessionEntry
): Promise<string> {
  if (entry.tokenExpiresAt > Date.now() + 60_000 || !entry.refreshToken) {
    return entry.accessToken;
  }
  const clientId = (process.env['MICROSOFT_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['MICROSOFT_CLIENT_SECRET'] || '').trim();
  if (!clientId || !clientSecret) return entry.accessToken;

  const resp = await fetch(MS_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: entry.refreshToken,
      scope: MS_SCOPES,
    }),
  });
  if (!resp.ok) return entry.accessToken;
  const data = (await resp.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (data.access_token) {
    entry.accessToken = data.access_token;
    entry.refreshToken = data.refresh_token || entry.refreshToken;
    entry.tokenExpiresAt = Date.now() + (data.expires_in || 3600) * 1000;
    saveMicrosoftSession(sessionId, entry);
  }
  return entry.accessToken;
}

async function syncBookingsToOneDriveWorkbook(
  sessionId: string,
  entry: MicrosoftSessionEntry,
  bookings: BookingRecord[],
  itemIdInput?: string
): Promise<{ sheetName: string; rowCount: number }> {
  const itemId = extractOneDriveItemId(itemIdInput || entry.linkedItemId);
  entry.linkedItemId = itemId;
  const accessToken = await ensureFreshMicrosoftToken(sessionId, entry);

  const sheetsRes = await fetch(
    `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(
      itemId
    )}/workbook/worksheets`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!sheetsRes.ok) {
    const errText = await sheetsRes.text();
    throw new Error(`OneDrive Excel access error (${sheetsRes.status}): ${errText.slice(0, 140)}`);
  }

  const sheetsData = (await sheetsRes.json()) as {
    value?: Array<{ id?: string; name?: string }>;
  };
  const firstSheet = sheetsData.value?.[0];
  if (!firstSheet?.id) {
    throw new Error('No worksheet found inside the OneDrive Excel workbook.');
  }
  const wsId = firstSheet.id;
  const wsName = firstSheet.name || 'Sheet1';
  const rows = buildBookingsSheetData(bookings);

  // Clear existing cells first, then write headers + bookings cleanly
  await fetch(
    `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(
      itemId
    )}/workbook/worksheets/${encodeURIComponent(wsId)}/range(address='A1:L1000')/clear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ applyTo: 'Contents' }),
    }
  );

  const writeRes = await fetch(
    `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(
      itemId
    )}/workbook/worksheets/${encodeURIComponent(
      wsId
    )}/range(address='A1:L${rows.length}')`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: rows }),
    }
  );

  if (!writeRes.ok) {
    const errText = await writeRes.text();
    throw new Error(`Failed to write rows to OneDrive Excel (${writeRes.status}): ${errText.slice(0, 140)}`);
  }

  return { sheetName: wsName, rowCount: bookings.length };
}

function readSavedSheetsWebhook(): string {
  ensureDataDir();
  if (!fs.existsSync(SHEETS_CONFIG_FILE)) return '';
  try {
    const raw = fs.readFileSync(SHEETS_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.webhookUrl === 'string' && isAllowedSheetsWebhookUrl(parsed.webhookUrl)) {
      return parsed.webhookUrl;
    }
    return '';
  } catch {
    return '';
  }
}

function writeSavedSheetsWebhook(webhookUrl: string): void {
  ensureDataDir();
  fs.writeFileSync(SHEETS_CONFIG_FILE, JSON.stringify({ webhookUrl }, null, 2), 'utf8');
}

function getActiveSheetsWebhook(): string {
  const envWebhook = (process.env.GOOGLE_SHEETS_WEBHOOK_URL || '').trim();
  if (envWebhook && isAllowedSheetsWebhookUrl(envWebhook)) {
    return envWebhook;
  }
  return readSavedSheetsWebhook();
}

async function forwardBookingToSheetsWebhook(
  record: BookingRecord,
  action: 'created' | 'updated'
): Promise<void> {
  const webhookUrl = getActiveSheetsWebhook();
  if (!webhookUrl || !isAllowedSheetsWebhookUrl(webhookUrl)) return;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...record }),
      redirect: 'manual',
      signal: controller.signal,
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (loc && isAllowedSheetsWebhookUrl(loc)) {
        await fetch(loc, { method: 'GET', redirect: 'manual', signal: controller.signal });
      }
    }
  } catch {
    // Non-blocking background sync; booking remains recorded locally
  } finally {
    clearTimeout(timeout);
  }
}

function readAdminCredential(): AdminCredentialStore | null {
  ensureDataDir();
  if (!fs.existsSync(ADMIN_FILE)) return null;
  try {
    const raw = fs.readFileSync(ADMIN_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeAdminCredential(store: AdminCredentialStore): void {
  ensureDataDir();
  fs.writeFileSync(ADMIN_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function hashPasscode(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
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

// Ephemeral in-memory Bearer token session store (24h expiry)
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const activeTokens = new Map<string, number>();

function issueSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeTokens.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = auth.slice('Bearer '.length).trim();
  const expiresAt = activeTokens.get(token);
  if (!expiresAt || expiresAt < Date.now()) {
    activeTokens.delete(token);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const MS_BASE_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/',
  };

  const MS_STATE_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/auth/callback',
  };

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Create a booking request (always starts as Pending)
  app.post('/api/bookings', (req, res) => {
    const body = req.body ?? {};
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const phoneNumber = typeof body.phoneNumber === 'string' ? body.phoneNumber.trim() : '';
    const eventType = body.eventType as EventType;
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : '';
    const expectedGuests = Number(body.expectedGuests);
    const additionalRequirements =
      typeof body.additionalRequirements === 'string'
        ? body.additionalRequirements.trim().slice(0, 1000)
        : '';

    if (fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ error: 'Please provide a valid full name.' });
      return;
    }

    const phoneDigits = normalizeDigits(phoneNumber);
    if (phoneDigits.length < 7 || phoneDigits.length > 18) {
      res.status(400).json({ error: 'Please provide a valid phone number.' });
      return;
    }

    if (!Object.prototype.hasOwnProperty.call(AUTHORITATIVE_PACKAGES, eventType)) {
      res.status(400).json({ error: 'Please select a valid event type.' });
      return;
    }

    if (!isValidFutureOrTodayDate(eventDate)) {
      res.status(400).json({ error: 'Event date cannot be in the past.' });
      return;
    }

    if (!Number.isInteger(expectedGuests) || expectedGuests < 1 || expectedGuests > 50000) {
      res.status(400).json({ error: 'Please enter a valid expected guest count.' });
      return;
    }

    const pkg = AUTHORITATIVE_PACKAGES[eventType];
    const nowIso = new Date().toISOString();
    const requestRef = `ATM-${new Date().getFullYear()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const record: BookingRecord = {
      id: crypto.randomUUID(),
      requestRef,
      fullName,
      phoneNumber,
      eventType,
      eventDate,
      expectedGuests,
      packageId: pkg.packageId,
      packageName: pkg.packageName,
      estimatedPricePkr: pkg.pricePkr,
      additionalRequirements,
      status: 'Pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const existing = readBookings();
    existing.unshift(record);
    writeBookings(existing);
    void forwardBookingToSheetsWebhook(record, 'created');
    const activeMs = getLatestMicrosoftSession();
    if (activeMs) {
      void syncBookingsToOneDriveWorkbook(
        activeMs.sessionId,
        activeMs.entry,
        existing
      ).catch(() => {});
    }

    res.status(201).json({
      booking: record,
      message:
        'Booking request received and recorded as Pending Confirmation. Final booking price and arrangements are subject to confirmation.',
    });
  });

  // Safe status lookup by reference + matching phone digits (prevents leaking other customers' PII)
  app.get('/api/bookings/lookup', (req, res) => {
    const ref = typeof req.query.ref === 'string' ? req.query.ref.trim().toUpperCase() : '';
    const phone = typeof req.query.phone === 'string' ? normalizeDigits(req.query.phone) : '';

    if (!ref || phone.length < 4) {
      res.status(400).json({
        error: 'Provide both your booking reference code and phone number.',
      });
      return;
    }

    const bookings = readBookings();
    const match = bookings.find(
      (b) =>
        b.requestRef.toUpperCase() === ref &&
        normalizeDigits(b.phoneNumber).endsWith(phone.slice(-6))
    );

    if (!match) {
      res.status(404).json({
        error: 'No matching booking request found for that reference and phone number.',
      });
      return;
    }

    res.json({
      booking: {
        requestRef: match.requestRef,
        fullName: match.fullName,
        eventType: match.eventType,
        eventDate: match.eventDate,
        expectedGuests: match.expectedGuests,
        packageName: match.packageName,
        estimatedPricePkr: match.estimatedPricePkr,
        status: match.status,
        createdAt: match.createdAt,
      },
    });
  });

  // Venue Manager / Booking Desk auth status
  app.get('/api/admin/status', (_req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const stored = readAdminCredential();
    res.json({
      configured: Boolean(envPasscode) || Boolean(stored),
      envLocked: Boolean(envPasscode),
    });
  });

  // One-time bootstrap claim when ADMIN_PASSCODE env var is unset
  app.post('/api/admin/setup', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      res.status(409).json({
        error: 'Passcode is already configured via server environment variables.',
      });
      return;
    }
    if (readAdminCredential()) {
      res.status(409).json({ error: 'Booking Desk passcode has already been claimed.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 100) {
      res.status(400).json({ error: 'Passcode must be at least 6 characters.' });
      return;
    }

    const { salt, hash } = hashPasscode(passcode);
    writeAdminCredential({ salt, hash, createdAt: new Date().toISOString() });
    const token = issueSessionToken();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      const envHash = crypto.createHash('sha256').update(envPasscode).digest('hex');
      const inputHash = crypto.createHash('sha256').update(passcode).digest('hex');
      if (!timingSafeMatch(envHash, inputHash)) {
        res.status(401).json({ error: 'Invalid passcode.' });
        return;
      }
      res.json({ token: issueSessionToken() });
      return;
    }

    const stored = readAdminCredential();
    if (!stored) {
      res.status(400).json({ error: 'Booking Desk passcode has not been set up yet.' });
      return;
    }

    const derived = hashPasscode(passcode, stored.salt).hash;
    if (!timingSafeMatch(derived, stored.hash)) {
      res.status(401).json({ error: 'Invalid passcode.' });
      return;
    }

    res.json({ token: issueSessionToken() });
  });

  app.get('/api/admin/bookings', requireAdminAuth, (_req, res) => {
    const bookings = readBookings();
    res.json({ bookings });
  });

  app.get('/api/admin/bookings/export', requireAdminAuth, (_req, res) => {
    const bookings = readBookings();
    const buf = buildExcelBuffer(bookings);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Ameeri_Taj_Mahal_Bookings.xlsx"'
    );
    res.send(buf);
  });

  app.get('/api/admin/sheets-webhook', requireAdminAuth, (_req, res) => {
    const envWebhook = (process.env.GOOGLE_SHEETS_WEBHOOK_URL || '').trim();
    const saved = readSavedSheetsWebhook();
    const configured = Boolean((envWebhook && isAllowedSheetsWebhookUrl(envWebhook)) || saved);
    res.json({
      configured,
      envLocked: Boolean(envWebhook),
      webhookUrl: envWebhook ? '' : saved,
    });
  });

  app.put('/api/admin/sheets-webhook', requireAdminAuth, (req, res) => {
    const envWebhook = (process.env.GOOGLE_SHEETS_WEBHOOK_URL || '').trim();
    if (envWebhook) {
      res.status(409).json({
        error: 'Auto-sync webhook is managed via server environment variables.',
      });
      return;
    }
    const rawUrl = typeof req.body?.webhookUrl === 'string' ? req.body.webhookUrl.trim() : '';
    if (rawUrl && !isAllowedSheetsWebhookUrl(rawUrl)) {
      res.status(400).json({
        error:
          'Enter a valid HTTPS Google Apps Script (script.google.com) or Power Automate (*.logic.azure.com) URL.',
      });
      return;
    }
    writeSavedSheetsWebhook(rawUrl);
    res.json({ ok: true, configured: Boolean(rawUrl), webhookUrl: rawUrl });
  });

  // Microsoft OneDrive Excel OAuth 2.0 Routes
  app.get('/api/microsoft/auth/status', (req, res) => {
    const clientId = (process.env['MICROSOFT_CLIENT_ID'] || '').trim();
    const clientSecret = (process.env['MICROSOFT_CLIENT_SECRET'] || '').trim();
    const sid = req.cookies?.[MS_SESSION_COOKIE_NAME] as string | undefined;
    const session = getMicrosoftSession(sid);
    res.json({
      configured: Boolean(clientId && clientSecret),
      connected: Boolean(session),
      linkedItemId: session?.linkedItemId || DEFAULT_ONEDRIVE_ITEM_ID,
    });
  });

  app.get('/api/microsoft/auth/url', requireAdminAuth, (_req, res) => {
    const clientId = (process.env['MICROSOFT_CLIENT_ID'] || '').trim();
    const clientSecret = (process.env['MICROSOFT_CLIENT_SECRET'] || '').trim();
    if (!clientId || !clientSecret) {
      res.status(500).json({
        error:
          'MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET must be set in Settings > Secrets.',
      });
      return;
    }

    const { state, nonce } = createOAuthState();
    res.cookie(MS_STATE_COOKIE_NAME, nonce, {
      ...MS_STATE_COOKIE_OPTIONS,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: getRedirectUri('/auth/callback'),
      response_mode: 'query',
      scope: MS_SCOPES,
      state,
    });

    res.json({ url: `${MS_AUTHORIZE_URL}?${params.toString()}` });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc =
      typeof req.query['error_description'] === 'string'
        ? req.query['error_description']
        : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[MS_STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(MS_STATE_COOKIE_NAME, MS_STATE_COOKIE_OPTIONS);

    if (error || !code || !consumeOAuthState(state, stateNonce)) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Invalid OAuth state'));
      return;
    }

    try {
      const tokenResp = await fetch(MS_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: (process.env['MICROSOFT_CLIENT_ID'] || '').trim(),
          client_secret: (process.env['MICROSOFT_CLIENT_SECRET'] || '').trim(),
          grant_type: 'authorization_code',
          code,
          redirect_uri: getRedirectUri('/auth/callback'),
          scope: MS_SCOPES,
        }),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error_description?: string;
        error?: string;
      };

      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
      }

      const sessionId = crypto.randomBytes(32).toString('hex');
      saveMicrosoftSession(sessionId, {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        tokenExpiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
        linkedItemId: DEFAULT_ONEDRIVE_ITEM_ID,
      });

      res.cookie(MS_SESSION_COOKIE_NAME, sessionId, {
        ...MS_BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('Microsoft OAuth callback error:', err);
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Microsoft sign-in failed'));
    }
  });

  app.post('/api/microsoft/auth/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const sid = req.cookies?.[MS_SESSION_COOKIE_NAME] as string | undefined;
    deleteMicrosoftSession(sid);
    res.clearCookie(MS_SESSION_COOKIE_NAME, MS_BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  app.post('/api/microsoft/excel/sync', requireAdminAuth, async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const sid = req.cookies?.[MS_SESSION_COOKIE_NAME] as string | undefined;
    const session = getMicrosoftSession(sid);
    if (!sid || !session) {
      res.status(401).json({ error: 'Please connect your Microsoft OneDrive account first.' });
      return;
    }

    try {
      const bookings = readBookings();
      const workbookInput =
        typeof req.body?.workbookUrl === 'string' ? req.body.workbookUrl : undefined;
      const result = await syncBookingsToOneDriveWorkbook(sid, session, bookings, workbookInput);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to sync OneDrive Excel workbook.',
      });
    }
  });

  app.patch('/api/admin/bookings/:id', requireAdminAuth, (req, res) => {
    const id = req.params.id;
    const status = req.body?.status as BookingStatus;
    if (status !== 'Pending' && status !== 'Confirmed' && status !== 'Rejected') {
      res.status(400).json({ error: 'Status must be Pending, Confirmed, or Rejected.' });
      return;
    }

    const bookings = readBookings();
    const index = bookings.findIndex((b) => b.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Booking request not found.' });
      return;
    }

    bookings[index] = {
      ...bookings[index],
      status,
      updatedAt: new Date().toISOString(),
    };
    writeBookings(bookings);
    void forwardBookingToSheetsWebhook(bookings[index], 'updated');
    const activeMs = getLatestMicrosoftSession();
    if (activeMs) {
      void syncBookingsToOneDriveWorkbook(
        activeMs.sessionId,
        activeMs.entry,
        bookings
      ).catch(() => {});
    }
    res.json({ booking: bookings[index] });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ameeri Taj Mahal server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
