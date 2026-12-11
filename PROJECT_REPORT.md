# Project Report: Ameeri Taj Mahal — Marriage Hall & Events

**Live Website:** [https://ameertajmahal.netlify.app](https://ameertajmahal.netlify.app)  
**Venue Location:** Ameeri Road, Block 1, Hazara Town, Quetta, Pakistan  
**Contact Channels:** Phone / WhatsApp `0311-0000284` · Email `ameer.hossainn@gmail.com`  
**Report Date:** December 10, 2026  

---

## 1. Executive Summary

**Ameeri Taj Mahal — Marriage Hall & Events** is an interactive 3D web platform and digital booking system engineered for a real-world wedding and celebration venue in Quetta, Pakistan. Built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Three.js**, **GSAP**, and **Lenis**, the application combines an interactive 3D ceramic robot host with authentic venue photography, negotiable **PKR** event packages, a dual-mode Hall & 3D Architectural Explorer, and an end-to-end online booking and management workflow.

The project evolved across five major development milestones—from core venue architecture and Netlify static-export engineering to a warm paper-white architectural redesign, foreground 3D cursor tracking, and full mobile-to-desktop spatial and touch parity.

---

## 2. Chronological Development Journey

### Phase 1: Core Venue Platform & Booking System
- **Centralized Venue Configuration (`src/config/venueConfig.ts`):** Structured all official venue details, negotiable PKR packages, five curated event service categories, gallery items, venue hotspots, and contact links (`0311-0000284`, Google Maps, Instagram, Facebook).
- **Negotiable Event Packages (PKR):**
  - **Package 01 — Marriage Celebration:** Starting from `PKR 79,999` (Negotiable)
  - **Package 02 — Khinah / Mehndi:** Starting from `PKR 49,999` (Negotiable)
  - **Package 03 — Other Events (Birthdays, Engagements, Private Parties):** Starting from `PKR 29,999` (Negotiable)
- **Filterable Venue Gallery & Lightbox (`GallerySection.tsx`):** Implemented category filters (`ALL`, `MARRIAGE`, `KHINAH`, `BIRTHDAY`, `OTHER EVENTS`) and a fullscreen lightbox supporting keyboard navigation (`Esc`, `←`, `→`).
- **Online Booking, Status Lookup & Management Desk (`BookingModal.tsx`, `BookingDeskDrawer.tsx`, `server.ts`):**
  - Built a multi-step booking request flow with past-date validation, automatic PKR package matching, booking reference generation (`ATM-YYYY-XXXX`), and one-click pre-filled WhatsApp inquiry support.
  - Added a guest **Booking Status Lookup** (`Pending`, `Confirmed`, `Rejected`) protected by reference code + phone digit verification.
  - Created a passcode-protected **Venue Booking Desk** drawer with `scrypt` / `SHA-256` authentication and Bearer session tokens so staff can manage incoming requests.

### Phase 2: Static Export Fix, Netlify Deployment & GitHub Documentation
- **Resolved Blank White-Screen Export Issue (`vite.config.ts`):**
  - Switched build base paths to relative (`base: './'`) and added custom Vite build plugins to copy `src/assets` and inline compiled JS/CSS bundles directly into `dist/index.html`—ensuring the built `dist` output loads reliably on Netlify, custom domains, subpaths, and local `file://` openings.
  - Added a helpful fallback message in `index.html` if someone accidentally opens the unbuilt source root instead of `dist/`.
- **Dual-Mode API + Static Hosting Layer (`src/utils/bookingApi.ts`):** Engineered seamless fallback to browser `localStorage` (with in-memory fallback) whenever `/api/*` backend routes are unavailable on static hosts like Netlify.
- **Netlify & SEO Setup (`netlify.toml`, `public/_redirects`, `index.html`):** Configured automated Vite builds (`npm run build` → `dist`, Node 22), SPA `200` rewrite rules, canonical URLs, and OpenGraph / Twitter social preview tags pointing to `https://ameertajmahal.netlify.app`.
- **Professional `README.md`:** Created GitHub-ready project documentation featuring deployment badges, live stage preview tables, repository layout, and venue links.

### Phase 3: Architectural Paper-White UI & Interactive 3D Ceramic Robot Redesign
- **Editorial Design System (`index.css`, `Header.tsx`, `InteractionChrome.tsx`):**
  - Styled around a warm paper-white canvas (`#efece6`), crisp charcoal ink (`#141414`), thin dark architectural grid guides (`17%`, `50%`, `83%`), `Schibsted Grotesk` display/body typography, and `IBM Plex Mono` uppercase labels accented by a warm amber-to-pink conic gradient (`#ffb347 → #ff8a3d → #ff5a5f → #ff3d8b`).
  - Added a scroll-hiding announcement bar, fixed navigation bar with clipped gradient CTA button, top scroll-progress bar, desktop custom cursor frame, architectural opening veil, and a floating right-side progress rail (`INTRO`, `HALL & 3D`, `PACKAGES`, `GALLERY`, `REVIEWS`).
- **3D Ceramic Robot Host (`Scene3DCanvas.tsx`):**
  - Constructed entirely in Three.js using `RoundedBoxGeometry`, physical clearcoat materials, a charcoal pedestal, 3-point warm studio lighting + PMREM environment (`RoomEnvironment`), articulated shoulders/forearms, 3 glowing chest LEDs, and 26 instanced rear circuit bars.
  - Added an extruded gradient face bezel and a dynamic 512×512 canvas screen showing glowing, blinking eyes that smoothly cross-fade into a bold `“` quote mark upon scrolling into the Reviews section.
- **Hero Prompt Typing & Dual-Mode Grand Hall Explorer (`Hero3D.tsx`, `VenueExperience3D.tsx`, `mughalGeometry.ts`):**
  - Implemented an automated typewriter prompt loop in the Hero section alongside feature navigation rows.
  - Built an auto-advancing 10-tab showcase strip and an interactive stage viewport allowing visitors to switch between real stage photos (**Marriage Hall**, **Khinah / Mehndi**, **Private Parties**, **Twin-Arch Hall**) with zoom/pan hotspot inspection, or toggle into an interactive **3D Architectural Hall** (`OrbitControls` with fluted columns, scalloped Mughal arches, floral urns, crystal chandelier, and banquet seating).

### Phase 4: Real-Time Cursor Tracking, Foreground Framing & Scroll Choreography
- **3D Cursor Tracking (`Scene3DCanvas.tsx`):** Implemented ray-unprojection onto a front virtual plane (`z = 3.4`) so the robot turns its torso, head, articulated arms, and glowing pupils directly toward the user's mouse cursor in real time.
- **Foreground Presence & Side-Stage Layout:** Moved the 3D robot canvas cleanly **in front** of page sections (`z-30`, `pointer-events-none`) on the left side while aligning venue photos and cards to the right lane—preventing visual overlap and letting the robot visibly look at hovered pictures.
- **Hero Image Sizing & Scroll Speed Tuning:** Enlarged the Hero exterior photo card (`16:11` aspect ratio, up to `540px` wide on desktop) and switched scroll transitions to section-aware triggers so the robot glides rapidly into the left showcase lane as soon as the user scrolls toward the Marriage Hall explorer.

### Phase 5: Mobile-to-Desktop Spatial Parity & Touch Tracking
- **Unified Left/Right Mobile Composition & Real Google Reviews:** Eliminated the earlier mobile background fade/shading bug by keeping the robot crisp and solid in the left foreground lane (`opacity: 1`, `targetLaneNdcX = -0.67`, aspect-compensated camera distance for portrait viewports `<= 900px`) while aligning all mobile sections cleanly along the right side (`32%–97%`), and replaced placeholder testimonials with real **Google Maps reviews (`4.2 ★` across 90 reviews)** from local guests (`Jahani Digital Studio` & `Musa Agha`).
- **Real-Time Finger Touch Tracking:** Added `touchstart`, `touchmove`, and `pointerdown` event handling so the robot tracks finger taps and drags on mobile screens just like desktop mouse movement, holding its gaze on the touched area for ~2.2 seconds before gently returning to rest.

---

## 3. Technical Architecture & File Structure

| Module / File | Responsibility |
| :--- | :--- |
| `index.html`, `src/index.css` | SEO/OpenGraph tags, Google Fonts (`Schibsted Grotesk`, `IBM Plex Mono`), Tailwind v4 tokens, gradient borders, corner brackets, reduced-motion support |
| `src/App.tsx` | Lenis smooth scroll + GSAP `ScrollTrigger` sync, active section tracking, modal & drawer orchestration |
| `src/config/venueConfig.ts` | Single source of truth for venue contact info, PKR packages, services, gallery items, hotspots, and verified Google reviews |
| `src/components/Scene3DCanvas.tsx` | Fixed foreground Three.js ceramic robot, dynamic face canvas, scroll choreography, mouse & touch 3D tracking |
| `src/components/Hero3D.tsx` | Animated typewriter prompt box, feature rows, large venue exterior photo card, gradient-outlined display headline |
| `src/components/VenueExperience3D.tsx` | 10-tab carousel, real stage photo hotspot zoom/pan viewer, toggleable Three.js `OrbitControls` Mughal hall tour |
| `src/components/ServicesSection.tsx` & `PricingSection.tsx` | Event service cards and negotiable PKR pricing cards wired directly to the booking flow |
| `src/components/GallerySection.tsx` & `AboutTestimonialsContactFooter.tsx` | Filterable gallery with keyboard lightbox, animated Reviews strip with SVG brick-wall avatar, venue story, contact grid, and footer |
| `src/components/BookingModal.tsx` & `BookingDeskDrawer.tsx` | Guest booking wizard, WhatsApp handoff, status lookup, and passcode-protected Booking Desk |
| `src/utils/bookingApi.ts` & `server.ts` | Express REST API (`/api/bookings`, `/api/admin/*`) paired with automatic static-host `localStorage` fallback |
| `vite.config.ts`, `netlify.toml`, `public/_redirects` | Relative asset bundling, inline single-file `dist/index.html` generation, and Netlify SPA routing |

---

## 4. Verification & Deployment Status

- **TypeScript Static Check (`npm run lint` / `tsc --noEmit`):** Passed with zero errors.
- **Production Bundle (`npm run build` / `vite build`):** Compiled cleanly into a self-contained static `dist/` output ready for Netlify and custom domains.
- **Production Deployment:** Live at **[https://ameertajmahal.netlify.app](https://ameertajmahal.netlify.app)** with responsive desktop and mobile 3D interactivity verified across all sections.
