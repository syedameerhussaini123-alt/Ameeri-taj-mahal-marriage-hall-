import React, { useEffect, useState } from 'react';
import { Check, Clock, Lock, MapPin, X, XCircle } from 'lucide-react';
import { formatPkr, VENUE_CONFIG } from '../config/venueConfig';

interface BookingDeskDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface AdminBookingItem {
  id: string;
  requestRef: string;
  fullName: string;
  phoneNumber: string;
  eventType: string;
  eventDate: string;
  expectedGuests: number;
  packageName: string;
  estimatedPricePkr: number;
  additionalRequirements: string;
  status: 'Pending' | 'Confirmed' | 'Rejected';
  createdAt: string;
}

export const BookingDeskDrawer: React.FC<BookingDeskDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setAuthError(null);
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data) => {
        setConfigured(Boolean(data.configured));
      })
      .catch(() => setConfigured(true));
  }, [isOpen]);

  const fetchBookings = async (token: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/bookings', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAuthToken(null);
        setAuthError('Session expired. Please sign in again.');
        return;
      }
      const data = await res.json();
      setBookings(Array.isArray(data.bookings) ? data.bookings : []);
    } catch {
      setAuthError('Failed to load booking requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && authToken) {
      fetchBookings(authToken);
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
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not save passcode.');
        return;
      }
      setAuthToken(data.token);
      setConfigured(true);
      setPasscode('');
      setConfirmPasscode('');
    } catch {
      setAuthError('Network error during setup.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Invalid passcode.');
        return;
      }
      setAuthToken(data.token);
      setPasscode('');
    } catch {
      setAuthError('Network error during sign in.');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (
    id: string,
    status: 'Pending' | 'Confirmed' | 'Rejected'
  ) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const data = await res.json();
        setBookings((prev) =>
          prev.map((item) => (item.id === id ? data.booking : item))
        );
      }
    } catch {
      setAuthError('Could not update booking status.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#16110E]/75"
      role="dialog"
      aria-modal="true"
      aria-label="Venue Booking Desk"
    >
      <div className="w-full max-w-xl bg-[#F8F5EF] text-[#30251F] h-full overflow-y-auto border-l border-[#D8C9B3] flex flex-col">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#D8C9B3] bg-[#EDE4D5]">
          <div>
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#173C32]" aria-hidden="true" />
              <h2 className="font-display text-2xl font-medium text-[#30251F]">
                Venue Booking Desk
              </h2>
            </div>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#5B4B42]">
              <MapPin className="w-3.5 h-3.5 text-[#C5A15A] shrink-0" aria-hidden="true" />
              <span>{VENUE_CONFIG.contact.address}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking desk"
            className="p-2 text-[#5B4B42] hover:text-[#30251F] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex-1">
          {!authToken ? (
            <div className="max-w-md mx-auto mt-6 space-y-5">
              {authError && (
                <div
                  role="alert"
                  className="p-3 text-xs bg-[#8B261D]/10 border border-[#8B261D]/35 text-[#6D1B14] rounded-sm"
                >
                  {authError}
                </div>
              )}

              {configured === false ? (
                <form onSubmit={handleSetup} className="space-y-4">
                  <p className="text-sm text-[#5B4B42] leading-relaxed">
                    First-time setup: Create a manager passcode (minimum 6 characters) to unlock
                    booking request approvals.
                  </p>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B4B42] mb-1">
                      Create Manager Passcode
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B4B42] mb-1">
                      Confirm Passcode
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-[#173C32] text-[#F8F5EF] text-xs font-semibold tracking-[0.16em] uppercase rounded-sm cursor-pointer"
                  >
                    {loading ? 'Saving...' : 'Claim Booking Desk Access'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <p className="text-sm text-[#5B4B42]">
                    Sign in with your venue manager passcode to review and update booking requests.
                  </p>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B4B42] mb-1">
                      Manager Passcode
                    </label>
                    <input
                      type="password"
                      required
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-[#173C32] text-[#F8F5EF] text-xs font-semibold tracking-[0.16em] uppercase rounded-sm cursor-pointer"
                  >
                    {loading ? 'Verifying...' : 'Sign In'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5B4B42]">
                  Submitted Requests ({bookings.length})
                </p>
                <button
                  type="button"
                  onClick={() => setAuthToken(null)}
                  className="text-xs text-[#6E5C52] underline hover:text-[#30251F] cursor-pointer"
                >
                  Lock Desk
                </button>
              </div>

              {loading && bookings.length === 0 ? (
                <p className="text-sm text-[#5B4B42]">Loading requests...</p>
              ) : bookings.length === 0 ? (
                <div className="p-6 border border-[#D8C9B3] rounded-sm text-center text-sm text-[#5B4B42]">
                  No booking requests have been submitted yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {bookings.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 bg-[#EDE4D5]/55 border border-[#D8C9B3] rounded-sm space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#173C32] tabular-nums">
                          {item.requestRef}
                        </span>
                        <span
                          className={`text-xs font-semibold uppercase tracking-wider ${
                            item.status === 'Confirmed'
                              ? 'text-[#173C32]'
                              : item.status === 'Rejected'
                              ? 'text-[#8B261D]'
                              : 'text-[#9B6B16]'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div>
                        <p className="font-display text-xl text-[#30251F]">{item.fullName}</p>
                        <p className="text-xs text-[#5B4B42] tabular-nums">
                          {item.phoneNumber} · {item.eventDate} · {item.expectedGuests} Guests
                        </p>
                        <p className="text-xs font-medium text-[#30251F] mt-1">
                          {item.packageName} ·{' '}
                          <span className="tabular-nums">
                            {formatPkr(item.estimatedPricePkr)}
                          </span>
                        </p>
                        {item.additionalRequirements && (
                          <p className="text-xs text-[#5B4B42] mt-1 italic">
                            &ldquo;{item.additionalRequirements}&rdquo;
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#D8C9B3]/70">
                        <button
                          type="button"
                          onClick={() => updateStatus(item.id, 'Pending')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#D8C9B3] bg-white rounded-sm hover:border-[#C5A15A] cursor-pointer"
                        >
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          Pending
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(item.id, 'Confirmed')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#173C32] text-[#F8F5EF] rounded-sm hover:bg-[#1E4D40] cursor-pointer"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(item.id, 'Rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#8B261D] text-[#F8F5EF] rounded-sm hover:bg-[#711D15] cursor-pointer"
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
