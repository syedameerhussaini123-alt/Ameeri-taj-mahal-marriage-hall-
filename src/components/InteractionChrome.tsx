import React, { useEffect, useRef, useState } from 'react';
import { VENUE_CONFIG } from '../config/venueConfig';

interface InteractionChromeProps {
  ready: boolean;
}

export const InteractionChrome: React.FC<InteractionChromeProps> = ({ ready }) => {
  const [curtainDismissed, setCurtainDismissed] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const cursorRingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ready) {
      const timer = window.setTimeout(() => setCurtainDismissed(true), 450);
      return () => window.clearTimeout(timer);
    }
  }, [ready]);

  // Safety timeout so loading curtain never blocks UI
  useEffect(() => {
    const fallback = window.setTimeout(() => setCurtainDismissed(true), 2400);
    return () => window.clearTimeout(fallback);
  }, []);

  // Scroll Progress Bar
  useEffect(() => {
    const updateProgress = () => {
      const bar = progressBarRef.current;
      if (!bar) return;
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      bar.style.transform = `scaleX(${pct})`;
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    return () => window.removeEventListener('scroll', updateProgress);
  }, []);

  // Desktop Custom Cursor (disabled on touch devices & reduced motion)
  useEffect(() => {
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isFinePointer || reduced) return;

    const ring = cursorRingRef.current;
    if (!ring) return;

    let mouseX = -100;
    let mouseY = -100;
    let curX = -100;
    let curY = -100;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      ring.style.opacity = '1';
    };

    const onLeave = () => {
      ring.style.opacity = '0';
    };

    const loop = () => {
      curX += (mouseX - curX) * 0.22;
      curY += (mouseY - curY) * 0.22;
      ring.style.transform = `translate3d(${curX - 14}px, ${curY - 14}px, 0)`;
      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <>
      {/* Top Scroll Progress Indicator */}
      <div
        className="fixed top-0 left-0 right-0 h-[2px] z-50 pointer-events-none"
        aria-hidden="true"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full bg-[#C5A15A] origin-left scale-x-0 transition-transform duration-75"
        />
      </div>

      {/* Subtle Desktop Custom Cursor Ring */}
      <div
        ref={cursorRingRef}
        aria-hidden="true"
        className="hidden md:block fixed top-0 left-0 w-7 h-7 rounded-full border border-[#C5A15A]/70 pointer-events-none z-50 opacity-0 transition-opacity duration-200"
      />

      {/* Cinematic Opening Veil */}
      {!curtainDismissed && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1B1613] text-[#F8F5EF] transition-opacity duration-700 ${
            ready ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <p className="text-[11px] tracking-[0.3em] uppercase text-[#C5A15A] mb-2">
            {VENUE_CONFIG.business.subtitle}
          </p>
          <p className="font-display text-3xl md:text-5xl tracking-[0.14em] text-[#F8F5EF]">
            {VENUE_CONFIG.business.name}
          </p>
          <div className="mt-6 w-24 h-[1px] bg-[#C5A15A]/60" />
        </div>
      )}
    </>
  );
};
