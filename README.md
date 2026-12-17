# cinema-3d-booking

A single-page dark-mode cinema seat booking experience where an interactive 2D draggable seat selector morphs seamlessly into a first-person 3D WebGL view from the exact seats selected.

## Tech Stack

- **Framework:** Vite + React + TypeScript
- **Styling:** Tailwind CSS (dark glassmorphic HUD)
- **State:** Zustand (synchronizes 2D DOM and 3D WebGL without re-render lag)
- **3D Engine:** Three.js, React Three Fiber, Drei
- **Animation:** GSAP (camera flights) + Motion (HUD transitions)
- **Icons:** Lucide React

## Features

- **Single-Source Layout (`src/data/theaterLayout.ts`):** 8 rows (`A`–`H`) × 12 seats (`1–6` | center aisle | `7–12`) with stepped 3D tier elevation and aligned 2D grid coordinates.
- **2D Seat Selector (`src/components/ui/SeatMap2D.tsx`):** Click any available seat or drag your selected contiguous seat block across rows with live floating pill preview (`Row F · 5–6`).
- **Procedural 3D Cinema Hall (`src/components/scene/`):** Stepped dark carpeted risers, slatted acoustic side walls with vertical warm-white LED strips, matte-black surround speakers, recessed ceiling spotlights, a `2.39:1` curved screen, and 96 sculpted instanced velvet chairs.
- **Seamless 2D ↔ 3D Morph (`src/components/scene/CameraRig.tsx`):** GSAP camera flight (`duration: 1.3`, `power3.inOut`) from top-down overhead alignment into seated eye-level POV (`y + 1.15`) with clamped look-around (`±60°` yaw, `±15°` pitch) and a dynamic gradient-masked `MiniMapHUD`.
- **Digital Ticket Pass (`src/components/ui/BookingModal.tsx`):** Glassmorphic confirmation modal with simulated QR ticket pass that marks booked seats as taken in Zustand.

## Getting Started

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Run TypeScript typecheck (`tsc -b`) and production build
- `npm run lint` — Run Oxlint
