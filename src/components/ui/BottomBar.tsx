import { Eye, LayoutGrid, RotateCcw } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo } from 'react';
import { MOVIE_METADATA, SEAT_BY_ID, type SeatDefinition } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

function formatSelectedSummary(seatIds: string[]): string {
  const seats = seatIds
    .map((id) => SEAT_BY_ID[id])
    .filter((s): s is SeatDefinition => Boolean(s));

  if (seats.length === 0) return 'No seats selected';
  const row = seats[0].row;
  if (seats.length === 1) return `Row ${row} · Seat ${seats[0].col}`;
  return `Row ${row} · Seats ${seats[0].col}–${seats[seats.length - 1].col}`;
}

export function BottomBar() {
  const selectedSeats = useBookingStore((s) => s.selectedSeats);
  const viewMode = useBookingStore((s) => s.viewMode);
  const toggleViewMode = useBookingStore((s) => s.toggleViewMode);
  const triggerLookReset = useBookingStore((s) => s.triggerLookReset);
  const openBookingModal = useBookingStore((s) => s.openBookingModal);

  const seatRangeLabel = useMemo(
    () => formatSelectedSummary(selectedSeats),
    [selectedSeats],
  );

  const count = selectedSeats.length;
  const total = count * MOVIE_METADATA.ticketPrice;

  return (
    <motion.footer
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed bottom-0 inset-x-0 z-30 flex justify-center px-4 pb-4 sm:px-6 sm:pb-5"
    >
      <div className="pointer-events-auto hud-glass flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-3 sm:px-6">
        {/* Left: Selected Row/Seat Range & Price Breakdown */}
        <div className="min-w-0">
          <div className="text-sm font-semibold text-white tabular-nums sm:text-base">
            {seatRangeLabel}
          </div>
          <div className="text-xs text-zinc-400 tabular-nums">
            {count} × {MOVIE_METADATA.currencySymbol}
            {MOVIE_METADATA.ticketPrice.toFixed(2)}
          </div>
        </div>

        {/* Right: Dark Preview/Seats Toggle + Solid White Book CTA */}
        <div className="flex items-center gap-2.5 ml-auto">
          {viewMode === '3d' && (
            <button
              type="button"
              onClick={triggerLookReset}
              title="Recenter 3D view toward screen"
              className="flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900/90 px-3 text-xs font-medium text-zinc-300 transition hover:scale-[1.02] hover:bg-zinc-800 hover:text-white active:scale-[0.96] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Center</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleViewMode}
            disabled={count === 0}
            className="flex h-10 items-center gap-2 rounded-xl border border-white/12 bg-zinc-900/95 px-4 text-xs font-medium text-zinc-100 transition hover:scale-[1.02] hover:bg-zinc-800 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 cursor-pointer sm:text-sm"
          >
            {viewMode === '2d' ? (
              <>
                <Eye className="h-4 w-4 text-zinc-300" />
                <span>Preview</span>
              </>
            ) : (
              <>
                <LayoutGrid className="h-4 w-4 text-zinc-300" />
                <span>Seats</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={openBookingModal}
            disabled={count === 0}
            className="flex h-10 items-center justify-center rounded-xl bg-white px-4 text-xs font-semibold text-zinc-950 shadow-lg transition hover:scale-[1.02] hover:bg-zinc-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 cursor-pointer tabular-nums sm:px-5 sm:text-sm"
          >
            Book seats {MOVIE_METADATA.currencySymbol}
            {total.toFixed(2)}
          </button>
        </div>
      </div>
    </motion.footer>
  );
}
