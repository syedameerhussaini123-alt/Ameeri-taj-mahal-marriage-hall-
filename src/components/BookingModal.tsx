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

interface BookingModalProps {
  isOpen: boolean;
  initialEventType: EventCategory;
  onClose: () => void;
}

interface BookingResponseRecord {
  id: string;
  requestRef: string;
  fullName: string;
  phoneNumber: string;
  eventType: EventCategory;
  eventDate: string;
  expectedGuests: number;
  packageName: string;
  estimatedPricePkr: number;
  status: 'Pending' | 'Confirmed' | 'Rejected';
  createdAt: string;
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

  // Booking Request Form State
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [eventType, setEventType] = useState<EventCategory>(initialEventType);
  const [eventDate, setEventDate] = useState('');
  const [expectedGuests, setExpectedGuests] = useState('150');
  const [additionalRequirements, setAdditionalRequirements] = useState('');

  const [step, setStep] = useState<'form' | 'summary' | 'submitted'>('form');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedBooking, setSubmittedBooking] = useState<BookingResponseRecord | null>(null);

  // Status Lookup State
  const [lookupRef, setLookupRef] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<BookingResponseRecord | null>(null);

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
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phoneNumber: phoneNumber.trim(),
          eventType,
          eventDate,
          expectedGuests: Number(expectedGuests),
          packageId: selectedPackage.id,
          additionalRequirements: additionalRequirements.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFormError(data.error || 'Could not submit booking request.');
        setStep('form');
        return;
      }
      setSubmittedBooking(data.booking);
      setStep('submitted');
    } catch {
      setFormError('Network error submitting request. Please try again or use WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  };

  const buildWhatsAppUrl = () => {
    const refLine = submittedBooking
      ? `Reference: ${submittedBooking.requestRef}%0A`
      : '';
    const message =
      `Assalam-o-Alaikum, I would like to request an event booking at ${VENUE_CONFIG.business.name}.%0A` +
      refLine +
      `Name: ${encodeURIComponent(fullName.trim() || 'Guest')}%0A` +
      `Phone: ${encodeURIComponent(phoneNumber.trim() || 'Not provided')}%0A` +
      `Event Type: ${encodeURIComponent(eventTypeLabel)}%0A` +
      `Date: ${encodeURIComponent(eventDate || 'TBD')}%0A` +
      `Expected Guests: ${encodeURIComponent(expectedGuests || 'TBD')}%0A` +
      `Selected Package: ${encodeURIComponent(selectedPackage.name)} (${encodeURIComponent(formatPkr(selectedPackage.pricePkr))})%0A` +
      (additionalRequirements.trim()
        ? `Notes: ${encodeURIComponent(additionalRequirements.trim())}%0A`
        : '') +
      `Status: Pending Venue Confirmation`;

    const waNumber = VENUE_CONFIG.contact.whatsappNumber.replace(/\D/g, '');
    if (waNumber) {
      return `https://wa.me/${waNumber}?text=${message}`;
    }
    return `https://wa.me/?text=${message}`;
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
      const params = new URLSearchParams({
        ref: lookupRef.trim(),
        phone: lookupPhone.trim(),
      });
      const res = await fetch(`/api/bookings/lookup?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || 'No matching booking request found.');
        return;
      }
      setLookupResult(data.booking);
    } catch {
      setLookupError('Unable to check status right now.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16110E]/80 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="relative w-full max-w-2xl bg-[#F8F5EF] text-[#30251F] border border-[#C5A15A]/60 rounded-sm shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#D8C9B3] bg-[#EDE4D5]/60">
          <div>
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#173C32] font-semibold">
              {VENUE_CONFIG.business.name}
            </p>
            <h2
              id="booking-modal-title"
              className="font-display text-2xl md:text-3xl font-medium text-[#30251F] mt-0.5"
            >
              Event Booking Request
            </h2>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#5B4B42]">
              <MapPin className="w-3.5 h-3.5 text-[#C5A15A] shrink-0" aria-hidden="true" />
              <span>{VENUE_CONFIG.contact.address}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-2 text-[#5B4B42] hover:text-[#30251F] rounded-sm transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4 flex items-center gap-2 border-b border-[#D8C9B3]/70">
          <button
            type="button"
            onClick={() => setActiveTab('request')}
            className={`px-4 py-2.5 text-xs font-semibold tracking-wider uppercase border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'request'
                ? 'border-[#C5A15A] text-[#30251F]'
                : 'border-transparent text-[#6E5C52] hover:text-[#30251F]'
            }`}
          >
            New Booking Request
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('status')}
            className={`px-4 py-2.5 text-xs font-semibold tracking-wider uppercase border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'status'
                ? 'border-[#C5A15A] text-[#30251F]'
                : 'border-transparent text-[#6E5C52] hover:text-[#30251F]'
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
                    className="p-3.5 text-xs md:text-sm bg-[#8B261D]/10 border border-[#8B261D]/40 text-[#6D1B14] rounded-sm"
                  >
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="booking-name"
                      className="block text-xs font-semibold tracking-wider uppercase text-[#5B4B42] mb-1.5"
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
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm text-[#30251F] focus:outline-none focus:border-[#C5A15A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="booking-phone"
                      className="block text-xs font-semibold tracking-wider uppercase text-[#5B4B42] mb-1.5"
                    >
                      Phone Number *
                    </label>
                    <input
                      id="booking-phone"
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="e.g. +92 300 0000000"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm text-[#30251F] focus:outline-none focus:border-[#C5A15A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="booking-event-type"
                      className="block text-xs font-semibold tracking-wider uppercase text-[#5B4B42] mb-1.5"
                    >
                      Event Type *
                    </label>
                    <select
                      id="booking-event-type"
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value as EventCategory)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm text-[#30251F] focus:outline-none focus:border-[#C5A15A]"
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
                      className="block text-xs font-semibold tracking-wider uppercase text-[#5B4B42] mb-1.5"
                    >
                      Event Date *
                    </label>
                    <div className="relative">
                      <input
                        id="booking-date"
                        type="date"
                        required
                        min={todayIso}
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm text-[#30251F] focus:outline-none focus:border-[#C5A15A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="booking-guests"
                      className="block text-xs font-semibold tracking-wider uppercase text-[#5B4B42] mb-1.5"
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
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm text-[#30251F] tabular-nums focus:outline-none focus:border-[#C5A15A]"
                    />
                  </div>
                </div>

                {/* Auto-linked Selected Package & Estimated Price */}
                <div className="p-4 bg-[#EDE4D5]/75 border border-[#C5A15A]/50 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] tracking-[0.2em] uppercase text-[#173C32] font-semibold">
                      Selected Package ({selectedPackage.code})
                    </p>
                    <p className="font-display text-xl font-medium text-[#30251F]">
                      {selectedPackage.name}
                    </p>
                    <p className="text-xs text-[#5B4B42] mt-0.5">
                      {VENUE_CONFIG.business.pricingDisclaimer}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="text-[11px] tracking-wider uppercase text-[#5B4B42]">
                      Estimated Price · Negotiable
                    </p>
                    <p className="font-display text-2xl md:text-3xl font-semibold text-[#173C32] tabular-nums">
                      {formatPkr(selectedPackage.pricePkr)}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-notes"
                    className="block text-xs font-semibold tracking-wider uppercase text-[#5B4B42] mb-1.5"
                  >
                    Additional Requirements
                  </label>
                  <textarea
                    id="booking-notes"
                    rows={3}
                    value={additionalRequirements}
                    onChange={(e) => setAdditionalRequirements(e.target.value)}
                    placeholder="Preferred timing, floral preferences, or special seating requests..."
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm text-[#30251F] focus:outline-none focus:border-[#C5A15A]"
                  />
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <a
                    href={buildWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 border border-[#173C32] text-[#173C32] text-xs font-semibold tracking-[0.15em] uppercase rounded-sm hover:bg-[#173C32] hover:text-[#F8F5EF] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Request via WhatsApp</span>
                  </a>
                  <button
                    type="submit"
                    className="px-7 py-3 bg-[#C5A15A] text-[#1B1613] text-xs font-semibold tracking-[0.16em] uppercase rounded-sm hover:bg-[#B48F49] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Review Booking Summary
                  </button>
                </div>
              </form>
            )}

            {step === 'summary' && (
              <div className="space-y-5">
                <div className="p-5 bg-[#EDE4D5]/60 border border-[#D8C9B3] rounded-sm space-y-3">
                  <p className="text-xs tracking-[0.2em] uppercase text-[#173C32] font-semibold">
                    Booking Request Summary
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-sm">
                    <div>
                      <span className="text-[#6E5C52] block text-xs">Full Name</span>
                      <span className="font-medium text-[#30251F]">{fullName}</span>
                    </div>
                    <div>
                      <span className="text-[#6E5C52] block text-xs">Phone Number</span>
                      <span className="font-medium text-[#30251F] tabular-nums">{phoneNumber}</span>
                    </div>
                    <div>
                      <span className="text-[#6E5C52] block text-xs">Event Type</span>
                      <span className="font-medium text-[#30251F]">{eventTypeLabel}</span>
                    </div>
                    <div>
                      <span className="text-[#6E5C52] block text-xs">Event Date</span>
                      <span className="font-medium text-[#30251F] tabular-nums">{eventDate}</span>
                    </div>
                    <div>
                      <span className="text-[#6E5C52] block text-xs">Expected Guests</span>
                      <span className="font-medium text-[#30251F] tabular-nums">
                        {expectedGuests}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6E5C52] block text-xs">Selected Package</span>
                      <span className="font-medium text-[#30251F]">{selectedPackage.name}</span>
                    </div>
                  </div>
                  {additionalRequirements.trim() && (
                    <div className="pt-2 border-t border-[#D8C9B3]">
                      <span className="text-[#6E5C52] block text-xs">Additional Requirements</span>
                      <p className="text-sm text-[#30251F] mt-0.5">{additionalRequirements}</p>
                    </div>
                  )}
                  <div className="pt-3 border-t border-[#D8C9B3] flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-[#5B4B42] font-semibold">
                      Estimated Package Price
                    </span>
                    <span className="font-display text-2xl font-semibold text-[#173C32] tabular-nums">
                      {formatPkr(selectedPackage.pricePkr)}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#5B4B42] leading-relaxed">
                  Submitting this form records an official booking request with status{' '}
                  <strong className="text-[#30251F]">Pending Confirmation</strong>.{' '}
                  {VENUE_CONFIG.business.pricingDisclaimer}
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep('form')}
                    disabled={submitting}
                    className="px-5 py-3 border border-[#D8C9B3] text-[#30251F] text-xs font-semibold tracking-[0.15em] uppercase rounded-sm hover:bg-[#EDE4D5] transition-colors cursor-pointer"
                  >
                    Edit Details
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSubmit}
                    disabled={submitting}
                    className="px-7 py-3 bg-[#173C32] text-[#F8F5EF] text-xs font-semibold tracking-[0.16em] uppercase rounded-sm hover:bg-[#1E4D40] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Submitting Request...' : 'Submit Booking Request'}
                  </button>
                </div>
              </div>
            )}

            {step === 'submitted' && submittedBooking && (
              <div className="space-y-5 py-2">
                <div className="flex items-start gap-3 p-4 bg-[#173C32]/8 border border-[#173C32]/25 rounded-sm">
                  <CheckCircle2 className="w-5 h-5 text-[#173C32] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-display text-xl font-medium text-[#30251F]">
                      Booking Request Recorded
                    </p>
                    <p className="text-xs md:text-sm text-[#5B4B42] mt-1 leading-relaxed">
                      Your request has been logged for venue review and currently holds status{' '}
                      <strong className="text-[#173C32]">Pending Confirmation</strong>.{' '}
                      {VENUE_CONFIG.business.pricingDisclaimer}
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-[#EDE4D5]/70 border border-[#D8C9B3] rounded-sm space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-[#5B4B42]">
                      Reference Number
                    </span>
                    <span className="font-semibold text-[#30251F] tabular-nums">
                      {submittedBooking.requestRef}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-[#5B4B42]">
                      Current Status
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#9B6B16]">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{submittedBooking.status} Confirmation</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-[#5B4B42]">
                      Selected Package
                    </span>
                    <span className="font-medium text-[#30251F]">
                      {submittedBooking.packageName} ·{' '}
                      <span className="tabular-nums">
                        {formatPkr(submittedBooking.estimatedPricePkr)}
                      </span>
                    </span>
                  </div>
                </div>

                {VENUE_CONFIG.contact.isPlaceholderContact && (
                  <p className="text-xs text-[#6E5C52]">
                    Note: The venue WhatsApp number is currently using an editable placeholder in
                    the configuration. Clicking below opens WhatsApp with your complete request
                    details ready to send.
                  </p>
                )}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <a
                    href={buildWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#173C32] text-[#F8F5EF] text-xs font-semibold tracking-[0.15em] uppercase rounded-sm hover:bg-[#1E4D40] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Send Request on WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-6 py-3 border border-[#D8C9B3] text-[#30251F] text-xs font-semibold tracking-[0.15em] uppercase rounded-sm hover:bg-[#EDE4D5] transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 space-y-5">
            <p className="text-sm text-[#5B4B42]">
              Enter your booking reference code and phone number to check whether your request is{' '}
              <strong className="text-[#30251F]">Pending</strong>,{' '}
              <strong className="text-[#173C32]">Confirmed</strong>, or{' '}
              <strong className="text-[#6D1B14]">Rejected</strong>.
            </p>

            <form onSubmit={handleLookup} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={lookupRef}
                onChange={(e) => setLookupRef(e.target.value)}
                placeholder="Reference (e.g. ATM-2026-A1B2)"
                className="px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm text-[#30251F] focus:outline-none focus:border-[#C5A15A]"
              />
              <input
                type="tel"
                value={lookupPhone}
                onChange={(e) => setLookupPhone(e.target.value)}
                placeholder="Phone number"
                className="px-3.5 py-2.5 bg-white border border-[#D8C9B3] rounded-sm text-sm text-[#30251F] focus:outline-none focus:border-[#C5A15A]"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#C5A15A] text-[#1B1613] text-xs font-semibold tracking-[0.14em] uppercase rounded-sm hover:bg-[#B48F49] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lookupLoading ? 'Checking...' : 'Check Status'}</span>
              </button>
            </form>

            {lookupError && (
              <div
                role="alert"
                className="p-3.5 text-xs md:text-sm bg-[#8B261D]/10 border border-[#8B261D]/40 text-[#6D1B14] rounded-sm"
              >
                {lookupError}
              </div>
            )}

            {lookupResult && (
              <div className="p-5 bg-[#EDE4D5]/70 border border-[#C5A15A]/50 rounded-sm space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-[#D8C9B3] pb-2.5">
                  <span className="font-semibold text-[#30251F] tabular-nums">
                    {lookupResult.requestRef}
                  </span>
                  <span
                    className={`text-xs font-semibold uppercase tracking-wider ${
                      lookupResult.status === 'Confirmed'
                        ? 'text-[#173C32]'
                        : lookupResult.status === 'Rejected'
                        ? 'text-[#8B261D]'
                        : 'text-[#9B6B16]'
                    }`}
                  >
                    Status: {lookupResult.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs md:text-sm">
                  <div>
                    <span className="text-[#6E5C52] block text-xs">Guest Name</span>
                    <span className="font-medium text-[#30251F]">{lookupResult.fullName}</span>
                  </div>
                  <div>
                    <span className="text-[#6E5C52] block text-xs">Event Date</span>
                    <span className="font-medium text-[#30251F] inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#C5A15A]" aria-hidden="true" />
                      {lookupResult.eventDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6E5C52] block text-xs">Package</span>
                    <span className="font-medium text-[#30251F]">
                      {lookupResult.packageName} ({formatPkr(lookupResult.estimatedPricePkr)})
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6E5C52] block text-xs">Expected Guests</span>
                    <span className="font-medium text-[#30251F] inline-flex items-center gap-1 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#C5A15A]" aria-hidden="true" />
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
