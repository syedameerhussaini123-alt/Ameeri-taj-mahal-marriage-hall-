import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Landmark, Maximize2, X } from 'lucide-react';
import { type GalleryCategory, VENUE_CONFIG } from '../config/venueConfig';

const FILTER_CATEGORIES: GalleryCategory[] = [
  'ALL',
  'MARRIAGE',
  'KHINAH',
  'BIRTHDAY',
  'OTHER EVENTS',
];

export const GallerySection: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<GalleryCategory>('ALL');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredItems = useMemo(() => {
    if (activeCategory === 'ALL') return VENUE_CONFIG.gallery;
    return VENUE_CONFIG.gallery.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filteredItems.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + filteredItems.length) % filteredItems.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredItems.length]);

  const currentLightboxItem =
    lightboxIndex !== null ? filteredItems[lightboxIndex] ?? null : null;

  return (
    <section id="gallery" className="py-20 md:py-28 bg-[#F8F5EF] text-[#30251F]">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs tracking-[0.25em] uppercase text-[#173C32] font-semibold mb-2">
              Visual Showcase
            </p>
            <h2 className="font-display text-3xl md:text-5xl font-medium text-[#30251F] text-balance">
              Moments &amp; Architectural Atmosphere
            </h2>
          </div>

          {/* Interactive Category Filter Bar */}
          <div
            role="tablist"
            aria-label="Filter gallery by event category"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDE4D5] border border-[#D8C9B3] rounded-sm"
          >
            {FILTER_CATEGORIES.map((category) => {
              const active = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveCategory(category);
                    setLightboxIndex(null);
                  }}
                  className={`px-3.5 py-2 text-[11px] font-semibold tracking-[0.14em] uppercase rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#173C32] text-[#F8F5EF]'
                      : 'text-[#5B4B42] hover:text-[#30251F]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-[#6E5C52] mb-8">
          Photographs of Ameer Taj Mahal — Marriage Hall &amp; Events, showcasing our interior
          stage decorations, Khinah setups, and exterior facade.
        </p>

        {/* Gallery Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item, idx) => {
            const imgFailed = failedImages[item.id];
            return (
              <figure
                key={item.id}
                className="group bg-[#EDE4D5]/40 border border-[#D8C9B3] rounded-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  aria-label={`Open lightbox for ${item.title}`}
                  className="relative block w-full aspect-[4/3] overflow-hidden bg-[#231C18] text-left cursor-pointer"
                >
                  {!imgFailed ? (
                    <img
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#231C18] to-[#173C32] text-[#E8D7B5]">
                      <Landmark className="w-8 h-8 text-[#C5A15A] mb-2" aria-hidden="true" />
                      <span className="font-display text-lg">{item.title}</span>
                    </div>
                  )}
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1B1613]/65 via-transparent to-transparent opacity-80 group-hover:opacity-95 transition-opacity"
                    aria-hidden="true"
                  />
                  <span className="absolute top-3 right-3 p-2 bg-[#1B1613]/75 text-[#F8F5EF] rounded-sm opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>
                <figcaption className="p-4">
                  <p className="text-[11px] tracking-[0.14em] uppercase text-[#173C32] font-semibold">
                    {item.category}
                  </p>
                  <p className="font-display text-xl font-medium text-[#30251F] mt-0.5">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#6E5C52] mt-0.5">{item.subtitle}</p>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>

      {/* Lightbox Modal */}
      {currentLightboxItem && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16110E]/92"
          role="dialog"
          aria-modal="true"
          aria-label={currentLightboxItem.title}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close lightbox"
            className="absolute top-5 right-5 p-2.5 bg-[#2C231E] text-[#F8F5EF] rounded-sm hover:bg-[#C5A15A] hover:text-[#1B1613] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() =>
              setLightboxIndex(
                (lightboxIndex - 1 + filteredItems.length) % filteredItems.length
              )
            }
            aria-label="Previous image"
            className="absolute left-4 md:left-8 p-3 bg-[#2C231E]/90 text-[#F8F5EF] rounded-sm hover:bg-[#C5A15A] hover:text-[#1B1613] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="max-w-4xl w-full bg-[#1B1613] border border-[#C5A15A]/45 rounded-sm overflow-hidden">
            <img
              src={currentLightboxItem.imageUrl}
              alt={currentLightboxItem.imageAlt}
              referrerPolicy="no-referrer"
              className="w-full max-h-[72vh] object-contain bg-[#16110E]"
            />
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[#F8F5EF]">
              <div>
                <p className="text-xs tracking-[0.2em] uppercase text-[#C5A15A]">
                  {currentLightboxItem.category}
                </p>
                <h3 className="font-display text-2xl text-[#F8F5EF]">
                  {currentLightboxItem.title}
                </h3>
                <p className="text-xs text-[#D8C9B3] mt-0.5">
                  {currentLightboxItem.isPlaceholderNotice}
                </p>
              </div>
              <span className="text-xs text-[#E8D7B5] tabular-nums shrink-0">
                {lightboxIndex + 1} / {filteredItems.length}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setLightboxIndex((lightboxIndex + 1) % filteredItems.length)
            }
            aria-label="Next image"
            className="absolute right-4 md:right-8 p-3 bg-[#2C231E]/90 text-[#F8F5EF] rounded-sm hover:bg-[#C5A15A] hover:text-[#1B1613] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </section>
  );
};
