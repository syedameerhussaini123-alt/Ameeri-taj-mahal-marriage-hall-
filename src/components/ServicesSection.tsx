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
    <section id="events" className="py-20 md:py-28 bg-[#F8F5EF] text-[#30251F]">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div>
            <p className="text-xs tracking-[0.25em] uppercase text-[#173C32] font-semibold mb-2">
              Events &amp; Services
            </p>
            <h2 className="font-display text-3xl md:text-5xl font-medium text-[#30251F] text-balance">
              Celebrations Curated With Architectural Grace
            </h2>
          </div>
          <p className="text-sm md:text-base text-[#5B4B42] max-w-md leading-relaxed">
            Every gathering is framed within serene ivory marble, warm lighting, and attentive
            hospitality tailored to the occasion.
          </p>
        </div>

        {/* Asymmetric Editorial Grid (2 large + 3 balanced below) */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
          {VENUE_CONFIG.services.map((service, idx) => {
            const pkg = getPackageForEventType(service.id);
            const isTopRow = idx < 2;
            const spanClass = isTopRow ? 'md:col-span-3' : 'md:col-span-2';
            const imgFailed = failedImages[service.id];
            const isHovered = hoveredCard === service.id;

            return (
              <article
                key={service.id}
                onMouseEnter={() => setHoveredCard(service.id)}
                onMouseLeave={() => setHoveredCard(null)}
                className={`${spanClass} group flex flex-col bg-[#EDE4D5]/45 border border-[#D8C9B3] rounded-sm overflow-hidden transition-transform duration-300 ease-out hover:-translate-y-1`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#231C18]">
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
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#231C18] to-[#173C32] text-[#E8D7B5]">
                      <Landmark className="w-8 h-8 text-[#C5A15A] mb-2" aria-hidden="true" />
                      <span className="font-display text-lg">{service.title}</span>
                    </div>
                  )}
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1B1613]/60 via-transparent to-transparent"
                    aria-hidden="true"
                  />
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6E5C52] mb-2">
                      <span className="font-semibold tracking-[0.2em] text-[#173C32] tabular-nums">
                        {service.index}.
                      </span>
                      <span className="tabular-nums font-medium text-[#5B4B42]">
                        Starting {formatPkr(pkg.pricePkr)}
                      </span>
                    </div>
                    <h3 className="font-display text-2xl md:text-3xl font-medium text-[#30251F]">
                      {service.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#5B4B42] leading-relaxed">
                      {service.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#D8C9B3]/70 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onBookEvent(service.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] uppercase text-[#173C32] hover:text-[#C5A15A] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{service.ctaLabel}</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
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
