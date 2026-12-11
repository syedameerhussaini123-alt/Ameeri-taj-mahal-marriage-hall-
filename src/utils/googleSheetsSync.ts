import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { BookingRecord } from './bookingApi';
import { buildBookingsSheetData } from './excelExport';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

// Strictly keep OAuth access token in memory (never in localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface GoogleSheetTarget {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheetName: string;
}

export function initGoogleSheetsAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleSheets(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Sheets access permission.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getGoogleSheetsAccessToken(): string | null {
  return cachedAccessToken;
}

export async function signOutGoogleSheets(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed.replace(/[^a-zA-Z0-9-_]/g, '');
}

export function isValidAppsScriptWebhookUrl(rawUrl: string): boolean {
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

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<GoogleSheetTarget> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  if (!cleanId) {
    throw new Error('Please enter a valid Google Sheet URL or ID.');
  }

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      cleanId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new Error('Google session expired. Please sign in again.');
    }
    throw new Error('Could not access that Google Sheet. Check the link and permissions.');
  }

  const data = (await res.json()) as {
    spreadsheetId?: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const firstSheetTitle = data.sheets?.[0]?.properties?.title;
  if (!firstSheetTitle) {
    throw new Error('No tabs were found inside that spreadsheet.');
  }

  return {
    spreadsheetId: data.spreadsheetId || cleanId,
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${cleanId}/edit`,
    title: data.properties?.title || 'Ameeri Taj Mahal Bookings',
    sheetName: firstSheetTitle,
  };
}

export async function createBookingsSpreadsheet(
  accessToken: string,
  bookings: BookingRecord[]
): Promise<GoogleSheetTarget> {
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: 'Ameeri Taj Mahal — Bookings',
      },
      sheets: [
        {
          properties: {
            title: 'Bookings',
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  if (!createRes.ok) {
    if (createRes.status === 401) {
      cachedAccessToken = null;
      throw new Error('Google session expired. Please sign in again.');
    }
    throw new Error('Failed to create a new Google Sheet.');
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const sheetName = created.sheets?.[0]?.properties?.title || 'Bookings';
  const target: GoogleSheetTarget = {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title: created.properties?.title || 'Ameeri Taj Mahal — Bookings',
    sheetName,
  };

  await syncBookingsToGoogleSheet(accessToken, target.spreadsheetId, target.sheetName, bookings);
  return target;
}

function escapeSheetTabName(sheetName: string): string {
  return `'${sheetName.replace(/'/g, "''")}'`;
}

export async function syncBookingsToGoogleSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  bookings: BookingRecord[]
): Promise<void> {
  const safeTab = escapeSheetTabName(sheetName);
  const values = buildBookingsSheetData(bookings);

  // Clear existing rows first so updated statuses/deletions remain exact
  const clearRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${safeTab}!A1:L1000`)}:clear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }
  );

  if (!clearRes.ok) {
    if (clearRes.status === 401) {
      cachedAccessToken = null;
      throw new Error('Google session expired. Please sign in again.');
    }
    throw new Error('Unable to clear existing Google Sheet rows before sync.');
  }

  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${safeTab}!A1`)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: `${safeTab}!A1`,
        majorDimension: 'ROWS',
        values,
      }),
    }
  );

  if (!updateRes.ok) {
    throw new Error('Failed to write booking rows into Google Sheets.');
  }
}

export const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "Booking Reference", "Guest Name", "Phone Number", "Event Type",
      "Event Date", "Expected Guests", "Package", "Estimated Price (PKR)",
      "Status", "Additional Requirements", "Submitted At", "Last Updated"
    ]);
  }
  sheet.appendRow([
    data.requestRef || "", data.fullName || "", data.phoneNumber || "",
    data.eventType || "", data.eventDate || "", data.expectedGuests || "",
    data.packageName || "", data.estimatedPricePkr || "", data.status || "Pending",
    data.additionalRequirements || "", data.createdAt || "", data.updatedAt || ""
  ]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
