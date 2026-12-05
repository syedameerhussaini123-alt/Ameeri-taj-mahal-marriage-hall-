import React, { useEffect, useState } from 'react';
import { Check, Clock, Lock, MapPin, X, XCircle } from 'lucide-react';
import { formatPkr, VENUE_CONFIG } from '../config/venueConfig';
import {
  type BookingRecord,
  type BookingStatus,
  fetchAdminBookings,
  getAdminDeskStatus,
  loginAdminDesk,
  setupAdminDeskPasscode,
  updateAdminBookingStatus,
} from '../utils/bookingApi';

interface BookingDeskDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BookingDeskDrawer: React.FC<BookingDeskDrawerProps> = ({ isOpen, onClose }) => {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setAuthError(null);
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
    }
  }, [isOpen, authToken]);

  if (!isOpen) return null;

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
                    booking request approvals.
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
                    Sign in with your venue manager passcode to review and update booking requests.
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
            <div className="space-y-4">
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
    </div>
  );
};
