import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type EventCategory } from './config/venueConfig';
import { Scene3DCanvas } from './components/Scene3DCanvas';
import { type ActiveSectionKey, Header } from './components/Header';
import { Hero3D } from './components/Hero3D';
import { VenueExperience3D } from './components/VenueExperience3D';
import { ServicesSection } from './components/ServicesSection';
import { PricingSection } from './components/PricingSection';
import { GallerySection } from './components/GallerySection';
import { AboutTestimonialsContactFooter } from './components/AboutTestimonialsContactFooter';
import { BookingModal } from './components/BookingModal';
import { BookingDeskDrawer } from './components/BookingDeskDrawer';
import { InteractionChrome } from './components/InteractionChrome';

gsap.registerPlugin(ScrollTrigger);

const TRACKED_SECTIONS: ActiveSectionKey[] = ['home', 'venue', 'packages', 'gallery', 'reviews'];

export default function App() {
  const [sceneReady, setSceneReady] = useState(false);
  const [activeSection, setActiveSection] = useState<ActiveSectionKey>('home');
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedEventType, setSelectedEventType] = useState<EventCategory>('marriage');
  const [bookingDeskOpen, setBookingDeskOpen] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (bookingOpen || bookingDeskOpen) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
  }, [bookingOpen, bookingDeskOpen]);

  // Track which major section occupies the viewport center for the right rail indicator
  useEffect(() => {
    const elements = TRACKED_SECTIONS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            setActiveSection(entry.target.id as ActiveSectionKey);
          }
        }
      },
      { threshold: [0.35, 0.55] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const scrollToSection = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -54 });
    } else {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const openBookingFor = (eventType: EventCategory = 'marriage') => {
    setSelectedEventType(eventType);
    setBookingOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#efece6] text-[#141414] overflow-x-hidden">
      <InteractionChrome ready={sceneReady} />

      {/* Fixed Full-Screen 3D Ceramic Taj Pavilion Automaton */}
      <Scene3DCanvas onReady={() => setSceneReady(true)} />

      {/* Fixed Grid Guides, Top Bar, Nav, and Right Progress Rail */}
      <Header
        activeSection={activeSection}
        onNavigate={scrollToSection}
        onBookClick={() => openBookingFor('marriage')}
        onOpenBookingDesk={() => setBookingDeskOpen(true)}
      />

      <main className="relative z-20">
        <Hero3D
          onExploreArrive={() => scrollToSection('venue')}
          onBookClick={() => openBookingFor('marriage')}
        />

        <VenueExperience3D onBookClick={() => openBookingFor('marriage')} />

        <ServicesSection onBookEvent={(eventType) => openBookingFor(eventType)} />

        <PricingSection onSelectPackage={(eventType) => openBookingFor(eventType)} />

        <GallerySection />

        <AboutTestimonialsContactFooter
          onNavigate={scrollToSection}
          onBookClick={() => openBookingFor('marriage')}
          onOpenBookingDesk={() => setBookingDeskOpen(true)}
        />
      </main>

      <BookingModal
        isOpen={bookingOpen}
        initialEventType={selectedEventType}
        onClose={() => setBookingOpen(false)}
      />

      <BookingDeskDrawer
        isOpen={bookingDeskOpen}
        onClose={() => setBookingDeskOpen(false)}
      />
    </div>
  );
}
