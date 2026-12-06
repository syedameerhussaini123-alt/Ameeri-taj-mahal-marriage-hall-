import React from 'react';
import { Crown, Gift, Sparkles } from 'lucide-react';
import {
  type EventCategory,
  formatPkr,
  type PackageConfig,
  VENUE_CONFIG,
} from '../config/venueConfig';

interface PricingSectionProps {
  onSelectPackage: (eventType: EventCategory) => void;
}

function getPackageIcon(iconKey: PackageConfig['iconKey']) {
  switch (iconKey) {
    case 'crown':
      return <Crown className="w-4 h-4 text-[#ff5a5f]" aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className="w-4 h-4 text-[#ff8a3d]" aria-hidden="true" />;
    case 'gift':
    default:
      return <Gift className="w-4 h-4 text-[#141414]" aria-hidden="true" />;
  }
}

function packageToDefaultEventType(pkgId: PackageConfig['id']): EventCategory {
  if (pkgId === 'marriage') return 'marriage';
  if (pkgId === 'khinah') return 'khinah';
  return 'birthday';
}

export const PricingSection: React.FC<PricingSectionProps> = ({ onSelectPackage }) => {
  return (
    <section
      id="packages"
      className="relative z-20 py-20 md:py-24 border-t border-[rgba(20,20,20,0.09)] text-[#141414]"
    >
      <div className="pl-[32%] pr-3 min-[901px]:pl-[36%] min-[901px]:pr-[8%]">
        <div className="bg-[#efece6]/92 border border-[rgba(20,20,20,0.12)] p-4 min-[901px]:p-6 mb-8 min-[901px]:mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] min-[901px]:text-[11px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.58)] mb-1.5 min-[901px]:mb-2">
              PACKAGES &amp; PRICING · PKR
            </p>
            <h2 className="font-display text-2xl sm:text-3xl md:text-5xl font-normal tracking-[-0.03em] text-[#141414] text-balance">
              Transparent Negotiable Event Packages
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[rgba(20,20,20,0.68)] max-w-md leading-relaxed">
            {VENUE_CONFIG.business.pricingDisclaimer}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 min-[901px]:gap-6 items-stretch">
          {VENUE_CONFIG.packages.map((pkg, idx) => {
            const isPrimary = idx === 0;
            return (
              <article
                key={pkg.id}
                className={`corner-brackets flex flex-col justify-between p-5 min-[901px]:p-7 bg-[#efece6]/96 transition-transform duration-300 ease-out hover:-translate-y-1 ${
                  isPrimary
                    ? 'grad-outline-box'
                    : 'border border-[rgba(20,20,20,0.22)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4 min-[901px]:mb-5">
                    <span className="font-mono text-[10px] min-[901px]:text-[11px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.6)]">
                      {pkg.code}
                    </span>
                    {getPackageIcon(pkg.iconKey)}
                  </div>

                  <h3 className="font-display text-xl min-[901px]:text-2xl font-medium tracking-[-0.02em] text-[#141414]">
                    {pkg.name}
                  </h3>

                  <div className="mt-4 min-[901px]:mt-5 pb-4 min-[901px]:pb-5 border-b border-[rgba(20,20,20,0.14)]">
                    <div className="flex items-center justify-between gap-2 mb-1 font-mono text-[10px] uppercase tracking-[0.05em]">
                      <span className="text-[rgba(20,20,20,0.58)]">Starting Price</span>
                      <span className="text-[#ff5a5f] font-medium">Negotiable</span>
                    </div>
                    <p className="font-display text-2xl sm:text-3xl min-[901px]:text-4xl font-medium tracking-[-0.03em] text-[#141414] tabular-nums">
                      {formatPkr(pkg.pricePkr)}
                    </p>
                  </div>

                  <p className="mt-4 min-[901px]:mt-5 text-xs sm:text-sm text-[rgba(20,20,20,0.72)] leading-relaxed">
                    {pkg.description}
                  </p>
                </div>

                <div className="mt-7">
                  <button
                    type="button"
                    onClick={() => onSelectPackage(packageToDefaultEventType(pkg.id))}
                    className={`w-full py-3 px-4 font-mono text-[11px] uppercase tracking-[0.05em] transition-colors cursor-pointer whitespace-nowrap ${
                      isPrimary
                        ? 'cta-grad-clip text-[#141414] hover:bg-[#141414] hover:text-[#efece6]'
                        : 'border border-[#141414] bg-transparent text-[#141414] hover:bg-[#141414] hover:text-[#efece6]'
                    }`}
                  >
                    {pkg.ctaLabel}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
