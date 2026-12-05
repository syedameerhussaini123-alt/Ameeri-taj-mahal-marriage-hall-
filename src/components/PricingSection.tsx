import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Crown, Gift, Sparkles } from 'lucide-react';
import {
  type EventCategory,
  formatPkr,
  type PackageConfig,
  VENUE_CONFIG,
} from '../config/venueConfig';

gsap.registerPlugin(ScrollTrigger);

interface PricingSectionProps {
  onSelectPackage: (eventType: EventCategory) => void;
}

function getPackageIcon(iconKey: PackageConfig['iconKey']) {
  switch (iconKey) {
    case 'crown':
      return <Crown className="w-5 h-5 text-[#C5A15A]" aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className="w-5 h-5 text-[#C5A15A]" aria-hidden="true" />;
    case 'gift':
    default:
      return <Gift className="w-5 h-5 text-[#C5A15A]" aria-hidden="true" />;
  }
}

function packageToDefaultEventType(pkgId: PackageConfig['id']): EventCategory {
  if (pkgId === 'marriage') return 'marriage';
  if (pkgId === 'khinah') return 'khinah';
  return 'birthday';
}

export const PricingSection: React.FC<PricingSectionProps> = ({ onSelectPackage }) => {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.from('.pkg-price-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 78%',
          once: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="packages"
      ref={sectionRef}
      className="py-20 md:py-28 bg-[#EDE4D5]/65 border-t border-b border-[#D8C9B3]/70 text-[#30251F]"
    >
      <div className="max-w-[1200px] mx-auto px-6 md:px-10">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="text-xs tracking-[0.25em] uppercase text-[#173C32] font-semibold mb-2">
            Packages &amp; Pricing
          </p>
          <h2 className="font-display text-3xl md:text-5xl font-medium text-[#30251F] text-balance">
            Transparent Event Packages in PKR
          </h2>
          <p className="mt-3 text-sm md:text-base text-[#5B4B42]">
            Select the celebration category tailored to your occasion. Prices shown below represent
            our current starting package rates.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 items-stretch">
          {VENUE_CONFIG.packages.map((pkg, idx) => {
            const isPrimary = idx === 0;
            return (
              <article
                key={pkg.id}
                className={`flex flex-col justify-between p-8 rounded-sm bg-[#F8F5EF] border transition-transform duration-300 ease-out hover:-translate-y-1.5 ${
                  isPrimary
                    ? 'border-[#C5A15A] shadow-sm'
                    : 'border-[#C5A15A]/55'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-6">
                    <span className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#6E5C52]">
                      {pkg.code}
                    </span>
                    {getPackageIcon(pkg.iconKey)}
                  </div>

                  <h3 className="font-display text-2xl md:text-3xl font-medium text-[#30251F] tracking-wide">
                    {pkg.name}
                  </h3>

                  <div className="mt-5 pb-5 border-b border-[#D8C9B3]/80">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="text-[11px] uppercase tracking-[0.18em] text-[#6E5C52]">
                        Starting Price
                      </p>
                      <span className="text-[11px] uppercase tracking-[0.16em] text-[#C5A15A] font-semibold">
                        Negotiable
                      </span>
                    </div>
                    <p className="pkg-price-reveal font-display text-4xl md:text-5xl font-semibold text-[#173C32] tabular-nums">
                      {formatPkr(pkg.pricePkr)}
                    </p>
                  </div>

                  <p className="mt-5 text-sm md:text-base text-[#5B4B42] leading-relaxed">
                    {pkg.description}
                  </p>
                </div>

                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => onSelectPackage(packageToDefaultEventType(pkg.id))}
                    className={`w-full py-3.5 px-5 text-xs font-semibold tracking-[0.16em] uppercase rounded-sm transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                      isPrimary
                        ? 'bg-[#C5A15A] text-[#1B1613] hover:bg-[#B48F49]'
                        : 'bg-[#173C32] text-[#F8F5EF] hover:bg-[#1E4D40]'
                    }`}
                  >
                    {pkg.ctaLabel}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <p className="mt-8 text-center text-xs md:text-sm text-[#5B4B42] italic">
          {VENUE_CONFIG.business.pricingDisclaimer}
        </p>
      </div>
    </section>
  );
};
