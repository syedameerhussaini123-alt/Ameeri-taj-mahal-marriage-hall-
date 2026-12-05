import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type EventCategory } from './config/venueConfig';
import { Header } from './components/Header';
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

export default function App() {
  const [sceneReady, setSceneReady] = useState(false);
  const [exploreCount, setExploreCount] = useState(0);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedEventType, setSelectedEventType] =
    useState<EventCategory>('marriage');
  const [bookingDeskOpen, setBookingDeskOpen] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);

  // Sync Lenis smooth scroll with GSAP ScrollTrigger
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

  // Pause Lenis scrolling when modal/drawer is open
  useEffect(() => {
    if (bookingOpen || bookingDeskOpen) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
  }, [bookingOpen, bookingDeskOpen]);

  const scrollToSection = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -64 });
    } else {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onExploreEvent = () => {
      setExploreCount((c) => c + 1);
    };
    window.addEventListener('atm:explore-venue', onExploreEvent);
    return () => window.removeEventListener('atm:explore-venue', onExploreEvent);
  }, []);

  const openBookingFor = (eventType: EventCategory = 'marriage') => {
    setSelectedEventType(eventType);
    setBookingOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-[#30251F] overflow-x-hidden">
      <InteractionChrome ready={sceneReady} />

      <Header
        onNavigate={scrollToSection}
        onBookClick={() => openBookingFor('marriage')}
      />

      <main>
        <Hero3D
          exploreTriggerCount={exploreCount}
          onExploreArrive={() => scrollToSection('venue')}
          onBookClick={() => openBookingFor('marriage')}
          onSceneReady={() => setSceneReady(true)}
        />

        <VenueExperience3D onBookClick={() => openBookingFor('marriage')} />

        <ServicesSection onBookEvent={(eventType) => openBookingFor(eventType)} />

        <PricingSection
          onSelectPackage={(eventType) => openBookingFor(eventType)}
        />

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
