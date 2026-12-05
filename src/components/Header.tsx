import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { VENUE_CONFIG } from '../config/venueConfig';

interface HeaderProps {
  onNavigate: (sectionId: string) => void;
  onBookClick: () => void;
}

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'venue', label: 'Our Venue' },
  { id: 'events', label: 'Events' },
  { id: 'packages', label: 'Packages' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'about', label: 'About Us' },
  { id: 'contact', label: 'Contact' },
];

export const Header: React.FC<HeaderProps> = ({ onNavigate, onBookClick }) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 48);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLinkClick = (id: string) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${
        scrolled
          ? 'bg-[#F8F5EF]/95 text-[#30251F] border-b border-[#D8C9B3]'
          : 'bg-[#1B1613]/45 text-[#F8F5EF] border-b border-[#C5A15A]/20'
      }`}
    >
      <div className="max-w-[1280px] mx-auto px-5 md:px-10 h-16 md:h-20 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="font-display text-lg md:text-2xl font-semibold tracking-[0.14em] uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C5A15A]"
        >
          {VENUE_CONFIG.business.name}
        </a>

        {/* Zone 2: Single-line Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-6 text-xs font-medium tracking-[0.12em] uppercase"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="relative py-1 whitespace-nowrap shrink-0 hover:text-[#C5A15A] transition-colors after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[1px] after:bg-[#C5A15A] hover:after:w-full after:transition-all after:duration-200"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single Primary CTA + Mobile Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBookClick}
            className={`px-5 py-2.5 text-xs font-semibold tracking-[0.16em] uppercase rounded-sm transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
              scrolled
                ? 'bg-[#173C32] text-[#F8F5EF] hover:bg-[#1E4E41]'
                : 'bg-[#C5A15A] text-[#1B1613] hover:bg-[#D5B472]'
            }`}
          >
            BOOK NOW
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden p-2 rounded-sm hover:text-[#C5A15A] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#F8F5EF] text-[#30251F] border-t border-[#D8C9B3] px-6 py-5 space-y-3">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.id);
              }}
              className="block py-2 text-xs font-semibold tracking-[0.16em] uppercase border-b border-[#D8C9B3]/40 hover:text-[#C5A15A]"
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
};
