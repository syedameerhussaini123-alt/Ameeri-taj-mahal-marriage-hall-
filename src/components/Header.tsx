import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { VENUE_CONFIG } from '../config/venueConfig';

export type ActiveSectionKey = 'home' | 'venue' | 'packages' | 'gallery' | 'reviews';

interface HeaderProps {
  activeSection: ActiveSectionKey;
  onNavigate: (sectionId: string) => void;
  onBookClick: () => void;
  onOpenBookingDesk: () => void;
}

const NAV_ITEMS = [
  { id: 'venue', label: 'Venue' },
  { id: 'events', label: 'Events' },
  { id: 'packages', label: 'Packages' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'contact', label: 'Contact' },
];

const RAIL_LABELS: Record<ActiveSectionKey, { label: string; topPct: number }> = {
  home: { label: 'INTRO', topPct: 0 },
  venue: { label: 'HALL & 3D', topPct: 20 },
  packages: { label: 'PACKAGES', topPct: 40 },
  gallery: { label: 'GALLERY', topPct: 60 },
  reviews: { label: 'REVIEWS', topPct: 78 },
};

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onNavigate,
  onBookClick,
  onOpenBookingDesk,
}) => {
  const [scrolledPast40, setScrolledPast40] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [railMenuOpen, setRailMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolledPast40(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const topBarHidden = bannerDismissed || scrolledPast40;
  const railState = RAIL_LABELS[activeSection] ?? RAIL_LABELS.home;

  const handleLinkClick = (id: string) => {
    setMobileMenuOpen(false);
    setRailMenuOpen(false);
    onNavigate(id);
  };

  return (
    <>
      {/* Fixed Architectural Vertical Guides (17%, 50%, 83%) */}
      <div
        aria-hidden="true"
        className="hidden min-[901px]:block fixed inset-0 z-0 pointer-events-none"
      >
        <div className="absolute top-0 bottom-0 left-[17%] w-px bg-[rgba(20,20,20,0.09)]" />
        <div className="absolute top-0 bottom-0 left-[50%] w-px bg-[rgba(20,20,20,0.09)]" />
        <div className="absolute top-0 bottom-0 left-[83%] w-px bg-[rgba(20,20,20,0.09)]" />
      </div>

      {/* Top Announcement Bar (30px tall) */}
      <div
        className="fixed top-0 left-0 right-0 z-40 h-[30px] bg-[#efece6] border-b border-[rgba(20,20,20,0.09)] flex items-center justify-between px-4 min-[901px]:px-6 transition-transform duration-500"
        style={{
          transitionTimingFunction: 'cubic-bezier(.6,0,.2,1)',
          transform: topBarHidden ? 'translateY(-100%)' : 'translateY(0)',
        }}
      >
        <div className="w-4 hidden sm:block" aria-hidden="true" />
        <button
          type="button"
          onClick={() => handleLinkClick('packages')}
          className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.05em] text-[#141414] truncate hover:text-[#ff5a5f] transition-colors cursor-pointer"
        >
          <strong className="font-medium">New:</strong> Ameeri Taj Mahal Quetta — Marriage, Khinah
          &amp; Party Packages Open &#8599;
        </button>
        <button
          type="button"
          onClick={() => setBannerDismissed(true)}
          aria-label="Close announcement bar"
          className="text-[#141414]/70 hover:text-[#141414] p-1 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Fixed Navigation Bar (52px tall) */}
      <header
        className="fixed left-0 right-0 z-40 h-[52px] bg-[#efece6]/92 border-b border-[rgba(20,20,20,0.09)] transition-all duration-500"
        style={{
          transitionTimingFunction: 'cubic-bezier(.6,0,.2,1)',
          top: topBarHidden ? '0px' : '30px',
        }}
      >
        <div className="h-full w-full flex min-[901px]:grid min-[901px]:grid-cols-[17%_1fr_14%_17%] items-center justify-between px-4 min-[901px]:px-0">
          {/* Column 1 (17%): Gradient Arch Logo + Brand Name */}
          <div className="min-[901px]:px-4 flex items-center">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('home');
              }}
              className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#141414]"
            >
              {/* 27px Rounded-Square C-Mark Stroked with Orange -> Pink Gradient & Two Dots */}
              <svg
                width="27"
                height="27"
                viewBox="0 0 27 27"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <defs>
                  <linearGradient id="atm-logo-grad" x1="0" y1="0" x2="27" y2="27" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ffb347" />
                    <stop offset="35%" stopColor="#ff8a3d" />
                    <stop offset="68%" stopColor="#ff5a5f" />
                    <stop offset="100%" stopColor="#ff3d8b" />
                  </linearGradient>
                </defs>
                <path
                  d="M21.5 9.5V6.5C21.5 4.29 19.71 2.5 17.5 2.5H7.5C5.29 2.5 3.5 4.29 3.5 6.5V20.5C3.5 22.71 5.29 24.5 7.5 24.5H17.5C19.71 24.5 21.5 22.71 21.5 20.5V17.5"
                  stroke="url(#atm-logo-grad)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="10.2" cy="13.5" r="1.65" fill="#141414" />
                <circle cx="15.8" cy="13.5" r="1.65" fill="#141414" />
              </svg>
              <span className="font-display text-[15px] min-[1180px]:text-[18px] font-medium tracking-[-0.02em] text-[#141414]">
                {VENUE_CONFIG.business.name}
              </span>
            </a>
          </div>

          {/* Column 2 (1fr): Mono Nav Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden min-[901px]:flex items-center gap-5 min-[1180px]:gap-7 px-6 font-mono text-[11px] uppercase tracking-[0.05em] text-[#141414]"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.id);
                }}
                className="relative py-1 whitespace-nowrap shrink-0 hover:text-[#ff5a5f] transition-colors after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[1px] after:bg-[#141414] hover:after:w-full after:transition-all after:duration-200"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Column 3 (14%): Excel & Desk Cell with Side Hairlines */}
          <div className="hidden min-[901px]:flex h-full items-center justify-center border-x border-[rgba(20,20,20,0.09)] px-2">
            <button
              type="button"
              onClick={onOpenBookingDesk}
              className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#141414] hover:text-[#ff5a5f] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Excel &amp; Desk &#8599;
            </button>
          </div>

          {/* Column 4 (17%): Clipped Gradient CTA Button + Mobile Toggle */}
          <div className="min-[901px]:px-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onBookClick}
              className="cta-grad-clip h-[30px] px-3.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <span aria-hidden="true" className="text-[9px]">
                &#8226;&#8226;
              </span>
              <span>BOOK NOW</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="min-[901px]:hidden p-1.5 text-[#141414] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="min-[901px]:hidden bg-[#efece6] border-b border-[rgba(20,20,20,0.16)] px-5 py-4 space-y-2">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.id);
                }}
                className="block py-2 font-mono text-[11px] uppercase tracking-[0.05em] text-[#141414] border-b border-[rgba(20,20,20,0.09)]"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenBookingDesk();
              }}
              className="block w-full text-left py-2 font-mono text-[11px] uppercase tracking-[0.05em] text-[#141414]"
            >
              Excel &amp; Desk &#8599;
            </button>
          </div>
        )}
      </header>

      {/* Fixed Right Section Rail (270px tall, desktop only) */}
      <aside
        aria-label="Section Progress Rail"
        className="hidden min-[901px]:flex fixed right-4 xl:right-6 top-1/2 -translate-y-1/2 z-40 h-[270px] flex-col items-end justify-between"
      >
        <div className="relative h-[220px] flex items-center pr-1">
          {/* Floating Dial Label sliding to section position */}
          <div
            className="absolute right-4 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#141414] bg-[#efece6]/90 px-1.5 py-0.5 border border-[rgba(20,20,20,0.14)] whitespace-nowrap transition-all duration-700"
            style={{ top: `${railState.topPct}%` }}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <circle cx="5" cy="5" r="3.8" stroke="#141414" strokeWidth="1" />
              <line x1="5" y1="5" x2="7.5" y2="2.5" stroke="#ff5a5f" strokeWidth="1.2" />
            </svg>
            <span>{railState.label}</span>
          </div>

          {/* Column of 14 tiny architectural dots */}
          <div className="flex flex-col justify-between h-full py-1" aria-hidden="true">
            {Array.from({ length: 14 }).map((_, i) => (
              <span
                key={i}
                className="w-[2.5px] h-[2.5px] rounded-full bg-[#141414]/45 block"
              />
            ))}
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setRailMenuOpen((o) => !o)}
            className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#141414] hover:text-[#ff5a5f] transition-colors cursor-pointer bg-[#efece6]/90 px-1.5 py-0.5"
          >
            &#8801; MENU
          </button>
          {railMenuOpen && (
            <div className="absolute right-0 bottom-7 w-40 bg-[#efece6] border border-[rgba(20,20,20,0.22)] p-2 space-y-1 shadow-sm">
              {[
                ['home', '01 Intro'],
                ['venue', '02 Hall & 3D'],
                ['events', '03 Events'],
                ['packages', '04 Packages'],
                ['gallery', '05 Gallery'],
                ['reviews', '06 Reviews'],
                ['contact', '07 Contact'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleLinkClick(id)}
                  className="block w-full text-left px-2 py-1 font-mono text-[10px] uppercase tracking-[0.05em] text-[#141414] hover:bg-[#141414] hover:text-[#efece6] transition-colors cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
