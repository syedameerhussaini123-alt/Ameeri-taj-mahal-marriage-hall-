export type EventCategory =
  | 'marriage'
  | 'khinah'
  | 'birthday'
  | 'engagement'
  | 'other';

export type PackageId = 'marriage' | 'khinah' | 'other';

export type GalleryCategory =
  | 'ALL'
  | 'MARRIAGE'
  | 'KHINAH'
  | 'BIRTHDAY'
  | 'OTHER EVENTS';

export interface PackageConfig {
  id: PackageId;
  code: string;
  name: string;
  pricePkr: number;
  description: string;
  ctaLabel: string;
  iconKey: 'crown' | 'sparkles' | 'gift';
}

export interface EventServiceConfig {
  id: EventCategory;
  index: string;
  title: string;
  description: string;
  packageId: PackageId;
  imageUrl: string;
  imageAlt: string;
  ctaLabel: string;
}

export interface GalleryItemConfig {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<GalleryCategory, 'ALL'>;
  imageUrl: string;
  imageAlt: string;
  isPlaceholderNotice: string;
}

export interface TestimonialItemConfig {
  id: string;
  customerName: string;
  eventType: string;
  rating: number;
  reviewText: string;
  isDemoContent: boolean;
}

export interface VenueHotspotConfig {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  position: [number, number, number];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
}

export const VENUE_CONFIG = {
  business: {
    name: 'AMEERI TAJ MAHAL',
    subtitle: 'Marriage Hall & Events',
    heroQuote: 'Where Every Celebration Becomes a Beautiful Memory.',
    footerQuote: 'Making Your Special Moments Extraordinary.',
    aboutHeading: 'Creating Memories That Last Forever.',
    aboutDescription:
      "Ameeri Taj Mahal is a place designed to bring people together and make life's most special celebrations memorable. From beautiful marriage celebrations to traditional Khinah events and joyful birthday parties, we aim to provide an elegant setting for every occasion.",
    pricingDisclaimer:
      'All package prices are negotiable. Final booking price and arrangements are subject to confirmation.',
    currency: 'PKR',
    googleRating: {
      score: '4.2',
      totalReviews: 90,
      plusCode: '5XM4+PXV, Ameeri Rd, Hazara Town, Quetta, Pakistan',
    },
  },

  /**
   * Venue Contact & Location Configuration
   */
  contact: {
    phoneDisplay: '0311-0000284',
    phoneHref: '+923110000284',
    whatsappNumber: '923110000284',
    whatsappDisplay: '0311-0000284',
    address: 'Ameeri Road, Block 1, Hazara Town, Quetta, Pakistan',
    email: 'ameer.hossainn@gmail.com',
    websiteUrl: 'https://ameertajmahal.netlify.app',
    googleMapsUrl: 'https://maps.app.goo.gl/AwcRb7ZaFAskGgSN6',
    googleSheetsWebhookUrl: '',
    oneDriveExcel: {
      workbookUrl:
        'https://excel.cloud.microsoft/open/onedrive/?docId=45409BCCF79656CD%21s9c6f474296ac43f1a2095a550886027a&driveId=45409BCCF79656CD',
      driveId: '45409BCCF79656CD',
      itemId: '45409BCCF79656CD!s9c6f474296ac43f1a2095a550886027a',
    },
    isPlaceholderContact: false,
    socials: [
      {
        label: 'Instagram',
        href: 'https://www.instagram.com/ameeri_taj11/',
        isPlaceholder: false,
      },
      {
        label: 'Facebook',
        href: 'https://www.facebook.com/p/Ameeri-Taj-Mahal-Marriage-hall-61579692933884/',
        isPlaceholder: false,
      },
    ],
  },

  packages: [
    {
      id: 'marriage',
      code: 'PACKAGE 01',
      name: 'MARRIAGE CELEBRATION',
      pricePkr: 79999,
      description: 'Celebrate your special day in an elegant and memorable environment.',
      ctaLabel: 'BOOK MARRIAGE EVENT',
      iconKey: 'crown',
    },
    {
      id: 'khinah',
      code: 'PACKAGE 02',
      name: 'KHINAH / MEHNDI',
      pricePkr: 49999,
      description:
        'Celebrate traditional occasions with beautiful arrangements and an elegant atmosphere.',
      ctaLabel: 'BOOK KHINAH EVENT',
      iconKey: 'sparkles',
    },
    {
      id: 'other',
      code: 'PACKAGE 03',
      name: 'OTHER EVENTS',
      pricePkr: 29999,
      description:
        'Perfect for birthdays, engagement ceremonies, private parties, and other celebrations.',
      ctaLabel: 'BOOK YOUR EVENT',
      iconKey: 'gift',
    },
  ] as PackageConfig[],

  eventTypeOptions: [
    { id: 'marriage', label: 'Marriage', packageId: 'marriage' },
    { id: 'khinah', label: 'Khinah / Mehndi', packageId: 'khinah' },
    { id: 'birthday', label: 'Birthday', packageId: 'other' },
    { id: 'engagement', label: 'Engagement', packageId: 'other' },
    { id: 'other', label: 'Other Party', packageId: 'other' },
  ] as Array<{ id: EventCategory; label: string; packageId: PackageId }>,

  services: [
    {
      id: 'marriage',
      index: '01',
      title: 'Marriage Celebrations',
      description: 'For beautiful and memorable wedding celebrations.',
      packageId: 'marriage',
      imageUrl: 'assets/aistudio/485112630_1046575730823891_5916890113094128626_n_7c2a4698.jpg',
      imageAlt: 'Ameeri Taj Mahal peach and ivory floral triple-arch marriage stage with crystal chandelier and tufted chaise sofa',
      ctaLabel: 'Book This Event',
    },
    {
      id: 'khinah',
      index: '02',
      title: 'Khinah / Mehndi Events',
      description: 'Beautifully arranged traditional celebrations with elegant decorations.',
      packageId: 'khinah',
      imageUrl: 'assets/aistudio/ameeri_7_2042a0b5.jpg',
      imageAlt: 'Ameeri Taj Mahal traditional Khinah and Mehndi stage with colorful umbrellas, fairy lights, and floral pillars',
      ctaLabel: 'Book This Event',
    },
    {
      id: 'birthday',
      index: '03',
      title: 'Birthday Parties',
      description: 'Celebrate birthdays with family and friends in a beautiful environment.',
      packageId: 'other',
      imageUrl: 'assets/aistudio/ameeri_5_0fb040d4.jpg',
      imageAlt: 'Ameeri Taj Mahal floral archway stage with illuminated lattice pillars and chandelier',
      ctaLabel: 'Book This Event',
    },
    {
      id: 'engagement',
      index: '04',
      title: 'Engagement Ceremonies',
      description: 'A special place for the beginning of a new journey.',
      packageId: 'other',
      imageUrl: 'assets/aistudio/ameeri_5_0fb040d4.jpg',
      imageAlt: 'Ameeri Taj Mahal double-arch floral stage with tufted sofa and warm ambient lighting',
      ctaLabel: 'Book This Event',
    },
    {
      id: 'other',
      index: '05',
      title: 'Private Parties & Other Events',
      description: 'Suitable for family gatherings, celebrations, and private events.',
      packageId: 'other',
      imageUrl: 'assets/aistudio/484017598_1042342147913916_1925252329471619842_n_3ee3c09a.jpg',
      imageAlt: 'Ameeri Taj Mahal magenta and marigold draped private party stage with standing lanterns and chaise seating',
      ctaLabel: 'Book This Event',
    },
  ] as EventServiceConfig[],

  gallery: [
    {
      id: 'gal-1',
      title: 'Peach Floral Triple-Arch Marriage Stage',
      subtitle: 'Main Marriage Hall · Chandelier & Chaise Sofa',
      category: 'MARRIAGE',
      imageUrl: 'assets/aistudio/485112630_1046575730823891_5916890113094128626_n_7c2a4698.jpg',
      imageAlt: 'Ameeri Taj Mahal peach and ivory floral wedding stage with crystal chandelier and standing lanterns',
      isPlaceholderNotice: 'Ameeri Taj Mahal — Marriage Hall & Events',
    },
    {
      id: 'gal-2',
      title: 'Floral Twin-Arch Stage & Lattice Pillars',
      subtitle: 'Main Hall · Illuminated Golden Columns & Canopy',
      category: 'MARRIAGE',
      imageUrl: 'assets/aistudio/ameeri_5_0fb040d4.jpg',
      imageAlt: 'Ameeri Taj Mahal twin-arch white floral stage with backlit golden jaali pillars',
      isPlaceholderNotice: 'Ameeri Taj Mahal — Marriage Hall & Events',
    },
    {
      id: 'gal-3',
      title: 'Traditional Khinah & Mehndi Stage',
      subtitle: 'Festive Decor · Umbrella Canopy & Mandala Floor',
      category: 'KHINAH',
      imageUrl: 'assets/aistudio/ameeri_7_2042a0b5.jpg',
      imageAlt: 'Traditional Khinah and Mehndi stage with colorful umbrellas, fairy lights, floral pillars, and mandala floor',
      isPlaceholderNotice: 'Ameeri Taj Mahal — Khinah & Mehndi Hall',
    },
    {
      id: 'gal-4',
      title: 'Private Party & Event Stage',
      subtitle: 'Magenta Drapery · Marigold Canopy & Lanterns',
      category: 'OTHER EVENTS',
      imageUrl: 'assets/aistudio/484017598_1042342147913916_1925252329471619842_n_3ee3c09a.jpg',
      imageAlt: 'Private party celebration stage with magenta drapery, marigold floral canopy, and illuminated lanterns',
      isPlaceholderNotice: 'Ameeri Taj Mahal — Private Parties & Events',
    },
    {
      id: 'gal-5',
      title: 'Venue Exterior & Glass Facade',
      subtitle: 'Building Frontage · Multi-Level Hall',
      category: 'OTHER EVENTS',
      imageUrl: 'assets/aistudio/ameeri_3_14b66575.webp',
      imageAlt: 'Exterior photograph of the Ameeri Taj Mahal building with reflective glass bays and mountains behind',
      isPlaceholderNotice: 'Ameeri Taj Mahal — Exterior View',
    },
    {
      id: 'gal-6',
      title: 'Evening Facade Illumination',
      subtitle: 'Building Exterior · Decorative Warm Lights',
      category: 'BIRTHDAY',
      imageUrl: 'assets/aistudio/ameeri_4_36fa545b.webp',
      imageAlt: 'Wide exterior view of the Ameeri Taj Mahal venue illuminated with festive exterior lights',
      isPlaceholderNotice: 'Ameeri Taj Mahal — Evening Exterior',
    },
    {
      id: 'gal-7',
      title: 'Main Office & Signboard',
      subtitle: 'Ameeri Road, Block 1, Hazara Town · Entrance',
      category: 'OTHER EVENTS',
      imageUrl: 'assets/aistudio/ameer_2_8a6154b7.webp',
      imageAlt: 'Front office and signboard of Ameeri Taj Mahal Marriage Hall',
      isPlaceholderNotice: 'Ameeri Taj Mahal — Main Office & Entrance',
    },
    {
      id: 'gal-8',
      title: 'Street-Level Venue Frontage',
      subtitle: 'Main Entrance & Hall Access',
      category: 'OTHER EVENTS',
      imageUrl: 'assets/aistudio/ameer_1_44bf4eeb.webp',
      imageAlt: 'Street-level photograph of Ameeri Taj Mahal building facade and main hall entrance',
      isPlaceholderNotice: 'Ameeri Taj Mahal — Street Frontage',
    },
  ] as GalleryItemConfig[],

  heroVisualFallback: 'assets/aistudio/ameeri_3_14b66575.webp',
  venueVisualFallback: 'assets/aistudio/485112630_1046575730823891_5916890113094128626_n_7c2a4698.jpg',
  aboutVisual: 'assets/aistudio/ameeri_3_14b66575.webp',

  venueHotspots: [
    {
      id: 'interior',
      title: 'Elegant Interior',
      subtitle: 'Sculpted Marble & Mughal Arches',
      description:
        'Symmetrical scalloped arches, carved columns, and polished cream marble floors establish a calm architectural rhythm throughout the hall.',
      position: [-6.5, 4.2, -3.5],
      cameraPosition: [-3.2, 4.4, 8.5],
      cameraTarget: [-4.5, 3.6, -3.5],
    },
    {
      id: 'space',
      title: 'Spacious Event Area',
      subtitle: 'Grand Central Nave',
      description:
        'An open, pillar-framed central hall designed for unobstructed sightlines from guest seating to the ceremonial stage.',
      position: [0, 2.2, 2.5],
      cameraPosition: [0, 7.2, 16.5],
      cameraTarget: [0, 2.2, -4],
    },
    {
      id: 'lighting',
      title: 'Premium Lighting',
      subtitle: 'Tiered Crystal Chandeliers',
      description:
        'Warm champagne chandelier illumination paired with concealed golden architectural uplighting creates depth without harsh glare.',
      position: [0, 8.6, -1.5],
      cameraPosition: [4.8, 5.8, 7.5],
      cameraTarget: [0, 7.8, -1.5],
    },
    {
      id: 'stage',
      title: 'Beautiful Stage Decoration',
      subtitle: 'Elevated Floral & Arch Dais',
      description:
        'An elevated marble ceremonial dais framed by a central cusped arch, white floral pillars, and warm golden accents.',
      position: [0, 3.2, -11.2],
      cameraPosition: [0, 3.4, -3.2],
      cameraTarget: [0, 2.6, -11.5],
    },
    {
      id: 'seating',
      title: 'Comfortable Guest Seating',
      subtitle: 'Balanced Banquet Arrangement',
      description:
        'Thoughtfully spaced banquet tables and cushioned seating oriented cleanly toward the central promenade and ceremonial stage.',
      position: [5.5, 1.5, 1.2],
      cameraPosition: [8.8, 3.6, 8.8],
      cameraTarget: [3.2, 1.4, -1.0],
    },
    {
      id: 'celebrations',
      title: 'Memorable Celebrations',
      subtitle: 'Tailored For Every Occasion',
      description:
        'Adaptable spatial layout suited for marriage receptions, traditional Khinah evenings, milestone birthdays, and engagement ceremonies.',
      position: [6.5, 4.0, -5.8],
      cameraPosition: [4.2, 4.5, 3.5],
      cameraTarget: [0, 3.0, -8.5],
    },
  ] as VenueHotspotConfig[],

  /**
   * Verified Google Maps Guest Reviews & Rating Summary (Ameeri Taj Mahel — 5XM4+PXV, Ameeri Rd, Hazara Town, Quetta)
   */
  testimonials: [
    {
      id: 'google-1',
      customerName: 'Jahani Digital Studio',
      eventType: 'Google Review · Local Guide (6 reviews) · Wedding, Engagement & Nikah',
      rating: 5,
      reviewText: 'Recommend Hall for booking wedding, Engagement, Nikah',
      isDemoContent: false,
    },
    {
      id: 'google-2',
      customerName: 'Musa Agha',
      eventType: 'Google Review · 2 reviews · 2 photos',
      rating: 5,
      reviewText: 'Nice and cool hall',
      isDemoContent: false,
    },
    {
      id: 'google-summary',
      customerName: '4.2 ★ Google Rating (90 Reviews)',
      eventType: 'Google Maps · Wedding Hall · Marriage Events · Engagement',
      rating: 4.2,
      reviewText:
        'Rated 4.2 out of 5 across 90 Google reviews at Ameeri Rd, Hazara Town, Quetta for wedding receptions, marriage events, and engagements.',
      isDemoContent: false,
    },
  ] as TestimonialItemConfig[],
};

export function getPackageForEventType(eventType: EventCategory): PackageConfig {
  const mapping = VENUE_CONFIG.eventTypeOptions.find((opt) => opt.id === eventType);
  const pkgId = mapping?.packageId ?? 'other';
  return (
    VENUE_CONFIG.packages.find((pkg) => pkg.id === pkgId) ??
    VENUE_CONFIG.packages[2]
  );
}

export function formatPkr(amount: number): string {
  return `PKR ${amount.toLocaleString('en-PK')}`;
}
