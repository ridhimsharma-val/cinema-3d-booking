import { AnimatePresence } from 'motion/react';
import { CinemaCanvas } from './components/scene/CinemaCanvas';
import { BookingModal } from './components/ui/BookingModal';
import { BottomBar } from './components/ui/BottomBar';
import { MiniMapHUD } from './components/ui/MiniMapHUD';
import { SeatMap2D } from './components/ui/SeatMap2D';
import { TopBar } from './components/ui/TopBar';
import { useBookingStore } from './store/useBookingStore';

export function App() {
  const viewMode = useBookingStore((s) => s.viewMode);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#09090b] text-zinc-100 select-none">
      {/* Persistent WebGL 3D Cinema Layer */}
      <CinemaCanvas />

      {/* Subtle Edge Vignette for HUD Readability */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-10 transition-opacity duration-700 ${
          viewMode === '2d'
            ? 'bg-[radial-gradient(circle_at_center,rgba(9,9,11,0.22)_0%,rgba(9,9,11,0.78)_100%)] opacity-100'
            : 'bg-[radial-gradient(circle_at_center,transparent_58%,rgba(9,9,11,0.52)_100%)] opacity-80'
        }`}
      />

      {/* Persistent Top & Bottom Glassmorphic HUD */}
      <TopBar />

      {/* Seamless Morph: 2D Interactive Seat Selector ↔ 3D Mini-Map HUD */}
      <AnimatePresence>
        {viewMode === '2d' ? (
          <SeatMap2D key="view-2d" />
        ) : (
          <MiniMapHUD key="view-3d" />
        )}
      </AnimatePresence>

      <BottomBar />
      <BookingModal />
    </main>
  );
}

export default App;
