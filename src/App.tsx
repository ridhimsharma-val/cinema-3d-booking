import { AnimatePresence, motion } from 'motion/react';
import { CinemaCanvas } from './components/scene/CinemaCanvas';
import { BookingModal } from './components/ui/BookingModal';
import { BottomBar } from './components/ui/BottomBar';
import { MiniMapHUD } from './components/ui/MiniMapHUD';
import { SeatMap2D } from './components/ui/SeatMap2D';
import { TopBar } from './components/ui/TopBar';
import { useBookingStore } from './store/useBookingStore';

export function App() {
  const viewPhase = useBookingStore((s) => s.viewPhase);
  const show2dContent = viewPhase === '2d' || viewPhase === 'fading-to-2d';
  const showMiniMap = viewPhase === '3d';

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0a0a0c] text-zinc-100 select-none">
      {/* Persistent WebGL 3D Cinema Canvas (always mounted behind 2D UI) */}
      <CinemaCanvas />

      {/* Solid #0a0a0c Backdrop: Fades out over 400ms on Preview, back in over 400ms on return */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{ opacity: show2dContent ? 1 : 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed inset-0 z-10 bg-[#0a0a0c]"
      />

      {/* Centered SeatMap2D Layer (400ms fade out/in, pointer-events-none as soon as transition starts) */}
      <AnimatePresence>
        {show2dContent && (
          <motion.div
            key="seat-map-layer"
            initial={viewPhase === 'fading-to-2d' ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed inset-0 z-20 flex items-center justify-center px-4 pb-8 ${
              viewPhase === '2d' ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <div className="w-full max-w-[488px]">
              <SeatMap2D />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Persistent Smoothly Morphing TopBar & BottomBar */}
      <TopBar />

      {/* MiniMapHUD: Appears only after camera dive completes (viewPhase === '3d') */}
      <AnimatePresence>
        {showMiniMap && <MiniMapHUD key="minimap-3d" />}
      </AnimatePresence>

      <BottomBar />
      <BookingModal />
    </main>
  );
}

export default App;
