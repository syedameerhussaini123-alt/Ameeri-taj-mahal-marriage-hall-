import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Clock,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  LayoutList,
  Lock,
  MapPin,
  RefreshCw,
  Table,
  X,
  XCircle,
} from 'lucide-react';
import { formatPkr, VENUE_CONFIG } from '../config/venueConfig';
import {
  type BookingRecord,
  type BookingStatus,
  downloadAdminBookingsExcel,
  fetchAdminBookings,
  getAdminDeskStatus,
  getMicrosoftAuthStatus,
  getMicrosoftAuthUrl,
  getSheetsWebhookConfig,
  loginAdminDesk,
  logoutMicrosoftAuth,
  type MicrosoftAuthStatus,
  saveSheetsWebhookConfig,
  setupAdminDeskPasscode,
  subscribeFirestoreBookings,
  syncBookingsToOneDrive,
  updateAdminBookingStatus,
} from '../utils/bookingApi';
import { exportBookingsToCsv } from '../utils/excelExport';
import {
  APPS_SCRIPT_SNIPPET,
  createBookingsSpreadsheet,
  getGoogleSheetsAccessToken,
  getSpreadsheetMetadata,
  type GoogleSheetTarget,
  initGoogleSheetsAuth,
  signInWithGoogleSheets,
  signOutGoogleSheets,
  syncBookingsToGoogleSheet,
} from '../utils/googleSheetsSync';
import { useFirebase } from './FirebaseProvider';

interface BookingDeskDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const LINKED_SHEET_STORAGE_KEY = 'atm_linked_google_sheet_v1';
const ONEDRIVE_URL_STORAGE_KEY = 'atm_linked_onedrive_url_v1';

export const BookingDeskDrawer: React.FC<BookingDeskDrawerProps> = ({ isOpen, onClose }) => {
  const { authReady, user: firebaseUser, isOwnerAdmin } = useFirebase();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [serverBookings, setServerBookings] = useState<BookingRecord[]>([]);
  const [firestoreBookings, setFirestoreBookings] = useState<BookingRecord[]>([]);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Microsoft OneDrive Excel OAuth state
  const [msStatus, setMsStatus] = useState<MicrosoftAuthStatus>({
    configured: false,
    connected: false,
    linkedItemId: VENUE_CONFIG.contact.oneDriveExcel.itemId,
  });
  const [msBusy, setMsBusy] = useState(false);
  const [msNotice, setMsNotice] = useState<string | null>(null);
  const [msError, setMsError] = useState<string | null>(null);
  const [confirmOneDriveOpen, setConfirmOneDriveOpen] = useState(false);
  const [oneDriveUrl, setOneDriveUrl] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(ONEDRIVE_URL_STORAGE_KEY);
      return saved || VENUE_CONFIG.contact.oneDriveExcel.workbookUrl;
    } catch {
      return VENUE_CONFIG.contact.oneDriveExcel.workbookUrl;
    }
  });
  const oauthPopupRef = useRef<Window | null>(null);
  const oauthPollRef = useRef<number | null>(null);

  // Google Sheets OAuth state (token stays strictly in JS memory via googleSheetsSync)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleNeedsAuth, setGoogleNeedsAuth] = useState(true);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [sheetInput, setSheetInput] = useState('');
  const [sheetTarget, setSheetTarget] = useState<GoogleSheetTarget | null>(() => {
    try {
      const raw = window.localStorage.getItem(LINKED_SHEET_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as GoogleSheetTarget) : null;
    } catch {
      return null;
    }
  });
  const [sheetsNotice, setSheetsNotice] = useState<string | null>(null);
  const [sheetsError, setSheetsError] = useState<string | null>(null);
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);

  // 24/7 Power Automate / Apps Script auto-sync state
  const [autoSyncOpen, setAutoSyncOpen] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEnvLocked, setWebhookEnvLocked] = useState(false);
  const [webhookConfigured, setWebhookConfigured] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);

  useEffect(() => {
    const unsub = initGoogleSheetsAuth(
      (user) => {
        setGoogleUser(user);
        setGoogleNeedsAuth(false);
      },
      () => {
        setGoogleUser(null);
        setGoogleNeedsAuth(true);
      }
    );
    return () => unsub();
  }, []);

  // Listen for Microsoft OAuth callback messages strictly from our own origin & popup window
  useEffect(() => {
    const clearPopupMonitor = () => {
      if (oauthPollRef.current !== null) {
        window.clearInterval(oauthPollRef.current);
        oauthPollRef.current = null;
      }
    };

    const handleOAuthMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (oauthPopupRef.current && event.source !== oauthPopupRef.current) return;

      const payload = event.data as { type?: string; error?: string } | null;
      if (!payload || typeof payload.type !== 'string') return;

      if (payload.type === 'OAUTH_AUTH_SUCCESS') {
        clearPopupMonitor();
        oauthPopupRef.current = null;
        setMsBusy(false);
        setMsError(null);
        setMsNotice('Connected to Microsoft OneDrive Excel.');
        getMicrosoftAuthStatus()
          .then(setMsStatus)
          .catch(() => {});
      } else if (payload.type === 'OAUTH_AUTH_ERROR') {
        clearPopupMonitor();
        oauthPopupRef.current = null;
        setMsBusy(false);
        setMsError(payload.error || 'Microsoft OneDrive sign-in failed.');
      }
    };

    window.addEventListener('message', handleOAuthMessage);
    return () => {
      window.removeEventListener('message', handleOAuthMessage);
      clearPopupMonitor();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setAuthError(null);
    setSheetsError(null);
    setSheetsNotice(null);
    setMsError(null);
    setMsNotice(null);
    getAdminDeskStatus()
      .then((data) => {
        setConfigured(data.configured);
      })
      .catch(() => setConfigured(false));
    getMicrosoftAuthStatus()
      .then(setMsStatus)
      .catch(() => {});
  }, [isOpen]);

  const loadBookings = async (token: string) => {
    setLoading(true);
    try {
      const result = await fetchAdminBookings(token);
      if (!result.ok) {
        if (result.unauthorized) {
          setAuthToken(null);
        }
        setAuthError(result.error);
        return;
      }
      setServerBookings(result.bookings);
    } catch {
      setAuthError('Failed to load booking requests.');
    } finally {
      setLoading(false);
    }
  };

  // Subscribe to Cloud Firestore bookings only when Auth is ready and verified Owner Admin is signed in
  const firebaseUid = firebaseUser?.uid ?? null;
  useEffect(() => {
    if (!isOpen || !authReady || !firebaseUid || !isOwnerAdmin) {
      setFirestoreBookings([]);
      return;
    }
    const unsubscribe = subscribeFirestoreBookings((items) => {
      setFirestoreBookings(items);
    });
    return unsubscribe;
  }, [isOpen, authReady, firebaseUid, isOwnerAdmin]);

  useEffect(() => {
    if (isOpen && authToken) {
      loadBookings(authToken);
      getSheetsWebhookConfig(authToken)
        .then((cfg) => {
          setWebhookConfigured(cfg.configured);
          setWebhookEnvLocked(cfg.envLocked);
          if (cfg.webhookUrl) {
            setWebhookUrl(cfg.webhookUrl);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, authToken]);

  // Merge Cloud Firestore records (primary) with any server/local-only records without duplicates
  const bookings = useMemo(() => {
    const merged = new Map<string, BookingRecord>();
    for (const fb of firestoreBookings) {
      merged.set(fb.requestRef || fb.id, fb);
    }
    for (const sb of serverBookings) {
      const key = sb.requestRef || sb.id;
      if (!merged.has(key)) {
        merged.set(key, sb);
      }
    }
    return Array.from(merged.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  }, [firestoreBookings, serverBookings]);

  const hasDeskAccess = Boolean(authToken) || isOwnerAdmin;

  if (!isOpen) return null;

  const activeOneDriveHref = oneDriveUrl.startsWith('http')
    ? oneDriveUrl
    : VENUE_CONFIG.contact.oneDriveExcel.workbookUrl;

  const persistOneDriveUrl = (nextUrl: string) => {
    setOneDriveUrl(nextUrl);
    try {
      if (nextUrl.trim()) {
        window.localStorage.setItem(ONEDRIVE_URL_STORAGE_KEY, nextUrl.trim());
      } else {
        window.localStorage.removeItem(ONEDRIVE_URL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  };

  const persistLinkedSheet = (target: GoogleSheetTarget | null) => {
    setSheetTarget(target);
    try {
      if (target) {
        window.localStorage.setItem(LINKED_SHEET_STORAGE_KEY, JSON.stringify(target));
      } else {
        window.localStorage.removeItem(LINKED_SHEET_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcode.length < 6) {
      setAuthError('Passcode must be at least 6 characters.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Passcodes do not match.');
      return;
    }
    setLoading(true);
    try {
      const result = await setupAdminDeskPasscode(passcode);
      if (!result.ok) {
        setAuthError(result.error);
        return;
      }
      setAuthToken(result.token);
      setConfigured(true);
      setPasscode('');
      setConfirmPasscode('');
    } catch {
      setAuthError('Unable to save passcode.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      const result = await loginAdminDesk(passcode);
      if (!result.ok) {
        setAuthError(result.error);
        return;
      }
      setAuthToken(result.token);
      setPasscode('');
    } catch {
      setAuthError('Unable to verify passcode.');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (booking: BookingRecord, status: BookingStatus) => {
    if (!hasDeskAccess) return;
    try {
      const result = await updateAdminBookingStatus(authToken, booking, status, isOwnerAdmin);
      if (result.ok) {
        if (booking.source === 'firestore') {
          setFirestoreBookings((prev) =>
            prev.map((item) => (item.id === booking.id ? result.booking : item))
          );
        } else {
          setServerBookings((prev) =>
            prev.map((item) => (item.id === booking.id ? result.booking : item))
          );
        }
      } else {
        setAuthError(result.error);
      }
    } catch {
      setAuthError('Could not update booking status.');
    }
  };

  const handleMicrosoftConnect = async () => {
    if (!authToken) {
      setMsError(
        'Enter your Manager Passcode once to unlock Microsoft OneDrive OAuth sync on the Node server.'
      );
      return;
    }
    setMsError(null);
    setMsNotice(null);
    setMsBusy(true);
    try {
      const authUrlRes = await getMicrosoftAuthUrl(authToken);
      if (!authUrlRes.ok) {
        setMsError(authUrlRes.error);
        setMsBusy(false);
        return;
      }

      const popup = window.open(authUrlRes.url, 'oauth_popup', 'width=520,height=640');
      if (!popup) {
        setMsError('Pop-up blocked. Please allow pop-ups in your browser and try again.');
        setMsBusy(false);
        return;
      }
      oauthPopupRef.current = popup;

      if (oauthPollRef.current !== null) {
        window.clearInterval(oauthPollRef.current);
      }
      oauthPollRef.current = window.setInterval(() => {
        if (popup.closed) {
          if (oauthPollRef.current !== null) {
            window.clearInterval(oauthPollRef.current);
            oauthPollRef.current = null;
          }
          oauthPopupRef.current = null;
          setMsBusy(false);
          getMicrosoftAuthStatus()
            .then(setMsStatus)
            .catch(() => {});
        }
      }, 500);
    } catch {
      setMsError('Unable to start Microsoft OneDrive authorization.');
      setMsBusy(false);
    }
  };

  const handleMicrosoftDisconnect = async () => {
    setMsError(null);
    setMsNotice(null);
    await logoutMicrosoftAuth();
    setMsStatus((prev) => ({ ...prev, connected: false }));
    setMsNotice('Disconnected Microsoft OneDrive session.');
  };

  const handleConfirmOneDriveSync = async () => {
    if (!authToken) return;
    setMsError(null);
    setMsNotice(null);
    setMsBusy(true);
    try {
      const result = await syncBookingsToOneDrive(authToken, oneDriveUrl);
      setConfirmOneDriveOpen(false);
      if (!result.ok) {
        setMsError(result.error);
        return;
      }
      setMsNotice(
        `Synced ${result.rowCount} booking(s) directly to your OneDrive Excel tab "${result.sheetName}".`
      );
    } catch {
      setConfirmOneDriveOpen(false);
      setMsError('Could not sync rows to OneDrive Excel.');
    } finally {
      setMsBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSheetsError(null);
    setSheetsNotice(null);
    setGoogleBusy(true);
    try {
      const { user } = await signInWithGoogleSheets();
      setGoogleUser(user);
      setGoogleNeedsAuth(false);
      setSheetsNotice('Connected to Google Sheets.');
    } catch (err) {
      setSheetsError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setSheetsError(null);
    setSheetsNotice(null);
    await signOutGoogleSheets();
    setGoogleUser(null);
    setGoogleNeedsAuth(true);
  };

  const handleCreateGoogleSheet = async () => {
    const token = getGoogleSheetsAccessToken();
    if (!token) {
      setGoogleNeedsAuth(true);
      return;
    }
    setSheetsError(null);
    setSheetsNotice(null);
    setGoogleBusy(true);
    try {
      const created = await createBookingsSpreadsheet(token, bookings);
      persistLinkedSheet(created);
      setSheetsNotice(
        `Created "${created.title}" and synced ${bookings.length} booking(s).`
      );
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Failed to create Google Sheet.');
      if (!getGoogleSheetsAccessToken()) setGoogleNeedsAuth(true);
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleConnectExistingSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getGoogleSheetsAccessToken();
    if (!token) {
      setGoogleNeedsAuth(true);
      return;
    }
    setSheetsError(null);
    setSheetsNotice(null);
    setGoogleBusy(true);
    try {
      const meta = await getSpreadsheetMetadata(token, sheetInput);
      persistLinkedSheet(meta);
      setSheetInput('');
      setSheetsNotice(`Linked "${meta.title}" (tab "${meta.sheetName}").`);
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Unable to link spreadsheet.');
      if (!getGoogleSheetsAccessToken()) setGoogleNeedsAuth(true);
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleConfirmSheetSync = async () => {
    if (!sheetTarget) return;
    const token = getGoogleSheetsAccessToken();
    if (!token) {
      setConfirmSyncOpen(false);
      setGoogleNeedsAuth(true);
      return;
    }
    setSheetsError(null);
    setSheetsNotice(null);
    setGoogleBusy(true);
    try {
      await syncBookingsToGoogleSheet(
        token,
        sheetTarget.spreadsheetId,
        sheetTarget.sheetName,
        bookings
      );
      setConfirmSyncOpen(false);
      setSheetsNotice(
        `Synced ${bookings.length} booking(s) to "${sheetTarget.title}" (${sheetTarget.sheetName}).`
      );
    } catch (err) {
      setConfirmSyncOpen(false);
      setSheetsError(err instanceof Error ? err.message : 'Failed to sync Google Sheet.');
      if (!getGoogleSheetsAccessToken()) setGoogleNeedsAuth(true);
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasDeskAccess) return;
    setSheetsError(null);
    setSheetsNotice(null);
    const res = await saveSheetsWebhookConfig(authToken, webhookUrl);
    if (!res.ok) {
      setSheetsError(res.error);
      return;
    }
    setWebhookConfigured(res.configured);
    setWebhookUrl(res.webhookUrl);
    setSheetsNotice(
      res.configured
        ? '24/7 Excel / Sheets auto-sync webhook saved.'
        : '24/7 auto-sync webhook cleared.'
    );
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setScriptCopied(true);
      window.setTimeout(() => setScriptCopied(false), 2500);
    } catch {
      setSheetsError('Could not copy script automatically.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141414]/75"
      role="dialog"
      aria-modal="true"
      aria-label="Excel Sheet and Venue Booking Desk"
    >
      <div className="w-full max-w-3xl bg-[#efece6] text-[#141414] h-full overflow-y-auto border-l border-[rgba(20,20,20,0.22)] flex flex-col">
        <div
          className="h-[3px] w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #ffb347 0%, #ff8a3d 35%, #ff5a5f 70%, #ff3d8b 100%)',
          }}
        />
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[rgba(20,20,20,0.12)]">
          <div>
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#ff5a5f]" aria-hidden="true" />
              <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#141414]">
                Excel Sheet &amp; Booking Desk
              </h2>
            </div>
            <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-[rgba(20,20,20,0.6)]">
              <MapPin className="w-3.5 h-3.5 text-[#ff5a5f] shrink-0" aria-hidden="true" />
              <span>{VENUE_CONFIG.contact.address}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking desk"
            className="p-2 border border-[rgba(20,20,20,0.16)] text-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex-1">
          {!hasDeskAccess ? (
            <div className="max-w-lg mx-auto mt-4 space-y-5">
              {/* Non-PII Direct Link to User's OneDrive Excel Workbook */}
              <div className="p-4 bg-white border border-[rgba(20,20,20,0.2)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-[#ff5a5f]" aria-hidden="true" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414]">
                      Linked Microsoft OneDrive Excel
                    </span>
                  </div>
                  <a
                    href={activeOneDriveHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141414] text-[#efece6] font-mono text-[10px] uppercase tracking-[0.05em] hover:bg-[#ff5a5f] transition-colors"
                  >
                    <span>Open OneDrive Excel</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
                <p className="text-xs text-[rgba(20,20,20,0.68)] leading-relaxed">
                  Guest names, phone numbers, and booking rows inside Cloud Firestore &amp; Excel
                  are protected. Sign in below with Google (Cloud Firestore Desk) or your manager
                  passcode.
                </p>
              </div>

              {/* Cloud Firestore Owner Sign-In (Works Across Netlify, Desktop & Mobile) */}
              <div className="p-4 bg-white border border-[rgba(20,20,20,0.2)] space-y-3">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#ff5a5f]" aria-hidden="true" />
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414]">
                    Cloud Firestore Database Desk
                  </span>
                </div>
                {firebaseUser && !isOwnerAdmin ? (
                  <div className="space-y-2 text-xs text-[rgba(20,20,20,0.75)]">
                    <p>
                      Signed in as <strong>{firebaseUser.email || 'Google user'}</strong>. Cloud
                      Firestore booking access requires the venue owner Google account or your
                      manager passcode below.
                    </p>
                    <button
                      type="button"
                      onClick={handleGoogleSignOut}
                      className="font-mono text-[10px] uppercase underline text-[#141414] hover:text-[#ff5a5f] cursor-pointer"
                    >
                      Sign Out &amp; Switch Account
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[rgba(20,20,20,0.72)] leading-relaxed max-w-xs">
                      Sign in with your venue owner Google account to view live Cloud Firestore
                      bookings from any device (including Netlify).
                    </p>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={googleBusy}
                      className="gsi-material-button"
                    >
                      <div className="gsi-material-button-state" />
                      <div className="gsi-material-button-content-wrapper">
                        <div className="gsi-material-button-icon">
                          <svg
                            version="1.1"
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 48 48"
                            className="block"
                          >
                            <path
                              fill="#EA4335"
                              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                            />
                            <path
                              fill="#4285F4"
                              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                            />
                            <path
                              fill="#34A853"
                              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                            />
                            <path fill="none" d="M0 0h48v48H0z" />
                          </svg>
                        </div>
                        <span className="gsi-material-button-contents">
                          {googleBusy ? 'Connecting...' : 'Sign in with Google'}
                        </span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-3 text-xs bg-[#ff5a5f]/10 border border-[#ff5a5f] text-[#141414]"
                >
                  {authError}
                </div>
              )}

              {configured === false ? (
                <form onSubmit={handleSetup} className="space-y-4">
                  <p className="text-sm text-[rgba(20,20,20,0.72)] leading-relaxed">
                    First-time setup: Create a manager passcode (minimum 6 characters) to unlock
                    the live Excel Table view, booking approvals, and OneDrive / Google Sheets sync.
                  </p>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.6)] mb-1">
                      Create Manager Passcode
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.6)] mb-1">
                      Confirm Passcode
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-[#141414] text-[#efece6] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-[#ff5a5f] transition-colors cursor-pointer"
                  >
                    {loading ? 'Saving...' : 'Claim Excel & Desk Access'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <p className="text-sm text-[rgba(20,20,20,0.72)]">
                    Sign in with your venue manager passcode to view the Excel booking table,
                    download <strong>.xlsx</strong>, or sync with OneDrive Excel &amp; Google Sheets.
                  </p>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.6)] mb-1">
                      Manager Passcode
                    </label>
                    <input
                      type="password"
                      required
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-[#141414] text-[#efece6] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-[#ff5a5f] transition-colors cursor-pointer"
                  >
                    {loading ? 'Verifying...' : 'Unlock Excel Sheet & Desk'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Microsoft OneDrive Excel Integration Card */}
              <div className="p-4 bg-white border border-[rgba(20,20,20,0.18)] space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(20,20,20,0.1)] pb-3">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-[#ff5a5f]" aria-hidden="true" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414]">
                      Microsoft OneDrive Excel Workbook
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={activeOneDriveHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141414] text-[#efece6] font-mono text-[10px] uppercase tracking-[0.05em] hover:bg-[#ff5a5f] transition-colors"
                    >
                      <span>Open My OneDrive Excel</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadAdminBookingsExcel(authToken, bookings)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[rgba(20,20,20,0.24)] bg-[#efece6] text-[#141414] font-mono text-[10px] uppercase tracking-[0.05em] hover:border-[#141414] transition-colors cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download .xlsx</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportBookingsToCsv(bookings)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[rgba(20,20,20,0.24)] bg-[#efece6] text-[#141414] font-mono text-[10px] uppercase tracking-[0.05em] hover:border-[#141414] transition-colors cursor-pointer"
                    >
                      <Table className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>CSV</span>
                    </button>
                  </div>
                </div>

                {msError && (
                  <div
                    role="alert"
                    className="p-2.5 text-xs bg-[#ff5a5f]/10 border border-[#ff5a5f] text-[#141414]"
                  >
                    {msError}
                  </div>
                )}

                {msNotice && (
                  <div className="p-2.5 text-xs bg-[#ffb347]/20 border border-[#ff8a3d] text-[#141414]">
                    {msNotice}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="block font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.6)]">
                    Target OneDrive Excel URL or Doc ID
                  </label>
                  <input
                    type="url"
                    value={oneDriveUrl}
                    onChange={(e) => persistOneDriveUrl(e.target.value)}
                    placeholder={VENUE_CONFIG.contact.oneDriveExcel.workbookUrl}
                    className="w-full px-3 py-2 bg-[#efece6] border border-[rgba(20,20,20,0.22)] text-xs text-[#141414] focus:outline-none focus:border-[#141414]"
                  />
                </div>

                {msStatus.connected ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="font-mono text-[11px] text-[#141414]">
                      OneDrive Status: <strong>Connected · Auto-Sync Active</strong>
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={msBusy}
                        onClick={() => setConfirmOneDriveOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141414] text-[#efece6] font-mono text-[10px] uppercase tracking-[0.05em] hover:bg-[#ff5a5f] transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {msBusy
                            ? 'Syncing...'
                            : `Sync ${bookings.length} Row(s) to OneDrive Excel`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleMicrosoftDisconnect}
                        className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.6)] underline hover:text-[#141414] cursor-pointer"
                      >
                        Disconnect
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      disabled={msBusy}
                      onClick={handleMicrosoftConnect}
                      className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#141414] text-[#efece6] font-mono text-[10px] uppercase tracking-[0.06em] hover:bg-[#ff5a5f] transition-colors cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {msBusy ? 'Connecting Microsoft...' : 'Connect Microsoft OneDrive Excel'}
                      </span>
                    </button>
                    {!msStatus.configured && (
                      <span className="text-[11px] text-[rgba(20,20,20,0.65)]">
                        Requires <code className="font-mono">MICROSOFT_CLIENT_ID</code> &amp;{' '}
                        <code className="font-mono">MICROSOFT_CLIENT_SECRET</code> in Secrets, or
                        use 24/7 Power Automate below.
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Google Sheets + 24/7 Power Automate / Apps Script Auto-Sync */}
              <div className="p-4 bg-white border border-[rgba(20,20,20,0.18)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(20,20,20,0.1)] pb-3">
                  <div className="flex items-center gap-2">
                    <Table className="w-4 h-4 text-[#ff5a5f]" aria-hidden="true" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414]">
                      Google Sheets &amp; 24/7 Auto-Sync
                    </span>
                  </div>
                </div>

                {sheetsError && (
                  <div
                    role="alert"
                    className="p-2.5 text-xs bg-[#ff5a5f]/10 border border-[#ff5a5f] text-[#141414]"
                  >
                    {sheetsError}
                  </div>
                )}

                {sheetsNotice && (
                  <div className="p-2.5 text-xs bg-[#ffb347]/20 border border-[#ff8a3d] text-[#141414]">
                    {sheetsNotice}
                  </div>
                )}

                {googleNeedsAuth ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[rgba(20,20,20,0.72)] leading-relaxed max-w-md">
                      Optional: Sign in with Google to sync bookings to a live Google Sheet as well.
                    </p>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={googleBusy}
                      className="gsi-material-button"
                    >
                      <div className="gsi-material-button-state" />
                      <div className="gsi-material-button-content-wrapper">
                        <div className="gsi-material-button-icon">
                          <svg
                            version="1.1"
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 48 48"
                            className="block"
                          >
                            <path
                              fill="#EA4335"
                              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                            />
                            <path
                              fill="#4285F4"
                              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                            />
                            <path
                              fill="#34A853"
                              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                            />
                            <path fill="none" d="M0 0h48v48H0z" />
                          </svg>
                        </div>
                        <span className="gsi-material-button-contents">
                          {googleBusy ? 'Connecting...' : 'Sign in with Google'}
                        </span>
                      </div>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[11px] text-[#141414]">
                        Google: <strong>{googleUser?.email || 'Connected'}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={handleGoogleSignOut}
                        className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.6)] underline hover:text-[#141414] cursor-pointer"
                      >
                        Sign Out
                      </button>
                    </div>

                    {sheetTarget ? (
                      <div className="p-3 bg-[#efece6] border border-[rgba(20,20,20,0.16)] space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.58)]">
                              Linked Google Sheet (Tab: {sheetTarget.sheetName})
                            </p>
                            <p className="text-sm font-medium text-[#141414]">
                              {sheetTarget.title}
                            </p>
                          </div>
                          <a
                            href={sheetTarget.spreadsheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#ff5a5f] hover:underline shrink-0"
                          >
                            <span>Open Sheet</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={googleBusy}
                            onClick={() => setConfirmSyncOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141414] text-[#efece6] font-mono text-[10px] uppercase tracking-[0.05em] hover:bg-[#ff5a5f] transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" aria-hidden="true" />
                            <span>Sync {bookings.length} Booking(s)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => persistLinkedSheet(null)}
                            className="px-2.5 py-1.5 border border-[rgba(20,20,20,0.2)] font-mono text-[10px] uppercase text-[#141414] hover:border-[#141414] cursor-pointer"
                          >
                            Change Sheet
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <button
                          type="button"
                          disabled={googleBusy}
                          onClick={handleCreateGoogleSheet}
                          className="w-full py-2.5 px-3 bg-[#141414] text-[#efece6] font-mono text-[10px] uppercase tracking-[0.06em] hover:bg-[#ff5a5f] transition-colors cursor-pointer"
                        >
                          {googleBusy
                            ? 'Creating Sheet...'
                            : 'Create New "Ameeri Taj Mahal — Bookings" Google Sheet'}
                        </button>

                        <form onSubmit={handleConnectExistingSheet} className="flex gap-2">
                          <input
                            type="text"
                            required
                            value={sheetInput}
                            onChange={(e) => setSheetInput(e.target.value)}
                            placeholder="Or paste existing Google Sheet URL / ID..."
                            className="flex-1 px-3 py-2 bg-[#efece6] border border-[rgba(20,20,20,0.22)] text-xs text-[#141414] focus:outline-none focus:border-[#141414]"
                          />
                          <button
                            type="submit"
                            disabled={googleBusy}
                            className="px-3 py-2 border border-[#141414] font-mono text-[10px] uppercase tracking-[0.05em] text-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors cursor-pointer shrink-0"
                          >
                            Link
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )}

                {/* 24/7 Automatic Append Setup (Power Automate / Apps Script Webhook) */}
                <div className="pt-2 border-t border-[rgba(20,20,20,0.1)]">
                  <button
                    type="button"
                    onClick={() => setAutoSyncOpen((v) => !v)}
                    className="w-full flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.72)] hover:text-[#141414] cursor-pointer"
                  >
                    <span>
                      24/7 Public Auto-Sync (Power Automate / Apps Script){' '}
                      {webhookConfigured ? '· Active' : '· Optional'}
                    </span>
                    <span>{autoSyncOpen ? 'Hide' : 'Configure'}</span>
                  </button>

                  {autoSyncOpen && (
                    <div className="mt-3 space-y-2.5 text-xs text-[rgba(20,20,20,0.75)]">
                      <p className="leading-relaxed">
                        Want every public customer order to append straight into your{' '}
                        <strong>OneDrive Excel workbook</strong> (or Google Sheet) 24/7 even on
                        static Netlify hosting? Paste either your{' '}
                        <strong>Microsoft Power Automate HTTP Trigger URL</strong>{' '}
                        (<code className="font-mono">https://*.logic.azure.com/...</code>) or your{' '}
                        <strong>Google Apps Script Web App URL</strong>:
                      </p>

                      <button
                        type="button"
                        onClick={handleCopyAppsScript}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[rgba(20,20,20,0.24)] bg-[#efece6] font-mono text-[10px] uppercase text-[#141414] hover:border-[#141414] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>{scriptCopied ? 'Script Copied!' : 'Copy Google Apps Script Code'}</span>
                      </button>

                      {webhookEnvLocked ? (
                        <p className="font-mono text-[10px] uppercase text-[#141414]">
                          Auto-sync webhook is configured via server environment variables.
                        </p>
                      ) : (
                        <form onSubmit={handleSaveWebhook} className="flex gap-2">
                          <input
                            type="url"
                            value={webhookUrl}
                            onChange={(e) => setWebhookUrl(e.target.value)}
                            placeholder="https://prod-xx.logic.azure.com/... or https://script.google.com/macros/s/.../exec"
                            className="flex-1 px-3 py-2 bg-[#efece6] border border-[rgba(20,20,20,0.22)] text-xs text-[#141414] focus:outline-none focus:border-[#141414]"
                          />
                          <button
                            type="submit"
                            className="px-3 py-2 bg-[#141414] text-[#efece6] font-mono text-[10px] uppercase hover:bg-[#ff5a5f] transition-colors cursor-pointer shrink-0"
                          >
                            Save
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Submitted Requests Header + Excel Table / Cards View Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.6)]">
                    Bookings Sheet ({bookings.length})
                  </p>
                  {isOwnerAdmin && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 border border-[rgba(20,20,20,0.2)] bg-white font-mono text-[9px] uppercase tracking-[0.05em] text-[#141414]">
                      <Database className="w-2.5 h-2.5 text-[#ff5a5f]" aria-hidden="true" />
                      <span>Cloud Firestore Live</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div
                    role="group"
                    aria-label="Booking list view mode"
                    className="inline-flex border border-[rgba(20,20,20,0.22)] bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.05em] cursor-pointer transition-colors ${
                        viewMode === 'table'
                          ? 'bg-[#141414] text-[#efece6]'
                          : 'text-[#141414] hover:bg-[#efece6]'
                      }`}
                    >
                      <Table className="w-3 h-3" aria-hidden="true" />
                      <span>Excel Table</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('cards')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.05em] cursor-pointer transition-colors ${
                        viewMode === 'cards'
                          ? 'bg-[#141414] text-[#efece6]'
                          : 'text-[#141414] hover:bg-[#efece6]'
                      }`}
                    >
                      <LayoutList className="w-3 h-3" aria-hidden="true" />
                      <span>Cards</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthToken(null);
                      if (isOwnerAdmin) {
                        void handleGoogleSignOut();
                      }
                    }}
                    className="font-mono text-[11px] uppercase text-[rgba(20,20,20,0.6)] underline hover:text-[#141414] cursor-pointer"
                  >
                    Lock Desk
                  </button>
                </div>
              </div>

              {loading && bookings.length === 0 ? (
                <p className="text-sm text-[rgba(20,20,20,0.6)]">Loading requests...</p>
              ) : bookings.length === 0 ? (
                <div className="p-6 border border-[rgba(20,20,20,0.16)] bg-white/60 text-center text-sm text-[rgba(20,20,20,0.65)]">
                  No booking requests have been submitted yet. Submit a booking via &ldquo;BOOK NOW&rdquo;
                  to see it appear immediately in this Excel sheet.
                </div>
              ) : viewMode === 'table' ? (
                <div className="border border-[rgba(20,20,20,0.22)] bg-white overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                      <tr className="bg-[#141414] text-[#efece6] font-mono text-[10px] uppercase tracking-[0.05em]">
                        <th className="py-2.5 px-3 border-r border-white/15">Ref</th>
                        <th className="py-2.5 px-3 border-r border-white/15">Guest Name</th>
                        <th className="py-2.5 px-3 border-r border-white/15">Phone</th>
                        <th className="py-2.5 px-3 border-r border-white/15">Event</th>
                        <th className="py-2.5 px-3 border-r border-white/15">Date</th>
                        <th className="py-2.5 px-3 border-r border-white/15 text-right">Guests</th>
                        <th className="py-2.5 px-3 border-r border-white/15">Package</th>
                        <th className="py-2.5 px-3 border-r border-white/15 text-right">PKR</th>
                        <th className="py-2.5 px-3 border-r border-white/15">Status</th>
                        <th className="py-2.5 px-3 border-r border-white/15">Notes</th>
                        <th className="py-2.5 px-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs text-[#141414]">
                      {bookings.map((item, idx) => (
                        <tr
                          key={item.id}
                          className={`border-t border-[rgba(20,20,20,0.12)] ${
                            idx % 2 === 1 ? 'bg-[#efece6]/45' : 'bg-white'
                          }`}
                        >
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] font-mono text-[11px] tabular-nums whitespace-nowrap">
                            {item.requestRef}
                          </td>
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] font-medium whitespace-nowrap">
                            {item.fullName}
                          </td>
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] font-mono text-[11px] tabular-nums whitespace-nowrap">
                            {item.phoneNumber}
                          </td>
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] capitalize whitespace-nowrap">
                            {item.eventType}
                          </td>
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] font-mono text-[11px] tabular-nums whitespace-nowrap">
                            {item.eventDate}
                          </td>
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] font-mono text-[11px] tabular-nums text-right">
                            {item.expectedGuests}
                          </td>
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] whitespace-nowrap">
                            {item.packageName}
                          </td>
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] font-mono text-[11px] tabular-nums text-right whitespace-nowrap">
                            {item.estimatedPricePkr.toLocaleString('en-PK')}
                          </td>
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] whitespace-nowrap">
                            <span
                              className={`font-mono text-[10px] uppercase tracking-[0.05em] ${
                                item.status === 'Confirmed'
                                  ? 'text-[#141414] font-semibold'
                                  : item.status === 'Rejected'
                                  ? 'text-[#ff3d8b] font-semibold'
                                  : 'text-[#ff8a3d] font-semibold'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 border-r border-[rgba(20,20,20,0.1)] max-w-[180px] truncate">
                            {item.additionalRequirements || '—'}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                title="Set Pending"
                                onClick={() => updateStatus(item, 'Pending')}
                                className="p-1 border border-[rgba(20,20,20,0.2)] bg-[#efece6] hover:border-[#141414] cursor-pointer"
                              >
                                <Clock className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Confirm"
                                onClick={() => updateStatus(item, 'Confirmed')}
                                className="p-1 bg-[#141414] text-[#efece6] hover:bg-[#ff5a5f] cursor-pointer"
                              >
                                <Check className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Reject"
                                onClick={() => updateStatus(item, 'Rejected')}
                                className="p-1 bg-[#ff3d8b] text-[#efece6] hover:opacity-90 cursor-pointer"
                              >
                                <XCircle className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-3">
                  {bookings.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 bg-white border border-[rgba(20,20,20,0.16)] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-medium text-[#141414] tabular-nums">
                          {item.requestRef}
                        </span>
                        <span
                          className={`font-mono text-[11px] uppercase tracking-[0.06em] ${
                            item.status === 'Confirmed'
                              ? 'text-[#141414]'
                              : item.status === 'Rejected'
                              ? 'text-[#ff3d8b]'
                              : 'text-[#ff8a3d]'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div>
                        <p className="font-display text-xl text-[#141414]">{item.fullName}</p>
                        <p className="font-mono text-[11px] text-[rgba(20,20,20,0.6)] tabular-nums">
                          {item.phoneNumber} &middot; {item.eventDate} &middot; {item.expectedGuests}{' '}
                          Guests
                        </p>
                        <p className="text-xs font-medium text-[#141414] mt-1">
                          {item.packageName} &middot;{' '}
                          <span className="tabular-nums">{formatPkr(item.estimatedPricePkr)}</span>
                        </p>
                        {item.additionalRequirements && (
                          <p className="text-xs text-[rgba(20,20,20,0.68)] mt-1 italic">
                            &ldquo;{item.additionalRequirements}&rdquo;
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[rgba(20,20,20,0.1)]">
                        <button
                          type="button"
                          onClick={() => updateStatus(item, 'Pending')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10px] uppercase border border-[rgba(20,20,20,0.2)] bg-[#efece6] hover:border-[#141414] cursor-pointer"
                        >
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          Pending
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(item, 'Confirmed')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10px] uppercase bg-[#141414] text-[#efece6] hover:bg-[#ff5a5f] cursor-pointer"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(item, 'Rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10px] uppercase bg-[#ff3d8b] text-[#efece6] hover:opacity-90 cursor-pointer"
                        >
                          <XCircle className="w-3 h-3" aria-hidden="true" />
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Dialog Before Writing to OneDrive Excel */}
      {confirmOneDriveOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#141414]/80"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="onedrive-confirm-title"
        >
          <div className="max-w-md w-full bg-[#efece6] border border-[#141414] p-6 space-y-4">
            <h3
              id="onedrive-confirm-title"
              className="font-display text-2xl font-medium text-[#141414]"
            >
              Sync Bookings to OneDrive Excel?
            </h3>
            <p className="text-sm text-[rgba(20,20,20,0.78)] leading-relaxed">
              This will update your linked Microsoft OneDrive Excel workbook with all{' '}
              <strong>{bookings.length}</strong> booking record(s) (references, guest names, phone
              numbers, event dates, packages, PKR prices, and statuses).
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={msBusy}
                onClick={() => setConfirmOneDriveOpen(false)}
                className="px-4 py-2 border border-[rgba(20,20,20,0.28)] font-mono text-[11px] uppercase tracking-[0.05em] text-[#141414] hover:border-[#141414] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={msBusy}
                onClick={handleConfirmOneDriveSync}
                className="px-4 py-2 bg-[#141414] text-[#efece6] font-mono text-[11px] uppercase tracking-[0.05em] hover:bg-[#ff5a5f] transition-colors cursor-pointer"
              >
                {msBusy ? 'Syncing...' : 'Confirm Sync'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Dialog Before Updating Google Sheet */}
      {confirmSyncOpen && sheetTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#141414]/80"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="sync-confirm-title"
        >
          <div className="max-w-md w-full bg-[#efece6] border border-[#141414] p-6 space-y-4">
            <h3 id="sync-confirm-title" className="font-display text-2xl font-medium text-[#141414]">
              Sync Bookings to Google Sheet?
            </h3>
            <p className="text-sm text-[rgba(20,20,20,0.78)] leading-relaxed">
              This will update tab <strong>{sheetTarget.sheetName}</strong> in{' '}
              <strong>{sheetTarget.title}</strong> with all{' '}
              <strong>{bookings.length}</strong> booking record(s) (references, guest names, phone
              numbers, event dates, packages, PKR prices, and statuses).
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={googleBusy}
                onClick={() => setConfirmSyncOpen(false)}
                className="px-4 py-2 border border-[rgba(20,20,20,0.28)] font-mono text-[11px] uppercase tracking-[0.05em] text-[#141414] hover:border-[#141414] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={googleBusy}
                onClick={handleConfirmSheetSync}
                className="px-4 py-2 bg-[#141414] text-[#efece6] font-mono text-[11px] uppercase tracking-[0.05em] hover:bg-[#ff5a5f] transition-colors cursor-pointer"
              >
                {googleBusy ? 'Syncing...' : 'Confirm Sync'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

