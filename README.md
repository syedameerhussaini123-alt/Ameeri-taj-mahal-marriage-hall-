# AMEER TAJ MAHAL — Marriage Hall & Events

> *Where Every Celebration Becomes a Beautiful Memory.*

An interactive 3D and editorial event-booking website for **Ameer Taj Mahal — Marriage Hall & Events** in Quetta, Pakistan. Built with React, TypeScript, Tailwind CSS, Three.js, GSAP, Lenis, and Express, the site lets guests explore real venue halls and a 3D Mughal-inspired architectural experience, compare event packages, browse the gallery, and submit booking requests online or via WhatsApp.

![Ameer Taj Mahal — Venue Exterior](public/assets/aistudio/ameeri_3_14b66575.webp)

---

## Venue Showcase

| Marriage Hall Stage | Khinah / Mehndi Stage | Private Parties & Events |
| :---: | :---: | :---: |
| ![Marriage Hall Stage](public/assets/aistudio/485112630_1046575730823891_5916890113094128626_n_7c2a4698.jpg) | ![Khinah / Mehndi Stage](public/assets/aistudio/ameeri_7_2042a0b5.jpg) | ![Private Parties Stage](public/assets/aistudio/484017598_1042342147913916_1925252329471619842_n_3ee3c09a.jpg) |

---

## Key Features

- **Hero Experience (`Venue Photo` & `3D Palace`)**: Features the venue exterior with smooth mouse parallax and scroll depth, plus a one-click switch to an interactive Three.js Mughal palace entrance.
- **Explore Our Grand Hall**: Interactive stage viewer across **Marriage Hall**, **Khinah / Mehndi**, **Private Parties**, and **Twin-Arch Hall** setups with clickable detail hotspots, pan/zoom controls, and an interactive **3D Model** interior tour using `OrbitControls`.
- **Events & Negotiable Packages (PKR)**:
  - **Marriage Celebration** — `PKR 79,999` *(Negotiable)*
  - **Khinah / Mehndi** — `PKR 49,999` *(Negotiable)*
  - **Other Events** (Birthdays, Engagements, Private Parties) — `PKR 29,999` *(Negotiable)*
- **Filterable Gallery & Lightbox**: Filter venue photography by `ALL`, `MARRIAGE`, `KHINAH`, `BIRTHDAY`, and `OTHER EVENTS` with keyboard navigation (`Esc`, `←`, `→`).
- **Event Booking Request & Status Lookup**: Guests can submit event requests, review a summary, send details directly to WhatsApp, and track request status (`Pending`, `Confirmed`, `Rejected`) using their reference code and phone number.
- **Venue Booking Desk**: Passcode-protected management drawer to review incoming requests and update booking statuses. Works with the Express backend (`server.ts`) and automatically falls back to browser storage on static hosts like Netlify.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **3D & Motion**: Three.js (`OrbitControls`, `RoomEnvironment`), GSAP (`ScrollTrigger`), Lenis smooth scroll
- **Backend / Persistence**: Express (`server.ts`) with JSON file persistence (`data/bookings.json`) and static-host fallback (`src/utils/bookingApi.ts`)

---

## Running Locally

**Prerequisites:** Node.js `v20+` (or `v22`)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start the development server (port 3000):**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
3. **Build for production:**
   ```bash
   npm run build
   ```
   Outputs a self-contained static bundle inside `dist/`.
4. **Run the full-stack production server (optional):**
   ```bash
   NODE_ENV=production npm start
   ```

---

## Deploying to Netlify

### Option A: GitHub + Netlify (Recommended)
1. Push this repository to GitHub.
2. In **Netlify**, choose **Add new site → Import an existing project** and select the repo.
3. Netlify reads `netlify.toml` automatically (`npm run build` → `dist`) and deploys the site.

### Option B: Netlify Drop
1. Run `npm install && npm run build` locally.
2. Open [app.netlify.com/drop](https://app.netlify.com/drop) and drag **only the `dist` folder** into the browser.

---

## Contact & Location

- **Address:** Ameeri Road, Block 1, Hazara Town, Quetta, Pakistan
- **Phone / WhatsApp:** `0311-0000284`
- **Email:** [ameer.hossainn@gmail.com](mailto:ameer.hossainn@gmail.com)
- **Google Maps:** [View Venue Location](https://maps.app.goo.gl/AwcRb7ZaFAskGgSN6)
- **Instagram:** [@ameeri_taj11](https://www.instagram.com/ameeri_taj11/)
- **Facebook:** [Ameeri Taj Mahal Marriage Hall](https://www.facebook.com/p/Ameeri-Taj-Mahal-Marriage-hall-61579692933884/)
