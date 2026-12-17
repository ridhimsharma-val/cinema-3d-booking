import { Box, LayoutGrid } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo } from 'react';
import { MOVIE_METADATA, SEAT_BY_ID, type SeatDefinition } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

function useSelectedSeatParts(seatIds: string[]) {
  return useMemo(() => {
    const seats = seatIds
      .map((id) => SEAT_BY_ID[id])
      .filter((s): s is SeatDefinition => Boolean(s));

    if (seats.length === 0) {
      return { rowText: 'No seats', rangeText: '' };
    }

    const row = seats[0].row;
    const range =
      seats.length === 1
        ? `Seat ${seats[0].col}`
        : `Seats ${seats[0].col}–${seats[seats.length - 1].col}`;

    return {
      rowText: `Row ${row}`,
      rangeText: range,
    };
  }, [seatIds]);
}

export function BottomBar() {
  const selectedSeats = useBookingStore((s) => s.selectedSeats);
  const viewMode = useBookingStore((s) => s.viewMode);
  const viewPhase = useBookingStore((s) => s.viewPhase);
  const toggleViewMode = useBookingStore((s) => s.toggleViewMode);
  const openBookingModal = useBookingStore((s) => s.openBookingModal);

  const { rowText, rangeText } = useSelectedSeatParts(selectedSeats);
  const count = selectedSeats.length;
  const total = count * MOVIE_METADATA.ticketPrice;
  const is2D = viewMode === '2d';
  const isTransitioning = viewPhase !== '2d' && viewPhase !== '3d';

  return (
    <motion.footer
      initial={false}
      animate={{
        paddingBottom: is2D ? 'max(16px, calc(50vh - 285px))' : '20px',
      }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className={`pointer-events-none fixed bottom-0 inset-x-0 z-30 px-4 pt-10 transition-colors duration-400 sm:px-8 ${
        is2D
          ? 'bg-transparent'
          : 'bg-gradient-to-t from-black/70 via-black/25 to-transparent'
      }`}
    >
      <motion.div
        initial={false}
        animate={{ maxWidth: is2D ? 488 : 896 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className={`mx-auto flex w-full flex-col gap-3.5 transition-all duration-400 ${
          isTransitioning ? 'pointer-events-none' : 'pointer-events-auto'
        } ${
          is2D ? 'border-t border-white/10 pt-5' : 'border-t border-transparent pt-0'
        }`}
      >
        {/* Top Row: Row/Seats on Left, Price Breakdown on Right */}
        <div className="flex items-baseline justify-between gap-4">
          <div className="text-sm tabular-nums sm:text-base">
            <span className="font-medium text-white">{rowText}</span>
            {rangeText && <span className="text-zinc-400"> · {rangeText}</span>}
          </div>
          <span className="text-xs text-zinc-400 tabular-nums sm:text-sm">
            {count} × {MOVIE_METADATA.currencySymbol}
            {MOVIE_METADATA.ticketPrice.toFixed(2)}
          </span>
        </div>

        {/* Bottom Row: 36% Preview/Seats Pill + Flex-1 Solid White Book CTA */}
        <div className="flex w-full items-center gap-3">
          <button
            type="button"
            onClick={toggleViewMode}
            disabled={count === 0 || isTransitioning}
            className="flex h-12 w-[36%] items-center justify-center gap-2 rounded-full border border-white/15 bg-zinc-900/90 px-4 text-sm font-medium text-white backdrop-blur-md transition hover:scale-[1.01] hover:bg-zinc-800/95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 cursor-pointer"
          >
            {is2D ? (
              <>
                <Box className="h-4 w-4 text-zinc-200" />
                <span>Preview</span>
              </>
            ) : (
              <>
                <LayoutGrid className="h-4 w-4 text-zinc-200" />
                <span>Seats</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={openBookingModal}
            disabled={count === 0 || isTransitioning}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-white px-5 text-sm font-semibold text-black shadow-[0_8px_24px_rgba(255,255,255,0.14)] transition hover:scale-[1.01] hover:bg-zinc-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 cursor-pointer tabular-nums"
          >
            Book seats · {MOVIE_METADATA.currencySymbol}
            {total.toFixed(2)}
          </button>
        </div>
      </motion.div>
    </motion.footer>
  );
}
