import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileSpreadsheet,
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
  getSheetsWebhookConfig,
  loginAdminDesk,
  saveSheetsWebhookConfig,
  setupAdminDeskPasscode,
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

interface BookingDeskDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const LINKED_SHEET_STORAGE_KEY = 'atm_linked_google_sheet_v1';

export const BookingDeskDrawer: React.FC<BookingDeskDrawerProps> = ({ isOpen, onClose }) => {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);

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

  // 24/7 Apps Script auto-sync state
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

  useEffect(() => {
    if (!isOpen) return;
    setAuthError(null);
    setSheetsError(null);
    setSheetsNotice(null);
    getAdminDeskStatus()
      .then((data) => {
        setConfigured(data.configured);
      })
      .catch(() => setConfigured(false));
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
      setBookings(result.bookings);
    } catch {
      setAuthError('Failed to load booking requests.');
    } finally {
      setLoading(false);
    }
  };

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

  if (!isOpen) return null;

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

  const updateStatus = async (id: string, status: BookingStatus) => {
    if (!authToken) return;
    try {
      const result = await updateAdminBookingStatus(authToken, id, status);
      if (result.ok) {
        setBookings((prev) => prev.map((item) => (item.id === id ? result.booking : item)));
      } else {
        setAuthError(result.error);
      }
    } catch {
      setAuthError('Could not update booking status.');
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
    if (!authToken) return;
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
        ? '24/7 Google Sheets auto-sync webhook saved.'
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
      aria-label="Venue Booking Desk"
    >
      <div className="w-full max-w-xl bg-[#efece6] text-[#141414] h-full overflow-y-auto border-l border-[rgba(20,20,20,0.22)] flex flex-col">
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
                Venue Booking Desk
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
          {!authToken ? (
            <div className="max-w-md mx-auto mt-6 space-y-5">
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
                    booking request approvals, Excel exports, and Google Sheets sync.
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
                    {loading ? 'Saving...' : 'Claim Booking Desk Access'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <p className="text-sm text-[rgba(20,20,20,0.72)]">
                    Sign in with your venue manager passcode to review bookings, download Excel
                    sheets, and sync to Google Sheets.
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
                    {loading ? 'Verifying...' : 'Sign In'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Excel & CSV Export + Google Sheets Controls */}
              <div className="p-4 bg-white border border-[rgba(20,20,20,0.18)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(20,20,20,0.1)] pb-3">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-[#ff5a5f]" aria-hidden="true" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414]">
                      Excel &amp; Google Sheets Sync
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadAdminBookingsExcel(authToken, bookings)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141414] text-[#efece6] font-mono text-[10px] uppercase tracking-[0.05em] hover:bg-[#ff5a5f] transition-colors cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Excel (.xlsx)</span>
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
                  <div className="space-y-2.5">
                    <p className="text-xs text-[rgba(20,20,20,0.72)] leading-relaxed">
                      Sign in with Google to create or connect a live Google Sheet and sync all
                      submitted customer bookings directly into your spreadsheet.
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
                              Linked Spreadsheet (Tab: {sheetTarget.sheetName})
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

                {/* 24/7 Automatic Append Setup (Apps Script Webhook) */}
                <div className="pt-2 border-t border-[rgba(20,20,20,0.1)]">
                  <button
                    type="button"
                    onClick={() => setAutoSyncOpen((v) => !v)}
                    className="w-full flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.72)] hover:text-[#141414] cursor-pointer"
                  >
                    <span>
                      24/7 Public Auto-Sync (Apps Script){' '}
                      {webhookConfigured ? '· Active' : '· Optional'}
                    </span>
                    <span>{autoSyncOpen ? 'Hide' : 'Configure'}</span>
                  </button>

                  {autoSyncOpen && (
                    <div className="mt-3 space-y-2.5 text-xs text-[rgba(20,20,20,0.75)]">
                      <p className="leading-relaxed">
                        Want every public customer order to append to your Google Sheet
                        automatically 24/7 (even when you are offline or on Netlify)? Open your
                        Google Sheet &rarr; <strong>Extensions &rarr; Apps Script</strong>, paste
                        this script, deploy as <strong>Web app (Anyone)</strong>, and save the URL
                        below:
                      </p>

                      <button
                        type="button"
                        onClick={handleCopyAppsScript}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[rgba(20,20,20,0.24)] bg-[#efece6] font-mono text-[10px] uppercase text-[#141414] hover:border-[#141414] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>{scriptCopied ? 'Script Copied!' : 'Copy Apps Script Code'}</span>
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
                            placeholder="https://script.google.com/macros/s/.../exec"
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

              {/* Submitted Requests Header */}
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.6)]">
                  Submitted Requests ({bookings.length})
                </p>
                <button
                  type="button"
                  onClick={() => setAuthToken(null)}
                  className="font-mono text-[11px] uppercase text-[rgba(20,20,20,0.6)] underline hover:text-[#141414] cursor-pointer"
                >
                  Lock Desk
                </button>
              </div>

              {loading && bookings.length === 0 ? (
                <p className="text-sm text-[rgba(20,20,20,0.6)]">Loading requests...</p>
              ) : bookings.length === 0 ? (
                <div className="p-6 border border-[rgba(20,20,20,0.16)] bg-white/60 text-center text-sm text-[rgba(20,20,20,0.65)]">
                  No booking requests have been submitted yet.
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
                          onClick={() => updateStatus(item.id, 'Pending')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10px] uppercase border border-[rgba(20,20,20,0.2)] bg-[#efece6] hover:border-[#141414] cursor-pointer"
                        >
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          Pending
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(item.id, 'Confirmed')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10px] uppercase bg-[#141414] text-[#efece6] hover:bg-[#ff5a5f] cursor-pointer"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(item.id, 'Rejected')}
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
