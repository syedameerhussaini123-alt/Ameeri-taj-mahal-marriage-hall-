import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { buildBookingsXlsxBytes } from './src/utils/excelExport.ts';

dotenv.config();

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
    return (
      parsed.hostname === 'script.google.com' ||
      parsed.hostname === 'script.googleusercontent.com'
    );
  } catch {
    return false;
  }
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
  app.use(express.json({ limit: '100kb' }));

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
        error: 'Google Sheets webhook is managed via server environment variables.',
      });
      return;
    }
    const rawUrl = typeof req.body?.webhookUrl === 'string' ? req.body.webhookUrl.trim() : '';
    if (rawUrl && !isAllowedSheetsWebhookUrl(rawUrl)) {
      res.status(400).json({
        error:
          'Enter a valid HTTPS Google Apps Script Web App URL (https://script.google.com/...).',
      });
      return;
    }
    writeSavedSheetsWebhook(rawUrl);
    res.json({ ok: true, configured: Boolean(rawUrl), webhookUrl: rawUrl });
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
