import React, { useEffect, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { VENUE_CONFIG } from '../config/venueConfig';

interface Hero3DProps {
  onExploreArrive: () => void;
  onBookClick: () => void;
}

const PROMPTS = [
  'Book the Grand Marriage Hall for a memorable wedding reception.',
  'Arrange a colorful Khinah & Mehndi evening with umbrella canopy.',
  'Host a birthday or private family celebration in Hazara Town.',
  'View negotiable PKR packages starting from PKR 29,999.',
];

const FEATURE_ROWS = [
  { label: 'MARRIAGE HALL', dim: false, target: 'events' },
  { label: 'KHINAH / MEHNDI', dim: false, target: 'events' },
  { label: 'PRIVATE PARTIES', dim: false, target: 'events' },
  { label: 'NEGOTIABLE RATES', dim: true, target: 'packages' },
];

export const Hero3D: React.FC<Hero3DProps> = ({
  onExploreArrive,
  onBookClick,
}) => {
  const [promptIndex, setPromptIndex] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [phase, setPhase] = useState<'typing' | 'hold' | 'deleting' | 'pause'>('typing');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Typing loop: 38ms/char, hold 2.6s, delete 2 chars/14ms, pause 250ms
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const currentPrompt = PROMPTS[promptIndex];
    if (reduced) {
      setTypedText(currentPrompt);
      return;
    }

    let timer = 0;
    if (phase === 'typing') {
      if (typedText.length < currentPrompt.length) {
        timer = window.setTimeout(() => {
          setTypedText(currentPrompt.slice(0, typedText.length + 1));
        }, 38);
      } else {
        setPhase('hold');
      }
    } else if (phase === 'hold') {
      timer = window.setTimeout(() => {
        setPhase('deleting');
      }, 2600);
    } else if (phase === 'deleting') {
      if (typedText.length > 0) {
        timer = window.setTimeout(() => {
          setTypedText((prev) => prev.slice(0, Math.max(0, prev.length - 2)));
        }, 14);
      } else {
        setPhase('pause');
      }
    } else if (phase === 'pause') {
      timer = window.setTimeout(() => {
        setPromptIndex((idx) => (idx + 1) % PROMPTS.length);
        setPhase('typing');
      }, 250);
    }

    return () => window.clearTimeout(timer);
  }, [phase, promptIndex, typedText]);

  const nextPrompt = PROMPTS[(promptIndex + 1) % PROMPTS.length];

  const scrollToTarget = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="home"
      className="relative z-20 min-h-screen w-full overflow-hidden pt-[96px] min-[901px]:pt-[82px] pb-10 min-[901px]:pb-0"
    >
      {/* Horizontal Rule level with prompt box top (desktop: top 15%) */}
      <div
        aria-hidden="true"
        className="hidden min-[901px]:block absolute left-[4%] right-[4%] min-[1280px]:left-[6%] min-[1280px]:right-[6%] top-[15%] h-px bg-[rgba(20,20,20,0.09)] pointer-events-none"
      />

      {/* Prompt Box: right of robot on mobile (32%..97%), left column on desktop (4%..28%) */}
      <div className="relative min-[901px]:absolute min-[901px]:left-[4%] min-[1280px]:left-[6%] min-[901px]:top-[15%] w-full pl-[32%] pr-3 min-[901px]:px-0 min-[901px]:w-[24%] min-[901px]:max-w-[340px]">
        {/* 42px Square Tab with Serif Quote */}
        <div className="w-[38px] h-[38px] min-[901px]:w-[42px] min-[901px]:h-[42px] border border-b-0 border-[rgba(20,20,20,0.22)] bg-[#efece6]/95 flex items-center justify-center">
          <span
            className="text-[24px] min-[901px]:text-[28px] leading-none font-bold text-[#141414] translate-y-1.5"
            style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            aria-hidden="true"
          >
            &ldquo;
          </span>
        </div>

        {/* 1px Outlined Typing Prompt Box with 7px Corner Brackets */}
        <button
          type="button"
          onClick={onBookClick}
          className="corner-brackets w-full text-left border border-[rgba(20,20,20,0.26)] bg-[#efece6]/95 p-3 min-[901px]:p-3.5 hover:border-[#141414] transition-colors cursor-pointer block"
        >
          <p className="font-mono text-[10px] min-[901px]:text-[11px] uppercase leading-[1.45] tracking-[0.04em] text-[#141414] min-h-[3.2em]">
            <span>{typedText}</span>
            <span
              aria-hidden="true"
              className="inline-block w-[6px] h-[11px] bg-[#141414] align-middle ml-1 animate-caret"
            />
          </p>
        </button>

        {/* Next Prompt Preview in Faint Ink */}
        <p className="mt-2 font-mono text-[9.5px] min-[901px]:text-[10px] uppercase tracking-[0.04em] leading-relaxed text-[rgba(20,20,20,0.48)] line-clamp-2 pr-1">
          {nextPrompt}
        </p>
      </div>

      {/* Right Side Feature Table & Large Hero Venue Exterior Photo (32%..97% on mobile; 61%..95% on desktop) */}
      <div className="relative min-[901px]:flex flex-col items-stretch min-[901px]:absolute min-[901px]:right-[4%] min-[1280px]:right-[5%] min-[901px]:top-[15%] w-full pl-[32%] pr-3 min-[901px]:px-0 mt-4 min-[901px]:mt-0 min-[901px]:w-[33%] min-[1200px]:w-[34%] min-[901px]:max-w-[540px] pt-1 min-[901px]:pt-2">
        <div className="hidden min-[901px]:block w-full border-t border-[rgba(20,20,20,0.09)]">
          {FEATURE_ROWS.map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={() => scrollToTarget(row.target)}
              className={`relative w-full h-[21px] border-b border-[rgba(20,20,20,0.09)] flex items-center justify-end pr-2 font-mono text-[10px] uppercase tracking-[0.06em] transition-colors cursor-pointer bg-[#efece6]/82 hover:text-[#ff5a5f] ${
                row.dim ? 'text-[rgba(20,20,20,0.45)]' : 'text-[#141414]'
              }`}
            >
              <span
                aria-hidden="true"
                className="absolute left-[10%] w-[3px] h-[3px] rounded-full bg-[#141414]/60"
              />
              <span>{row.label}</span>
            </button>
          ))}
        </div>

        {/* Large Venue Exterior Photograph Card */}
        {!heroImgFailed && (
          <button
            type="button"
            onClick={onExploreArrive}
            className="corner-brackets min-[901px]:mt-4 group block w-full text-left border border-[rgba(20,20,20,0.24)] bg-[#efece6]/96 p-2 min-[901px]:p-2.5 hover:border-[#141414] transition-colors cursor-pointer"
          >
            <div className="relative aspect-[16/11] w-full overflow-hidden bg-[#2a2928]">
              <img
                src={VENUE_CONFIG.heroVisualFallback}
                alt="Ameeri Taj Mahal exterior venue facade in Hazara Town, Quetta"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <div className="pt-2 px-0.5 flex flex-wrap items-center justify-between gap-1 font-mono text-[9.5px] min-[901px]:text-[11px] uppercase tracking-[0.05em] text-[#141414]">
              <span>Venue Exterior · Quetta</span>
              <span>Explore Hall &#8599;</span>
            </div>
          </button>
        )}
      </div>

      {/* Bottom Rule */}
      <div
        aria-hidden="true"
        className="hidden min-[901px]:block absolute left-[50%] right-0 bottom-[14%] h-px bg-[rgba(20,20,20,0.09)] pointer-events-none"
      />

      {/* Display Headline: Unfilled 2px Gradient Border Boxes */}
      <div className="relative min-[901px]:absolute min-[901px]:left-[4%] min-[1280px]:left-[6%] mt-5 min-[901px]:mt-0 min-[901px]:bottom-[5%] z-20 pl-[32%] pr-3 min-[901px]:px-0 min-[901px]:max-w-[34%]">
        <p className="inline-block font-mono text-[9.5px] min-[901px]:text-[12px] uppercase tracking-[0.06em] text-[#141414] bg-[#efece6]/92 px-1.5 py-0.5 mb-2">
          AMEERI TAJ MAHAL · EVENTS
        </p>

        <h1
          className="font-display font-normal leading-[0.98] tracking-[-0.03em] text-[#141414] flex flex-col items-start gap-1.5 min-[901px]:gap-2"
          style={{ fontSize: 'clamp(28px, 4.4vw, 82px)' }}
        >
          <span className="grad-outline-cut px-3 py-1 bg-[#efece6]/95">Ameeri</span>
          <span className="grad-outline-box px-3 py-1 bg-[#efece6]/95">Taj Mahal</span>
        </h1>
      </div>

      {/* Sub-Line */}
      <div className="relative min-[901px]:absolute min-[901px]:right-[4%] min-[1280px]:right-[5%] mt-4 min-[901px]:mt-0 min-[901px]:bottom-[10%] z-20 pl-[32%] pr-3 min-[901px]:px-0 min-[901px]:w-[25%] min-[901px]:text-right">
        <p className="inline-block text-[12.5px] min-[901px]:text-[14px] leading-[1.45] text-[#141414] bg-[#efece6]/92 px-2 py-1 border border-[rgba(20,20,20,0.08)] min-[901px]:border-0">
          {VENUE_CONFIG.business.heroQuote} Ameeri Road, Block 1, Hazara Town, Quetta.
        </p>
      </div>

      {/* Scroll Link with Corner Brackets & Bobbing Arrow */}
      <div className="relative min-[901px]:absolute min-[901px]:right-[4%] min-[1280px]:right-[5%] min-[901px]:bottom-[3.6%] mt-4 min-[901px]:my-0 flex justify-end pl-[32%] pr-3 min-[901px]:px-0 z-20">
        <button
          type="button"
          onClick={onExploreArrive}
          className="corner-brackets inline-flex items-center gap-2 px-3 py-2 border border-[rgba(20,20,20,0.22)] bg-[#efece6]/95 font-mono text-[10px] uppercase tracking-[0.06em] text-[#141414] hover:border-[#141414] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>SCROLL</span>
          <ArrowDown className="w-3.5 h-3.5 animate-scroll-bob" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
