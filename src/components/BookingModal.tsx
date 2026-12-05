import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  type EventCategory,
  formatPkr,
  getPackageForEventType,
  VENUE_CONFIG,
} from '../config/venueConfig';
import {
  type BookingRecord,
  lookupBookingStatus,
  submitBookingRequest,
} from '../utils/bookingApi';

interface BookingModalProps {
  isOpen: boolean;
  initialEventType: EventCategory;
  onClose: () => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  initialEventType,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'request' | 'status'>('request');

  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [eventType, setEventType] = useState<EventCategory>(initialEventType);
  const [eventDate, setEventDate] = useState('');
  const [expectedGuests, setExpectedGuests] = useState('150');
  const [additionalRequirements, setAdditionalRequirements] = useState('');

  const [step, setStep] = useState<'form' | 'summary' | 'submitted'>('form');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedBooking, setSubmittedBooking] = useState<BookingRecord | null>(null);

  const [lookupRef, setLookupRef] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<BookingRecord | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEventType(initialEventType);
      setFormError(null);
      setStep('form');
      setActiveTab('request');
    }
  }, [isOpen, initialEventType]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const selectedPackage = useMemo(() => getPackageForEventType(eventType), [eventType]);
  const eventTypeLabel =
    VENUE_CONFIG.eventTypeOptions.find((opt) => opt.id === eventType)?.label ?? 'Event';
  const todayIso = useMemo(() => getTodayIso(), []);

  if (!isOpen) return null;

  const validateForm = (): string | null => {
    if (fullName.trim().length < 2) {
      return 'Please enter your full name.';
    }
    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length < 7) {
      return 'Please enter a valid phone number.';
    }
    if (!eventDate) {
      return 'Please select an event date.';
    }
    if (eventDate < todayIso) {
      return 'Past dates cannot be selected. Please choose today or a future date.';
    }
    const guestsNum = Number(expectedGuests);
    if (!Number.isInteger(guestsNum) || guestsNum < 1) {
      return 'Please enter the expected number of guests.';
    }
    return null;
  };

  const handleReviewSummary = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateForm();
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setStep('summary');
  };

  const handleConfirmSubmit = async () => {
    setSubmitting(true);
    setFormError(null);
    try {
      const result = await submitBookingRequest({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        eventType,
        eventDate,
        expectedGuests: Number(expectedGuests),
        additionalRequirements: additionalRequirements.trim(),
      });
      if (!result.ok) {
        setFormError(result.error);
        setStep('form');
        return;
      }
      setSubmittedBooking(result.booking);
      setStep('submitted');
    } catch {
      setFormError('Unable to record request. Please try again or use WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  };

  const buildWhatsAppUrl = () => {
    const refLine = submittedBooking ? `Reference: ${submittedBooking.requestRef}%0A` : '';
    const message =
      `Assalam-o-Alaikum, I would like to request an event booking at ${VENUE_CONFIG.business.name}.%0A` +
      refLine +
      `Name: ${encodeURIComponent(fullName.trim() || 'Guest')}%0A` +
      `Phone: ${encodeURIComponent(phoneNumber.trim() || 'Not provided')}%0A` +
      `Event Type: ${encodeURIComponent(eventTypeLabel)}%0A` +
      `Date: ${encodeURIComponent(eventDate || 'TBD')}%0A` +
      `Expected Guests: ${encodeURIComponent(expectedGuests || 'TBD')}%0A` +
      `Selected Package: ${encodeURIComponent(selectedPackage.name)} (${encodeURIComponent(
        formatPkr(selectedPackage.pricePkr)
      )})%0A` +
      (additionalRequirements.trim()
        ? `Notes: ${encodeURIComponent(additionalRequirements.trim())}%0A`
        : '') +
      `Status: Pending Venue Confirmation`;

    const waNumber = VENUE_CONFIG.contact.whatsappNumber.replace(/\D/g, '');
    return waNumber ? `https://wa.me/${waNumber}?text=${message}` : `https://wa.me/?text=${message}`;
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    if (!lookupRef.trim() || lookupPhone.replace(/\D/g, '').length < 4) {
      setLookupError('Enter both your booking reference code and phone number.');
      return;
    }
    setLookupLoading(true);
    try {
      const result = await lookupBookingStatus(lookupRef.trim(), lookupPhone.trim());
      if (!result.ok) {
        setLookupError(result.error);
        return;
      }
      setLookupResult(result.booking);
    } catch {
      setLookupError('Unable to check status right now.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141414]/75 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="corner-brackets relative w-full max-w-2xl bg-[#efece6] text-[#141414] border border-[rgba(20,20,20,0.28)] shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
        <div
          className="h-[3px] w-full"
          style={{
            background:
              'linear-gradient(90deg, #ffb347 0%, #ff8a3d 35%, #ff5a5f 70%, #ff3d8b 100%)',
          }}
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[rgba(20,20,20,0.12)]">
          <div>
            <p className="font-mono text-[10px] tracking-[0.08em] uppercase text-[#ff5a5f]">
              {VENUE_CONFIG.business.name}
            </p>
            <h2
              id="booking-modal-title"
              className="font-display text-2xl md:text-3xl font-medium tracking-[-0.02em] text-[#141414] mt-0.5"
            >
              Event Booking Request
            </h2>
            <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-[rgba(20,20,20,0.6)]">
              <MapPin className="w-3.5 h-3.5 text-[#ff5a5f] shrink-0" aria-hidden="true" />
              <span>{VENUE_CONFIG.contact.address}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-2 border border-[rgba(20,20,20,0.16)] text-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-3 flex items-center gap-2 border-b border-[rgba(20,20,20,0.1)]">
          <button
            type="button"
            onClick={() => setActiveTab('request')}
            className={`px-4 py-2.5 font-mono text-[11px] tracking-[0.05em] uppercase border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'request'
                ? 'border-[#ff5a5f] text-[#141414]'
                : 'border-transparent text-[rgba(20,20,20,0.52)] hover:text-[#141414]'
            }`}
          >
            New Booking Request
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('status')}
            className={`px-4 py-2.5 font-mono text-[11px] tracking-[0.05em] uppercase border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'status'
                ? 'border-[#ff5a5f] text-[#141414]'
                : 'border-transparent text-[rgba(20,20,20,0.52)] hover:text-[#141414]'
            }`}
          >
            Check Request Status
          </button>
        </div>

        {activeTab === 'request' ? (
          <div className="p-6">
            {step === 'form' && (
              <form onSubmit={handleReviewSummary} className="space-y-4">
                {formError && (
                  <div
                    role="alert"
                    className="p-3.5 text-xs md:text-sm bg-[#ff5a5f]/10 border border-[#ff5a5f] text-[#141414]"
                  >
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="booking-name"
                      className="block font-mono text-[10px] tracking-[0.06em] uppercase text-[rgba(20,20,20,0.64)] mb-1.5"
                    >
                      Full Name *
                    </label>
                    <input
                      id="booking-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="booking-phone"
                      className="block font-mono text-[10px] tracking-[0.06em] uppercase text-[rgba(20,20,20,0.64)] mb-1.5"
                    >
                      Phone Number *
                    </label>
                    <input
                      id="booking-phone"
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="e.g. 0311 0000284"
                      className="w-full px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="booking-event-type"
                      className="block font-mono text-[10px] tracking-[0.06em] uppercase text-[rgba(20,20,20,0.64)] mb-1.5"
                    >
                      Event Type *
                    </label>
                    <select
                      id="booking-event-type"
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value as EventCategory)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
                    >
                      {VENUE_CONFIG.eventTypeOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="booking-date"
                      className="block font-mono text-[10px] tracking-[0.06em] uppercase text-[rgba(20,20,20,0.64)] mb-1.5"
                    >
                      Event Date *
                    </label>
                    <input
                      id="booking-date"
                      type="date"
                      required
                      min={todayIso}
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="booking-guests"
                      className="block font-mono text-[10px] tracking-[0.06em] uppercase text-[rgba(20,20,20,0.64)] mb-1.5"
                    >
                      Expected Guests *
                    </label>
                    <input
                      id="booking-guests"
                      type="number"
                      min={1}
                      max={50000}
                      required
                      value={expectedGuests}
                      onChange={(e) => setExpectedGuests(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] tabular-nums focus:outline-none focus:border-[#141414]"
                    />
                  </div>
                </div>

                <div className="p-4 bg-white/75 border border-[rgba(20,20,20,0.18)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.06em] uppercase text-[#ff5a5f]">
                      {selectedPackage.code}
                    </p>
                    <p className="font-display text-xl font-medium text-[#141414]">
                      {selectedPackage.name}
                    </p>
                    <p className="text-xs text-[rgba(20,20,20,0.64)] mt-0.5">
                      {VENUE_CONFIG.business.pricingDisclaimer}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="font-mono text-[10px] tracking-[0.05em] uppercase text-[rgba(20,20,20,0.54)]">
                      Estimated · Negotiable
                    </p>
                    <p className="font-display text-2xl md:text-3xl font-semibold text-[#141414] tabular-nums">
                      {formatPkr(selectedPackage.pricePkr)}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-notes"
                    className="block font-mono text-[10px] tracking-[0.06em] uppercase text-[rgba(20,20,20,0.64)] mb-1.5"
                  >
                    Additional Requirements
                  </label>
                  <textarea
                    id="booking-notes"
                    rows={3}
                    value={additionalRequirements}
                    onChange={(e) => setAdditionalRequirements(e.target.value)}
                    placeholder="Preferred timing, floral preferences, or special seating requests..."
                    className="w-full px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
                  />
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <a
                    href={buildWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 border border-[rgba(20,20,20,0.28)] text-[#141414] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-[#141414] hover:text-[#efece6] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Request via WhatsApp</span>
                  </a>
                  <button
                    type="submit"
                    className="px-7 py-3 bg-[#141414] text-[#efece6] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-[#ff5a5f] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Review Booking Summary
                  </button>
                </div>
              </form>
            )}

            {step === 'summary' && (
              <div className="space-y-5">
                <div className="p-5 bg-white/80 border border-[rgba(20,20,20,0.2)] space-y-3">
                  <p className="font-mono text-[11px] tracking-[0.06em] uppercase text-[#ff5a5f]">
                    Booking Request Summary
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-sm">
                    <div>
                      <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                        Full Name
                      </span>
                      <span className="font-medium text-[#141414]">{fullName}</span>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                        Phone Number
                      </span>
                      <span className="font-medium text-[#141414] tabular-nums">{phoneNumber}</span>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                        Event Type
                      </span>
                      <span className="font-medium text-[#141414]">{eventTypeLabel}</span>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                        Event Date
                      </span>
                      <span className="font-medium text-[#141414] tabular-nums">{eventDate}</span>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                        Expected Guests
                      </span>
                      <span className="font-medium text-[#141414] tabular-nums">
                        {expectedGuests}
                      </span>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                        Selected Package
                      </span>
                      <span className="font-medium text-[#141414]">{selectedPackage.name}</span>
                    </div>
                  </div>
                  {additionalRequirements.trim() && (
                    <div className="pt-2 border-t border-[rgba(20,20,20,0.12)]">
                      <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                        Additional Requirements
                      </span>
                      <p className="text-sm text-[#141414] mt-0.5">{additionalRequirements}</p>
                    </div>
                  )}
                  <div className="pt-3 border-t border-[rgba(20,20,20,0.12)] flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.6)]">
                      Estimated Package Price
                    </span>
                    <span className="font-display text-2xl font-semibold text-[#141414] tabular-nums">
                      {formatPkr(selectedPackage.pricePkr)}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[rgba(20,20,20,0.7)] leading-relaxed">
                  Submitting this form records an official booking request with status{' '}
                  <strong className="text-[#141414]">Pending Confirmation</strong>.{' '}
                  {VENUE_CONFIG.business.pricingDisclaimer}
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep('form')}
                    disabled={submitting}
                    className="px-5 py-3 border border-[rgba(20,20,20,0.24)] text-[#141414] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-white transition-colors cursor-pointer"
                  >
                    Edit Details
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSubmit}
                    disabled={submitting}
                    className="px-7 py-3 bg-[#141414] text-[#efece6] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-[#ff5a5f] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Submitting Request...' : 'Submit Booking Request'}
                  </button>
                </div>
              </div>
            )}

            {step === 'submitted' && submittedBooking && (
              <div className="space-y-5 py-2">
                <div className="flex items-start gap-3 p-4 bg-white border border-[rgba(20,20,20,0.22)]">
                  <CheckCircle2 className="w-5 h-5 text-[#ff5a5f] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-display text-xl font-medium text-[#141414]">
                      Booking Request Recorded
                    </p>
                    <p className="text-xs md:text-sm text-[rgba(20,20,20,0.72)] mt-1 leading-relaxed">
                      Your request has been logged for venue review and currently holds status{' '}
                      <strong className="text-[#141414]">Pending Confirmation</strong>.{' '}
                      {VENUE_CONFIG.business.pricingDisclaimer}
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-white/75 border border-[rgba(20,20,20,0.16)] space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.54)]">
                      Reference Number
                    </span>
                    <span className="font-mono font-medium text-[#141414] tabular-nums">
                      {submittedBooking.requestRef}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.54)]">
                      Current Status
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#ff8a3d]">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{submittedBooking.status} Confirmation</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.54)]">
                      Selected Package
                    </span>
                    <span className="font-medium text-[#141414]">
                      {submittedBooking.packageName} &middot;{' '}
                      <span className="tabular-nums">
                        {formatPkr(submittedBooking.estimatedPricePkr)}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <a
                    href={buildWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#141414] text-[#efece6] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-[#ff5a5f] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Send Request on WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-6 py-3 border border-[rgba(20,20,20,0.24)] text-[#141414] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-white transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 space-y-5">
            <p className="text-sm text-[rgba(20,20,20,0.72)]">
              Enter your booking reference code and phone number to check whether your request is{' '}
              <strong className="text-[#141414]">Pending</strong>,{' '}
              <strong className="text-[#141414]">Confirmed</strong>, or{' '}
              <strong className="text-[#ff5a5f]">Rejected</strong>.
            </p>

            <form onSubmit={handleLookup} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={lookupRef}
                onChange={(e) => setLookupRef(e.target.value)}
                placeholder="Reference (e.g. ATM-2026-A1B2)"
                className="px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
              />
              <input
                type="tel"
                value={lookupPhone}
                onChange={(e) => setLookupPhone(e.target.value)}
                placeholder="Phone number"
                className="px-3.5 py-2.5 bg-white border border-[rgba(20,20,20,0.22)] text-sm text-[#141414] focus:outline-none focus:border-[#141414]"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#141414] text-[#efece6] font-mono text-[11px] tracking-[0.06em] uppercase hover:bg-[#ff5a5f] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lookupLoading ? 'Checking...' : 'Check Status'}</span>
              </button>
            </form>

            {lookupError && (
              <div
                role="alert"
                className="p-3.5 text-xs md:text-sm bg-[#ff5a5f]/10 border border-[#ff5a5f] text-[#141414]"
              >
                {lookupError}
              </div>
            )}

            {lookupResult && (
              <div className="p-5 bg-white border border-[rgba(20,20,20,0.2)] space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-[rgba(20,20,20,0.12)] pb-2.5">
                  <span className="font-mono font-medium text-[#141414] tabular-nums">
                    {lookupResult.requestRef}
                  </span>
                  <span
                    className={`font-mono text-[11px] uppercase tracking-[0.06em] ${
                      lookupResult.status === 'Confirmed'
                        ? 'text-[#141414]'
                        : lookupResult.status === 'Rejected'
                        ? 'text-[#ff3d8b]'
                        : 'text-[#ff8a3d]'
                    }`}
                  >
                    Status: {lookupResult.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs md:text-sm">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                      Guest Name
                    </span>
                    <span className="font-medium text-[#141414]">{lookupResult.fullName}</span>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                      Event Date
                    </span>
                    <span className="font-medium text-[#141414] inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#ff5a5f]" aria-hidden="true" />
                      {lookupResult.eventDate}
                    </span>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                      Package
                    </span>
                    <span className="font-medium text-[#141414]">
                      {lookupResult.packageName} ({formatPkr(lookupResult.estimatedPricePkr)})
                    </span>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-[rgba(20,20,20,0.54)] block">
                      Expected Guests
                    </span>
                    <span className="font-medium text-[#141414] inline-flex items-center gap-1 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#ff5a5f]" aria-hidden="true" />
                      {lookupResult.expectedGuests}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
