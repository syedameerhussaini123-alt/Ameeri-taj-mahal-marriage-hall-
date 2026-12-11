<div align="center">

# AMEERI TAJ MAHAL
### Marriage Hall & Events — Quetta, Pakistan

*Where Every Celebration Becomes a Beautiful Memory.*

[![Live Website](https://img.shields.io/badge/Live_Website-ameertajmahal.netlify.app-173C32?style=for-the-badge)](https://ameertajmahal.netlify.app)
[![Built With React](https://img.shields.io/badge/React_19-TypeScript-C5A15A?style=for-the-badge&logo=react&logoColor=1B1613)](https://ameertajmahal.netlify.app)
[![3D Engine](https://img.shields.io/badge/Three.js-Interactive_3D-30251F?style=for-the-badge&logo=threedotjs&logoColor=F8F5EF)](https://ameertajmahal.netlify.app)
[![Deployed on Netlify](https://img.shields.io/badge/Hosted_on-Netlify-173C32?style=for-the-badge&logo=netlify&logoColor=F8F5EF)](https://ameertajmahal.netlify.app)

[**Visit Live Website → https://ameertajmahal.netlify.app**](https://ameertajmahal.netlify.app)

![Ameeri Taj Mahal — Marriage Hall & Events Exterior](public/assets/aistudio/ameeri_3_14b66575.webp)

</div>

---

## Overview

**Ameeri Taj Mahal — Marriage Hall & Events** is a luxury, interactive 3D web platform built for a real-world wedding and celebration venue located on **Ameeri Road, Block 1, Hazara Town, Quetta, Pakistan**.

Inspired by the symmetry of Mughal architecture and modern editorial hospitality design, the website lets families, wedding planners, and event hosts explore real stage setups, inspect the hall in interactive 3D, compare transparent negotiable packages in **PKR**, browse curated event photography, and submit booking inquiries online or directly via **WhatsApp**.

---

## Venue Stage Showcase

| Marriage Celebration Stage | Khinah / Mehndi Stage | Private Parties & Events Stage |
| :---: | :---: | :---: |
| ![Marriage Celebration Stage](public/assets/aistudio/485112630_1046575730823891_5916890113094128626_n_7c2a4698.jpg) | ![Khinah and Mehndi Stage](public/assets/aistudio/ameeri_7_2042a0b5.jpg) | ![Private Parties Stage](public/assets/aistudio/484017598_1042342147913916_1925252329471619842_n_3ee3c09a.jpg) |
| *Peach & ivory triple-arch floral stage with crystal chandelier* | *Traditional umbrella canopy, fairy lights & mandala floor* | *Magenta drapery, marigold canopy & standing lanterns* |

---

## What Was Designed & Built

### 1. Editorial Luxury Visual System
- **Color Palette**: Ivory White (`#F8F5EF`), Royal Gold (`#C5A15A`), Champagne (`#E8D7B5`), Warm Cream (`#EDE4D5`), Deep Emerald (`#173C32`), and Midnight Brown (`#30251F`).
- **Typography**: `Cormorant Garamond` display headings paired with `Manrope` body copy and crisp tabular numerals for PKR pricing and reference IDs.

### 2. Dual-Mode Hero & Interactive Grand Hall Explorer
- **Front Hero Experience**: Displays the venue exterior photograph with smooth mouse parallax and scroll depth, plus a live toggle to switch into an interactive **3D Palace Entrance** built with Three.js (Mughal arches, minarets, reflective courtyard water pool, tiered crystal chandelier, and floating golden particles).
- **Grand Hall Explorer**: Lets visitors switch between real venue setups (**Marriage Hall**, **Khinah / Mehndi**, **Private Parties**, **Twin-Arch Hall**) with interactive zoom/pan hotspot inspection, or launch the **3D Model** interior tour powered by `OrbitControls`.

### 3. Event Services & Negotiable Packages (PKR)
| Package | Ideal Occasions | Starting Price | Availability |
| :--- | :--- | :---: | :---: |
| **Package 01 — Marriage Celebration** | Weddings, Walima & Grand Receptions | **PKR 79,999** | Negotiable |
| **Package 02 — Khinah / Mehndi** | Traditional Khinah & Mehndi Evenings | **PKR 49,999** | Negotiable |
| **Package 03 — Other Events** | Birthdays, Engagements & Private Parties | **PKR 29,999** | Negotiable |

### 4. Filterable Venue Gallery & Lightbox
- Category filtering across `ALL`, `MARRIAGE`, `KHINAH`, `BIRTHDAY`, and `OTHER EVENTS`.
- Fullscreen lightbox viewer supporting keyboard navigation (`Esc`, `←`, `→`).

### 5. Online Booking System, WhatsApp Flow & Management Desk
- **Event Booking Request Modal**: Collects guest details, prevents past-date selections, auto-links the matching PKR package, displays a review summary, and creates a tracked booking reference (`Pending Confirmation`).
- **One-Click WhatsApp Integration**: Pre-fills complete booking inquiry details directly to WhatsApp (`0311-0000284`).
- **Booking Status Lookup**: Guests can check whether their booking reference is `Pending`, `Confirmed`, or `Rejected`.
- **Venue Booking Desk**: Passcode-protected management drawer allowing staff to review incoming inquiries and update booking statuses, engineered with dual support for full-stack Node/Express and static Netlify hosting.

---

## Technology Stack

- **Frontend Framework**: React 19, TypeScript, Vite 8
- **Styling & Icons**: Tailwind CSS v4, Lucide React
- **3D Graphics & Motion**: Three.js (`OrbitControls`, procedural textures, `RoomEnvironment`), GSAP (`ScrollTrigger`), Lenis smooth scrolling
- **Hosting & Routing**: Deployed on **Netlify** (`netlify.toml`, `_redirects`, relative asset bundling, OpenGraph & canonical SEO metadata)

---

## Repository Structure

```text
├── public/
│   ├── _redirects                 # SPA routing fallback for static deployment
│   └── assets/aistudio/           # Authentic venue exterior and stage photography
├── src/
│   ├── components/                # Modular UI, 3D hero/hall, gallery, pricing & booking flows
│   ├── config/venueConfig.ts      # Central venue details, packages, services & gallery catalog
│   ├── three/                     # Three.js Mughal geometry builders & WebGL utilities
│   └── utils/bookingApi.ts        # Unified API + static-host persistence layer
├── index.html                     # SEO, OpenGraph & canonical entry point
├── netlify.toml                   # Netlify automated build & publish configuration
├── server.ts                      # Express server & booking API endpoints
└── vite.config.ts                 # Relative static bundle build configuration
```

---

## Official Venue Contact & Links

| Channel | Details |
| :--- | :--- |
| **Live Website** | [https://ameertajmahal.netlify.app](https://ameertajmahal.netlify.app) |
| **Address** | Ameeri Road, Block 1, Hazara Town, Quetta, Pakistan |
| **Phone & WhatsApp** | `0311-0000284` |
| **Email** | [ameer.hossainn@gmail.com](mailto:ameer.hossainn@gmail.com) |
| **Google Maps** | [Open Venue Directions](https://maps.app.goo.gl/AwcRb7ZaFAskGgSN6) |
| **Instagram** | [@ameeri_taj11](https://www.instagram.com/ameeri_taj11/) |
| **Facebook** | [Ameeri Taj Mahal Marriage Hall](https://www.facebook.com/p/Ameeri-Taj-Mahal-Marriage-hall-61579692933884/) |
