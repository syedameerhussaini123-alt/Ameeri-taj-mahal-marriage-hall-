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
    <section
      id="gallery"
      className="relative z-20 py-20 md:py-24 border-t border-[rgba(20,20,20,0.09)] text-[#141414]"
    >
      <div className="pl-[32%] pr-3 min-[901px]:pl-[36%] min-[901px]:pr-[8%]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 min-[901px]:gap-6 mb-8 min-[901px]:mb-10 bg-[#efece6]/92 p-4 min-[901px]:p-5 border border-[rgba(20,20,20,0.12)]">
          <div>
            <p className="font-mono text-[10px] min-[901px]:text-[11px] uppercase tracking-[0.06em] text-[rgba(20,20,20,0.58)] mb-1.5 min-[901px]:mb-2">
              VENUE PHOTOGRAPHY
            </p>
            <h2 className="font-display text-2xl sm:text-3xl md:text-5xl font-normal tracking-[-0.03em] text-[#141414] text-balance">
              Moments &amp; Hall Showcase
            </h2>
          </div>

          {/* Interactive Category Filter Bar */}
          <div
            role="tablist"
            aria-label="Filter gallery by event category"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#efece6] border border-[rgba(20,20,20,0.2)]"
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
                  className={`px-2.5 min-[901px]:px-3 py-1.5 font-mono text-[9.5px] min-[901px]:text-[10px] uppercase tracking-[0.05em] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#141414] text-[#efece6]'
                      : 'text-[rgba(20,20,20,0.62)] hover:text-[#141414]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Gallery Grid */}
        <div className="grid grid-cols-1 min-[901px]:grid-cols-2 gap-5">
          {filteredItems.map((item, idx) => {
            const imgFailed = failedImages[item.id];
            return (
              <figure
                key={item.id}
                className="corner-brackets group bg-[#efece6]/95 border border-[rgba(20,20,20,0.18)]"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  aria-label={`Open lightbox for ${item.title}`}
                  className="relative block w-full aspect-[4/3] overflow-hidden bg-[#2a2928] text-left cursor-pointer border-b border-[rgba(20,20,20,0.12)]"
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
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#2a2928] text-[#efece6]">
                      <Landmark className="w-8 h-8 mb-2" aria-hidden="true" />
                      <span className="font-display text-lg">{item.title}</span>
                    </div>
                  )}
                  <span className="absolute top-3 right-3 p-2 bg-[#efece6]/95 text-[#141414] border border-[rgba(20,20,20,0.2)] opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>
                <figcaption className="p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.58)]">
                    {item.category}
                  </p>
                  <p className="font-display text-lg font-medium text-[#141414] mt-0.5">
                    {item.title}
                  </p>
                  <p className="text-xs text-[rgba(20,20,20,0.65)] mt-0.5">{item.subtitle}</p>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>

      {/* Lightbox Modal */}
      {currentLightboxItem && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141414]/90"
          role="dialog"
          aria-modal="true"
          aria-label={currentLightboxItem.title}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close lightbox"
            className="absolute top-5 right-5 p-2.5 bg-[#efece6] text-[#141414] border border-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors cursor-pointer"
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
            className="absolute left-4 md:left-8 p-3 bg-[#efece6] text-[#141414] border border-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="max-w-4xl w-full bg-[#efece6] border border-[#141414] overflow-hidden">
            <img
              src={currentLightboxItem.imageUrl}
              alt={currentLightboxItem.imageAlt}
              referrerPolicy="no-referrer"
              className="w-full max-h-[72vh] object-contain bg-[#141414]"
            />
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[#141414]">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[rgba(20,20,20,0.58)]">
                  {currentLightboxItem.category}
                </p>
                <h3 className="font-display text-2xl font-medium text-[#141414]">
                  {currentLightboxItem.title}
                </h3>
                <p className="text-xs text-[rgba(20,20,20,0.68)] mt-0.5">
                  {currentLightboxItem.isPlaceholderNotice}
                </p>
              </div>
              <span className="font-mono text-xs text-[#141414] tabular-nums shrink-0">
                0{lightboxIndex + 1} / 0{filteredItems.length}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setLightboxIndex((lightboxIndex + 1) % filteredItems.length)
            }
            aria-label="Next image"
            className="absolute right-4 md:right-8 p-3 bg-[#efece6] text-[#141414] border border-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </section>
  );
};
