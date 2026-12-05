import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ChevronLeft,
  ChevronRight,
  Landmark,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Quote,
  Star,
} from 'lucide-react';
import { VENUE_CONFIG } from '../config/venueConfig';

gsap.registerPlugin(ScrollTrigger);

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
  const aboutRef = useRef<HTMLElement>(null);
  const [aboutImgFailed, setAboutImgFailed] = useState(false);
  const [testimonialIdx, setTestimonialIdx] = useState(0);
  const [contactNotice, setContactNotice] = useState<string | null>(null);

  useEffect(() => {
    const el = aboutRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.from('.about-reveal', {
        y: 22,
        opacity: 0,
        duration: 0.8,
        stagger: 0.14,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 76%',
          once: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  const testimonials = VENUE_CONFIG.testimonials;
  const activeTestimonial = testimonials[testimonialIdx];

  const handleCallNow = () => {
    if (VENUE_CONFIG.contact.phoneHref) {
      window.location.href = `tel:${VENUE_CONFIG.contact.phoneHref}`;
    } else {
      setContactNotice(
        'Phone number is currently a placeholder. Update phoneHref in venueConfig.ts or submit a booking request online.'
      );
    }
  };

  const handleWhatsApp = () => {
    const waDigits = VENUE_CONFIG.contact.whatsappNumber.replace(/\D/g, '');
    const msg = encodeURIComponent(
      `Assalam-o-Alaikum, I would like to inquire about hosting an event at ${VENUE_CONFIG.business.name}.`
    );
    const url = waDigits
      ? `https://wa.me/${waDigits}?text=${msg}`
      : `https://wa.me/?text=${msg}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <>
      {/* SECTION 10: ABOUT US */}
      <section
        id="about"
        ref={aboutRef}
        className="py-20 md:py-28 bg-[#EDE4D5]/55 border-t border-[#D8C9B3]/70 text-[#30251F]"
      >
        <div className="max-w-[1200px] mx-auto px-6 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="about-reveal text-xs tracking-[0.25em] uppercase text-[#173C32] font-semibold mb-3">
                About Ameer Taj Mahal
              </p>
              <h2 className="about-reveal font-display text-3xl md:text-5xl font-medium text-[#30251F] leading-tight text-balance">
                {VENUE_CONFIG.business.aboutHeading}
              </h2>
              <div className="about-reveal w-16 h-[1px] bg-[#C5A15A] my-6" />
              <p className="about-reveal text-base md:text-lg text-[#5B4B42] leading-relaxed">
                {VENUE_CONFIG.business.aboutDescription}
              </p>
              <div className="about-reveal mt-8">
                <button
                  type="button"
                  onClick={onBookClick}
                  className="px-7 py-3.5 bg-[#173C32] text-[#F8F5EF] text-xs font-semibold tracking-[0.16em] uppercase rounded-sm hover:bg-[#1E4D40] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Plan Your Celebration
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[340px] rounded-sm overflow-hidden border border-[#D8C9B3] bg-[#231C18]">
                {!aboutImgFailed ? (
                  <img
                    src={VENUE_CONFIG.aboutVisual}
                    alt="Exterior photograph of Ameer Taj Mahal — Marriage Hall & Events"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setAboutImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#231C18] to-[#173C32] text-[#E8D7B5]">
                    <Landmark className="w-10 h-10 text-[#C5A15A] mb-3" aria-hidden="true" />
                    <span className="font-display text-2xl">{VENUE_CONFIG.business.name}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 11: CUSTOMER TESTIMONIALS (DEMO PLACEHOLDER CAROUSEL) */}
      <section className="py-20 md:py-24 bg-[#F8F5EF] border-t border-[#D8C9B3]/70 text-[#30251F]">
        <div className="max-w-[960px] mx-auto px-6 md:px-10 text-center">
          <p className="text-xs tracking-[0.25em] uppercase text-[#173C32] font-semibold mb-2">
            Guest Impressions · Demo Content
          </p>
          <h2 className="font-display text-3xl md:text-4xl font-medium text-[#30251F] mb-8">
            Stories From Our Celebrations
          </h2>

          <div className="relative p-8 md:p-12 bg-[#EDE4D5]/55 border border-[#C5A15A]/55 rounded-sm">
            <Quote
              className="w-8 h-8 text-[#C5A15A] mx-auto mb-5 opacity-80"
              aria-hidden="true"
            />

            <div className="flex items-center justify-center gap-1 mb-4" aria-label={`${activeTestimonial.rating} out of 5 stars`}>
              {Array.from({ length: activeTestimonial.rating }).map((_, idx) => (
                <Star
                  key={idx}
                  className="w-4 h-4 fill-[#C5A15A] text-[#C5A15A]"
                  aria-hidden="true"
                />
              ))}
            </div>

            <blockquote className="font-display text-xl md:text-2xl italic text-[#30251F] leading-relaxed max-w-2xl mx-auto">
              &ldquo;{activeTestimonial.reviewText}&rdquo;
            </blockquote>

            <div className="mt-6 text-xs md:text-sm text-[#5B4B42]">
              <span className="font-semibold text-[#30251F]">
                {activeTestimonial.customerName}
              </span>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span>{activeTestimonial.eventType}</span>
            </div>

            <p className="mt-3 text-[11px] uppercase tracking-wider text-[#6E5C52]">
              Editable Demo Placeholder — Replace with verified client reviews in venueConfig.ts
            </p>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setTestimonialIdx(
                    (testimonialIdx - 1 + testimonials.length) % testimonials.length
                  )
                }
                aria-label="Previous testimonial"
                className="p-2.5 border border-[#D8C9B3] bg-[#F8F5EF] text-[#30251F] rounded-sm hover:border-[#C5A15A] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#5B4B42] tabular-nums px-2">
                {testimonialIdx + 1} / {testimonials.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setTestimonialIdx((testimonialIdx + 1) % testimonials.length)
                }
                aria-label="Next testimonial"
                className="p-2.5 border border-[#D8C9B3] bg-[#F8F5EF] text-[#30251F] rounded-sm hover:border-[#C5A15A] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 12: CONTACT & LOCATION */}
      <section
        id="contact"
        className="py-20 md:py-28 bg-[#EDE4D5]/60 border-t border-[#D8C9B3]/70 text-[#30251F]"
      >
        <div className="max-w-[1200px] mx-auto px-6 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs tracking-[0.25em] uppercase text-[#173C32] font-semibold mb-2">
                Contact &amp; Location
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-medium text-[#30251F] text-balance">
                Visit or Reach Our Venue Desk
              </h2>
              <p className="mt-4 text-sm md:text-base text-[#5B4B42] leading-relaxed">
                Arrange a private walkthrough of {VENUE_CONFIG.business.name}, verify date
                availability, or discuss event details directly with our team.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleCallNow}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#173C32] text-[#F8F5EF] text-xs font-semibold tracking-[0.15em] uppercase rounded-sm hover:bg-[#1E4D40] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CALL NOW</span>
                </button>
                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#C5A15A] text-[#1B1613] text-xs font-semibold tracking-[0.15em] uppercase rounded-sm hover:bg-[#B48F49] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>WHATSAPP US</span>
                </button>
                <a
                  href={VENUE_CONFIG.contact.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 border border-[#30251F]/35 text-[#30251F] text-xs font-semibold tracking-[0.15em] uppercase rounded-sm hover:border-[#C5A15A] transition-colors whitespace-nowrap"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>GET DIRECTIONS</span>
                </a>
              </div>

              {contactNotice && (
                <p className="mt-4 text-xs text-[#6E5C52] p-3 bg-[#F8F5EF] border border-[#D8C9B3] rounded-sm">
                  {contactNotice}
                </p>
              )}
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="p-6 bg-[#F8F5EF] border border-[#D8C9B3] rounded-sm">
                <Phone className="w-5 h-5 text-[#C5A15A] mb-3" aria-hidden="true" />
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#6E5C52] font-semibold">
                  Phone Number
                </p>
                <a
                  href={`tel:${VENUE_CONFIG.contact.phoneHref}`}
                  className="mt-1.5 inline-block text-sm font-medium text-[#30251F] tabular-nums hover:text-[#C5A15A]"
                >
                  {VENUE_CONFIG.contact.phoneDisplay}
                </a>
              </div>

              <div className="p-6 bg-[#F8F5EF] border border-[#D8C9B3] rounded-sm">
                <MessageCircle className="w-5 h-5 text-[#C5A15A] mb-3" aria-hidden="true" />
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#6E5C52] font-semibold">
                  WhatsApp Desk
                </p>
                <p className="mt-1.5 text-sm font-medium text-[#30251F] tabular-nums">
                  {VENUE_CONFIG.contact.whatsappDisplay}
                </p>
              </div>

              <div className="p-6 bg-[#F8F5EF] border border-[#D8C9B3] rounded-sm">
                <MapPin className="w-5 h-5 text-[#C5A15A] mb-3" aria-hidden="true" />
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#6E5C52] font-semibold">
                  Venue Address
                </p>
                <p className="mt-1.5 text-sm font-medium text-[#30251F] leading-relaxed">
                  {VENUE_CONFIG.contact.address}
                </p>
              </div>

              <div className="p-6 bg-[#F8F5EF] border border-[#D8C9B3] rounded-sm">
                <Mail className="w-5 h-5 text-[#C5A15A] mb-3" aria-hidden="true" />
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#6E5C52] font-semibold">
                  Email &amp; Social Channels
                </p>
                <a
                  href={`mailto:${VENUE_CONFIG.contact.email}`}
                  className="mt-1.5 inline-block text-sm font-medium text-[#30251F] break-all hover:text-[#C5A15A]"
                >
                  {VENUE_CONFIG.contact.email}
                </a>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#173C32] font-medium">
                  {VENUE_CONFIG.contact.socials.map((soc) => (
                    <a
                      key={soc.label}
                      href={soc.href}
                      target={soc.isPlaceholder ? undefined : '_blank'}
                      rel={soc.isPlaceholder ? undefined : 'noopener noreferrer'}
                      onClick={(e) => {
                        if (soc.isPlaceholder) {
                          e.preventDefault();
                          setContactNotice(
                            `${soc.label} link is an editable placeholder configured in src/config/venueConfig.ts.`
                          );
                        }
                      }}
                      className="underline underline-offset-4 hover:text-[#C5A15A]"
                    >
                      {soc.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 13: FOOTER */}
      <footer className="bg-[#1B1613] text-[#E8D7B5] border-t border-[#C5A15A]/30">
        <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#C5A15A]/20">
            <div className="md:col-span-5">
              <p className="font-display text-2xl md:text-3xl font-medium tracking-[0.12em] text-[#F8F5EF]">
                {VENUE_CONFIG.business.name}
              </p>
              <p className="text-xs tracking-[0.24em] uppercase text-[#C5A15A] mt-1">
                {VENUE_CONFIG.business.subtitle}
              </p>
              <p className="mt-4 font-display italic text-lg text-[#E8D7B5]">
                &ldquo;{VENUE_CONFIG.business.footerQuote}&rdquo;
              </p>
            </div>

            <div className="md:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C5A15A] mb-3">
                Navigation
              </p>
              <ul className="space-y-2 text-xs text-[#D8C9B3]">
                {[
                  ['home', 'Home'],
                  ['venue', 'Our Venue'],
                  ['events', 'Events & Services'],
                  ['packages', 'Packages & Pricing'],
                  ['gallery', 'Gallery'],
                  ['about', 'About Us'],
                  ['contact', 'Contact'],
                ].map(([id, label]) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(id);
                      }}
                      className="hover:text-[#F8F5EF] transition-colors"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C5A15A] mb-3">
                Reservations &amp; Desk
              </p>
              <p className="text-xs text-[#D8C9B3] leading-relaxed">
                {VENUE_CONFIG.contact.address}
              </p>
              <p className="text-xs text-[#D8C9B3]">{VENUE_CONFIG.contact.phoneDisplay}</p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onBookClick}
                  className="px-4 py-2 bg-[#C5A15A] text-[#1B1613] text-[11px] font-semibold tracking-[0.16em] uppercase rounded-sm hover:bg-[#D5B472] transition-colors cursor-pointer"
                >
                  Request Booking
                </button>
                <button
                  type="button"
                  onClick={onOpenBookingDesk}
                  className="px-4 py-2 border border-[#C5A15A]/45 text-[#E8D7B5] text-[11px] font-semibold tracking-[0.16em] uppercase rounded-sm hover:border-[#C5A15A] transition-colors cursor-pointer"
                >
                  Booking Desk
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#B5A590]">
            <p>
              &copy; {new Date().getFullYear()} {VENUE_CONFIG.business.name} —{' '}
              {VENUE_CONFIG.business.subtitle}. All rights reserved.
            </p>
            <p>{VENUE_CONFIG.business.pricingDisclaimer}</p>
          </div>
        </div>
      </footer>
    </>
  );
};
