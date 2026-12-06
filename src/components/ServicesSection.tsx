import React, { useState } from 'react';
import { ArrowUpRight, Landmark } from 'lucide-react';
import {
  type EventCategory,
  formatPkr,
  getPackageForEventType,
  VENUE_CONFIG,
} from '../config/venueConfig';

interface ServicesSectionProps {
  onBookEvent: (eventType: EventCategory) => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onBookEvent }) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

  return (
    <section
      id="events"
      className="relative z-20 py-20 md:py-24 border-t border-[rgba(20,20,20,0.09)] text-[#141414]"
    >
      <div className="pl-[32%] pr-3 min-[901px]:pl-[36%] min-[901px]:pr-[8%]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 min-[901px]:gap-6 mb-8 min-[901px]:mb-12 bg-[#efece6]/90 p-4 min-[901px]:p-5 border border-[rgba(20,20,20,0.12)]">
          <div>
            <p className="font-mono text-[10px] min-[901px]:text-[11px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.58)] mb-1.5 min-[901px]:mb-2">
              EVENTS &amp; SERVICES
            </p>
            <h2 className="font-display text-2xl sm:text-3xl md:text-5xl font-normal tracking-[-0.03em] text-[#141414] text-balance">
              Celebrations Curated With Precision
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[rgba(20,20,20,0.68)] max-w-md leading-relaxed">
            Every gathering is framed within marble architecture, luminous floral stages, and
            attentive hospitality tailored to your occasion.
          </p>
        </div>

        {/* Side Photo Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {VENUE_CONFIG.services.map((service, idx) => {
            const pkg = getPackageForEventType(service.id);
            const spanClass = idx === 0 ? 'md:col-span-2' : 'md:col-span-1';
            const imgFailed = failedImages[service.id];
            const isHovered = hoveredCard === service.id;

            return (
              <article
                key={service.id}
                onMouseEnter={() => setHoveredCard(service.id)}
                onMouseLeave={() => setHoveredCard(null)}
                className={`${spanClass} corner-brackets group flex flex-col bg-[#efece6]/95 border border-[rgba(20,20,20,0.18)] transition-transform duration-300 ease-out hover:-translate-y-1`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#2a2928] border-b border-[rgba(20,20,20,0.12)]">
                  {!imgFailed ? (
                    <img
                      src={service.imageUrl}
                      alt={service.imageAlt}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [service.id]: true }))
                      }
                      className={`w-full h-full object-cover transition-transform duration-500 ease-out ${
                        isHovered ? 'scale-105' : 'scale-100'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#2a2928] text-[#efece6]">
                      <Landmark className="w-8 h-8 mb-2" aria-hidden="true" />
                      <span className="font-display text-lg">{service.title}</span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.6)] mb-2">
                      <span className="tabular-nums text-[#141414] font-medium">
                        {service.index}.
                      </span>
                      <span className="tabular-nums">
                        {formatPkr(pkg.pricePkr)} · Negotiable
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#141414]">
                      {service.title}
                    </h3>
                    <p className="mt-2 text-sm text-[rgba(20,20,20,0.7)] leading-relaxed">
                      {service.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-3.5 border-t border-[rgba(20,20,20,0.12)] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onBookEvent(service.id)}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.05em] text-[#141414] hover:text-[#ff5a5f] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{service.ctaLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
