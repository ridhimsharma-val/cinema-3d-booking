import { motion } from 'motion/react';
import { useMemo } from 'react';
import {
  LEFT_BLOCK_END,
  ROWS,
  SEATS_BY_ROW,
  SEAT_BY_ID,
} from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

const WINDOW_OFFSETS = [-2, -1, 0, 1, 2] as const;

export function MiniMapHUD() {
  const ticketCount = useBookingStore((s) => s.ticketCount);
  const selectedSeats = useBookingStore((s) => s.selectedSeats);
  const takenSeats = useBookingStore((s) => s.takenSeats);
  const selectSeatBlock = useBookingStore((s) => s.selectSeatBlock);

  const takenSet = useMemo(() => new Set(takenSeats), [takenSeats]);
  const selectedSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);

  const activeRowIndex = useMemo(() => {
    const firstSeat = SEAT_BY_ID[selectedSeats[0]];
    return firstSeat?.rowIndex ?? 6;
  }, [selectedSeats]);

  return (
    <motion.aside
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed bottom-[120px] inset-x-0 z-30 flex justify-center px-4 sm:bottom-[128px]"
    >
      {/* Borderless floating seat rows with exact vertical mask-image & subtle blur on adjacent rows */}
      <div
        style={{
          maskImage:
            'linear-gradient(to bottom, transparent, black 45%, black 55%, transparent)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent, black 45%, black 55%, transparent)',
        }}
        className="pointer-events-auto flex flex-col items-center gap-1.5 py-1"
      >
        {WINDOW_OFFSETS.map((offset) => {
          const rIdx = activeRowIndex + offset;
          const rowLabel = ROWS[rIdx];

          if (!rowLabel) {
            return <div key={`spacer-${offset}`} className="h-[18px]" aria-hidden="true" />;
          }

          const rowSeats = SEATS_BY_ROW[rowLabel];
          const isCenterRow = offset === 0;
          const absOffset = Math.abs(offset);
          const rowBlurClass =
            absOffset === 0
              ? 'blur-0 opacity-100'
              : absOffset === 1
                ? 'blur-[0.75px] opacity-75'
                : 'blur-[1.5px] opacity-40';

          return (
            <div
              key={rowLabel}
              className={`flex items-center gap-2 transition-all duration-300 ${rowBlurClass}`}
            >
              <span
                className={`w-3.5 text-center text-[10px] font-semibold tabular-nums ${
                  isCenterRow ? 'text-white' : 'text-zinc-400'
                }`}
              >
                {rowLabel}
              </span>

              <div className="flex items-center gap-1">
                {rowSeats.map((seat) => {
                  const isSelected = selectedSet.has(seat.id);
                  const isTaken = takenSet.has(seat.id);
                  const isCenterAisleAfter = seat.col === LEFT_BLOCK_END;

                  return (
                    <div key={seat.id} className="flex items-center">
                      <button
                        type="button"
                        disabled={isTaken}
                        aria-label={`Move to ${seat.id}`}
                        onClick={() => {
                          const desiredStart = seat.col - Math.floor((ticketCount - 1) / 2);
                          selectSeatBlock(seat.row, desiredStart);
                        }}
                        className={`flex h-[18px] w-[18px] items-center justify-center rounded-[4px] text-[9px] font-semibold leading-none transition cursor-pointer disabled:cursor-not-allowed tabular-nums ${
                          isSelected
                            ? 'bg-[#2563eb] text-white shadow-[0_0_12px_rgba(37,99,235,0.85)]'
                            : isTaken
                              ? 'bg-zinc-800/75 text-transparent'
                              : 'bg-white/18 text-transparent hover:bg-white/35'
                        }`}
                      >
                        {isSelected ? seat.col : ''}
                      </button>

                      {isCenterAisleAfter && <span className="w-2.5" aria-hidden="true" />}
                    </div>
                  );
                })}
              </div>

              <span
                className={`w-3.5 text-center text-[10px] font-semibold tabular-nums ${
                  isCenterRow ? 'text-white' : 'text-zinc-400'
                }`}
              >
                {rowLabel}
              </span>
            </div>
          );
        })}
      </div>
    </motion.aside>
  );
}
