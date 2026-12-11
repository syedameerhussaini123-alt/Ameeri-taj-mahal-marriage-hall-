import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Landmark,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
} from 'lucide-react';
import { VENUE_CONFIG } from '../config/venueConfig';

interface BottomSectionsProps {
  onNavigate: (sectionId: string) => void;
  onBookClick: () => void;
  onOpenBookingDesk: () => void;
}

export const AboutTestimonialsContactFooter: React.FC<BottomSectionsProps> = ({
  onNavigate,
  onBookClick,
  onOpenBookingDesk,
}) => {
  const [aboutImgFailed, setAboutImgFailed] = useState(false);
  const [testimonialIdx, setTestimonialIdx] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const [contactNotice, setContactNotice] = useState<string | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    };
  }, []);

  const testimonials = VENUE_CONFIG.testimonials;
  const activeTestimonial = testimonials[testimonialIdx];
  const nextTestimonial = testimonials[(testimonialIdx + 1) % testimonials.length];

  const cycleTestimonial = (dir: -1 | 1) => {
    if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    setFadingOut(true);
    fadeTimerRef.current = window.setTimeout(() => {
      setTestimonialIdx((prev) => (prev + dir + testimonials.length) % testimonials.length);
      setFadingOut(false);
    }, 380);
  };

  const handleCallNow = () => {
    if (VENUE_CONFIG.contact.phoneHref) {
      window.location.href = `tel:${VENUE_CONFIG.contact.phoneHref}`;
    } else {
      setContactNotice('Phone number can be configured in venueConfig.ts.');
    }
  };

  const handleWhatsApp = () => {
    const waDigits = VENUE_CONFIG.contact.whatsappNumber.replace(/\D/g, '');
    const msg = encodeURIComponent(
      `Assalam-o-Alaikum, I would like to inquire about hosting an event at ${VENUE_CONFIG.business.name}.`
    );
    const url = waDigits ? `https://wa.me/${waDigits}?text=${msg}` : `https://wa.me/?text=${msg}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <>
      {/* SECTION: REVIEWS (Editorial Section 3 Rhythm with Architectural Avatar & Ghost Preview) */}
      <section
        id="reviews"
        className="relative overflow-hidden border-t border-[rgba(20,20,20,0.09)] bg-[#efece6]/88 text-[#141414]"
      >
        <div className="pl-[32%] pr-3 min-[901px]:pl-0 min-[901px]:pr-0 min-[901px]:ml-[36%] min-[901px]:w-[56%] min-[901px]:px-10 py-14 md:py-24 relative">
          {/* 60px Header Strip with Hairline Below */}
          <div className="min-h-[60px] pb-4 border-b border-[rgba(20,20,20,0.12)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.54)]">
                TSTMNL
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414] border border-[rgba(20,20,20,0.2)] px-2 py-0.5 tabular-nums">
                [{String(testimonialIdx + 1).padStart(2, '0')}]
              </span>

              {/* 56px Square Inline SVG Avatar: Figure in Front of an Arched Brick Wall */}
              <div className="w-[56px] h-[56px] shrink-0 border border-[rgba(20,20,20,0.2)] bg-[#e7e2d9] overflow-hidden">
                <svg
                  viewBox="0 0 56 56"
                  fill="none"
                  className="w-full h-full"
                  aria-hidden="true"
                >
                  <rect width="56" height="56" fill="#e6dfd3" />
                  {/* Masonry brick courses */}
                  <g stroke="#141414" strokeOpacity="0.18" strokeWidth="1">
                    <line x1="0" y1="12" x2="56" y2="12" />
                    <line x1="0" y1="24" x2="56" y2="24" />
                    <line x1="0" y1="36" x2="56" y2="36" />
                    <line x1="0" y1="48" x2="56" y2="48" />
                    <line x1="14" y1="0" x2="14" y2="12" />
                    <line x1="38" y1="0" x2="38" y2="12" />
                    <line x1="26" y1="12" x2="26" y2="24" />
                    <line x1="10" y1="24" x2="10" y2="36" />
                    <line x1="44" y1="24" x2="44" y2="36" />
                  </g>
                  {/* Warm sunset halo arch */}
                  <path
                    d="M14 56V26C14 18.27 20.27 12 28 12C35.73 12 42 18.27 42 26V56"
                    fill="#ffb347"
                    fillOpacity="0.22"
                    stroke="#ff5a5f"
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                  />
                  {/* Stylized Guest Figure */}
                  <circle cx="28" cy="24" r="6.5" fill="#141414" />
                  <path
                    d="M16 55C16 44 21 36 28 36C35 36 40 44 40 55H16Z"
                    fill="#141414"
                  />
                </svg>
              </div>

              <div
                className={`transition-all duration-400 ${
                  fadingOut ? 'opacity-0 translate-y-2.5' : 'opacity-100 translate-y-0'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-medium text-[#141414]">
                  <span aria-hidden="true" className="w-1.5 h-1.5 bg-[#ff5a5f] inline-block" />
                  <span>{activeTestimonial.customerName}</span>
                </div>
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.54)] mt-0.5">
                  {activeTestimonial.eventType} ·{' '}
                  {Number.isInteger(activeTestimonial.rating)
                    ? `${activeTestimonial.rating}.0`
                    : activeTestimonial.rating}{' '}
                  / 5.0
                </p>
              </div>
            </div>

            {/* Arrow Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => cycleTestimonial(-1)}
                aria-label="Previous testimonial"
                className="w-[34px] h-[34px] border border-[rgba(20,20,20,0.22)] bg-[#efece6] text-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => cycleTestimonial(1)}
                aria-label="Next testimonial"
                className="w-[34px] h-[34px] border border-[rgba(20,20,20,0.22)] bg-[#efece6] text-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors flex items-center justify-center cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Left-Aligned Display Quote & Book Your Event Link */}
          <div className="pt-8 md:pt-14 max-w-4xl">
            <blockquote
              className={`font-display font-normal text-[#141414] leading-[1.22] tracking-[-0.02em] transition-all duration-400 ${
                fadingOut ? 'opacity-0 translate-y-2.5' : 'opacity-100 translate-y-0'
              }`}
              style={{ fontSize: 'clamp(16px, 2.3vw, 40px)' }}
            >
              &ldquo;{activeTestimonial.reviewText}&rdquo;
            </blockquote>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={onBookClick}
                className="border-l border-[#141414] pl-4 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414] hover:text-[#ff5a5f] transition-colors cursor-pointer"
              >
                Book Your Event (Click Here) &#8594;
              </button>

              <a
                href={VENUE_CONFIG.contact.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.68)] hover:text-[#ff5a5f] transition-colors"
              >
                {VENUE_CONFIG.business.googleRating.score} &#9733; &middot;{' '}
                {VENUE_CONFIG.business.googleRating.totalReviews} Google Reviews &#8599;
              </a>
            </div>
          </div>
        </div>

        {/* Ghosted Next Review on Far Right Edge (Desktop Only) */}
        <div
          aria-hidden="true"
          className="hidden min-[1280px]:block absolute top-28 left-[93.5%] w-[18%] pointer-events-none select-none opacity-10"
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.06em] mb-2">
            NEXT [{String(((testimonialIdx + 1) % testimonials.length) + 1).padStart(2, '0')}]
          </p>
          <p className="font-display text-2xl leading-[1.2] text-[#141414]">
            &ldquo;{nextTestimonial.reviewText}&rdquo;
          </p>
        </div>
      </section>

      {/* SECTION: ABOUT VENUE */}
      <section
        id="about"
        className="border-t border-[rgba(20,20,20,0.09)] bg-[#efece6]/94 text-[#141414]"
      >
        <div className="pl-[32%] pr-3 min-[901px]:pl-0 min-[901px]:pr-0 min-[901px]:ml-[36%] min-[901px]:w-[56%] min-[901px]:px-10 py-14 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <span className="font-mono text-[10px] min-[901px]:text-[11px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.54)] mb-2.5 min-[901px]:mb-3">
                05 · About {VENUE_CONFIG.business.name}
              </span>
              <h2 className="font-display text-2xl sm:text-3xl md:text-5xl font-medium tracking-[-0.025em] text-[#141414] leading-[1.08] text-balance">
                {VENUE_CONFIG.business.aboutHeading}
              </h2>
              <div className="w-16 h-[2px] bg-gradient-to-r from-[#ffb347] via-[#ff5a5f] to-[#ff3d8b] my-6" />
              <p className="text-sm md:text-base text-[rgba(20,20,20,0.75)] leading-relaxed">
                {VENUE_CONFIG.business.aboutDescription}
              </p>
              <div className="mt-8">
                <button
                  type="button"
                  onClick={onBookClick}
                  className="cta-grad-clip h-[38px] px-6 font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Plan Your Celebration
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="corner-brackets h-full min-h-[320px] border border-[rgba(20,20,20,0.16)] bg-[#141414] overflow-hidden">
                {!aboutImgFailed ? (
                  <img
                    src={VENUE_CONFIG.aboutVisual}
                    alt="Exterior photograph of Ameeri Taj Mahal — Marriage Hall & Events"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setAboutImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-[#141414] text-[#efece6]">
                    <Landmark className="w-9 h-9 text-[#ffb347] mb-3" aria-hidden="true" />
                    <span className="font-display text-2xl">{VENUE_CONFIG.business.name}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: CONTACT & LOCATION */}
      <section
        id="contact"
        className="border-t border-[rgba(20,20,20,0.09)] bg-[#efece6]/95 text-[#141414]"
      >
        <div className="pl-[32%] pr-3 min-[901px]:pl-0 min-[901px]:pr-0 min-[901px]:ml-[36%] min-[901px]:w-[56%] min-[901px]:px-10 py-14 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 min-[901px]:gap-10 items-start">
            <div className="lg:col-span-5">
              <span className="font-mono text-[10px] min-[901px]:text-[11px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.54)]">
                06 · Contact &amp; Location
              </span>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl md:text-5xl font-medium tracking-[-0.025em] text-[#141414] text-balance">
                Visit or Reach Our Venue Desk
              </h2>
              <p className="mt-4 text-sm text-[rgba(20,20,20,0.72)] leading-relaxed">
                Arrange a walkthrough of {VENUE_CONFIG.business.name}, verify date availability,
                or negotiate custom arrangements directly with our Quetta team.
              </p>

              <div className="mt-7 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleCallNow}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#141414] text-[#efece6] font-mono text-[11px] uppercase tracking-[0.06em] hover:bg-[#ff5a5f] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CALL NOW</span>
                </button>
                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="cta-grad-clip inline-flex items-center gap-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>WHATSAPP US</span>
                </button>
                <a
                  href={VENUE_CONFIG.contact.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[rgba(20,20,20,0.24)] text-[#141414] font-mono text-[11px] uppercase tracking-[0.06em] hover:border-[#141414] transition-colors whitespace-nowrap"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>GET DIRECTIONS</span>
                </a>
              </div>

              {contactNotice && (
                <p className="mt-4 font-mono text-[11px] text-[#141414] p-3 border border-[rgba(20,20,20,0.2)] bg-white/60">
                  {contactNotice}
                </p>
              )}
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[rgba(20,20,20,0.14)]">
              <div className="p-6 border-r border-b border-[rgba(20,20,20,0.14)] bg-[#efece6]">
                <Phone className="w-4 h-4 text-[#ff5a5f] mb-3" aria-hidden="true" />
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.54)]">
                  Phone Number
                </p>
                <a
                  href={`tel:${VENUE_CONFIG.contact.phoneHref}`}
                  className="mt-1.5 inline-block font-mono text-sm font-medium text-[#141414] tabular-nums hover:text-[#ff5a5f]"
                >
                  {VENUE_CONFIG.contact.phoneDisplay}
                </a>
              </div>

              <div className="p-6 border-r border-b border-[rgba(20,20,20,0.14)] bg-[#efece6]">
                <MessageCircle className="w-4 h-4 text-[#ff8a3d] mb-3" aria-hidden="true" />
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.54)]">
                  WhatsApp Desk
                </p>
                <p className="mt-1.5 font-mono text-sm font-medium text-[#141414] tabular-nums">
                  {VENUE_CONFIG.contact.whatsappDisplay}
                </p>
              </div>

              <div className="p-6 border-r border-b border-[rgba(20,20,20,0.14)] bg-[#efece6]">
                <MapPin className="w-4 h-4 text-[#ff3d8b] mb-3" aria-hidden="true" />
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.54)]">
                  Venue Address
                </p>
                <p className="mt-1.5 text-sm font-medium text-[#141414] leading-relaxed">
                  {VENUE_CONFIG.contact.address}
                </p>
              </div>

              <div className="p-6 border-r border-b border-[rgba(20,20,20,0.14)] bg-[#efece6]">
                <Mail className="w-4 h-4 text-[#141414] mb-3" aria-hidden="true" />
                <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.54)]">
                  Email &amp; Socials
                </p>
                <a
                  href={`mailto:${VENUE_CONFIG.contact.email}`}
                  className="mt-1.5 inline-block text-sm font-medium text-[#141414] break-all hover:text-[#ff5a5f]"
                >
                  {VENUE_CONFIG.contact.email}
                </a>
                <div className="mt-3 flex flex-wrap gap-3 font-mono text-[11px] uppercase tracking-[0.05em] text-[#141414]">
                  {VENUE_CONFIG.contact.socials.map((soc) => (
                    <a
                      key={soc.label}
                      href={soc.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-4 hover:text-[#ff5a5f]"
                    >
                      {soc.label} &#8599;
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER (30vh Minimum Architectural Sign-off) */}
      <footer className="min-h-[30vh] border-t border-[rgba(20,20,20,0.14)] bg-[#efece6] text-[#141414] flex flex-col justify-between">
        <div className="pl-[32%] pr-3 min-[901px]:pl-0 min-[901px]:pr-0 min-[901px]:ml-[36%] min-[901px]:w-[56%] min-[901px]:px-10 py-10 min-[901px]:py-12 flex-1 flex flex-col justify-between gap-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <p className="font-display text-2xl font-medium tracking-[-0.02em] text-[#141414]">
                {VENUE_CONFIG.business.name}
              </p>
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.54)] mt-1">
                {VENUE_CONFIG.contact.address} · {VENUE_CONFIG.contact.phoneDisplay}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onBookClick}
                className="px-4 py-2 bg-[#141414] text-[#efece6] font-mono text-[11px] uppercase tracking-[0.06em] hover:bg-[#ff5a5f] transition-colors cursor-pointer"
              >
                Request Booking
              </button>
              <button
                type="button"
                onClick={onOpenBookingDesk}
                className="px-4 py-2 border border-[rgba(20,20,20,0.24)] text-[#141414] font-mono text-[11px] uppercase tracking-[0.06em] hover:border-[#141414] transition-colors cursor-pointer"
              >
                Excel &amp; Desk &#8599;
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-y border-[rgba(20,20,20,0.09)] py-4 font-mono text-[11px] uppercase tracking-[0.05em]">
            {[
              ['home', 'Intro'],
              ['venue', 'Hall & 3D'],
              ['events', 'Events'],
              ['packages', 'Packages'],
              ['gallery', 'Gallery'],
              ['reviews', 'Reviews'],
              ['contact', 'Contact'],
            ].map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(id);
                }}
                className="text-[rgba(20,20,20,0.65)] hover:text-[#141414] transition-colors"
              >
                {label}
              </a>
            ))}
          </div>

          <div className="text-center space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#141414]">
              {VENUE_CONFIG.business.name} &middot; {new Date().getFullYear()}
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.52)]">
              {VENUE_CONFIG.business.pricingDisclaimer}
            </p>
          </div>
        </div>
      </footer>
    </>
  );
};
