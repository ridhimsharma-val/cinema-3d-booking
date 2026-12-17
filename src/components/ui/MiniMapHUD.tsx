import { motion } from 'motion/react';
import { useMemo } from 'react';
import {
  LEFT_BLOCK_END,
  ROWS,
  SEATS_BY_ROW,
  SEAT_BY_ID,
} from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

export function MiniMapHUD() {
  const ticketCount = useBookingStore((s) => s.ticketCount);
  const selectedSeats = useBookingStore((s) => s.selectedSeats);
  const takenSeats = useBookingStore((s) => s.takenSeats);
  const activePreviewSeatId = useBookingStore((s) => s.activePreviewSeatId);
  const selectSeatBlock = useBookingStore((s) => s.selectSeatBlock);
  const setActivePreviewSeatId = useBookingStore((s) => s.setActivePreviewSeatId);

  const takenSet = useMemo(() => new Set(takenSeats), [takenSeats]);
  const selectedSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);

  const activeRowInfo = useMemo(() => {
    const firstSeat = SEAT_BY_ID[selectedSeats[0]];
    const rowIndex = firstSeat?.rowIndex ?? 6;
    const rowLabel = firstSeat?.row ?? 'G';
    const centerPct = ((rowIndex + 0.5) / ROWS.length) * 100;

    const fadeTopOuter = Math.max(0, centerPct - 34);
    const fadeTopInner = Math.max(0, centerPct - 9);
    const fadeBottomInner = Math.min(100, centerPct + 9);
    const fadeBottomOuter = Math.min(100, centerPct + 34);

    const maskGradient = `linear-gradient(to bottom, rgba(0,0,0,0.04) 0%, rgba(0,0,0,0.16) ${fadeTopOuter}%, rgba(0,0,0,1) ${fadeTopInner}%, rgba(0,0,0,1) ${fadeBottomInner}%, rgba(0,0,0,0.16) ${fadeBottomOuter}%, rgba(0,0,0,0.04) 100%)`;

    return { rowLabel, maskGradient };
  }, [selectedSeats]);

  return (
    <motion.aside
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.96 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed bottom-[140px] inset-x-0 z-30 flex justify-center px-4 sm:bottom-[94px]"
    >
      <div className="pointer-events-auto flex flex-col items-center rounded-2xl border border-white/10 bg-zinc-950/65 px-4 py-2.5 backdrop-blur-xl shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
        {/* Top Row Context & Seat Angle Pills */}
        <div className="mb-1.5 flex w-full items-center justify-between gap-4 text-[10px]">
          <span className="font-semibold tracking-wide text-zinc-200">
            Row {activeRowInfo.rowLabel}
          </span>
          <span className="text-zinc-400">Drag screen to look around</span>
        </div>

        {/* Vertical CSS mask-image gradient keeps selected row sharp while rows above/below fade */}
        <div
          style={{
            maskImage: activeRowInfo.maskGradient,
            WebkitMaskImage: activeRowInfo.maskGradient,
          }}
          className="flex flex-col gap-[3px] py-0.5"
        >
          {ROWS.map((rowLabel) => {
            const rowSeats = SEATS_BY_ROW[rowLabel];
            const rowActive = rowSeats.some((s) => selectedSet.has(s.id));

            return (
              <div key={rowLabel} className="flex items-center gap-2">
                <span
                  className={`w-2.5 text-[8px] font-semibold tabular-nums ${
                    rowActive ? 'text-blue-400' : 'text-zinc-500'
                  }`}
                >
                  {rowLabel}
                </span>

                <div className="flex items-center gap-[3px]">
                  {rowSeats.map((seat) => {
                    const isSelected = selectedSet.has(seat.id);
                    const isTaken = takenSet.has(seat.id);
                    const isFocusSeat = activePreviewSeatId === seat.id;
                    const isCenterAisleAfter = seat.col === LEFT_BLOCK_END;

                    return (
                      <div key={seat.id} className="flex items-center">
                        <button
                          type="button"
                          disabled={isTaken}
                          title={`Move POV to ${seat.id}`}
                          onClick={() => {
                            if (isSelected) {
                              setActivePreviewSeatId(isFocusSeat ? null : seat.id);
                            } else {
                              const desiredStart = seat.col - Math.floor((ticketCount - 1) / 2);
                              selectSeatBlock(seat.row, desiredStart);
                            }
                          }}
                          className={`h-2 w-2 rounded-[2px] transition cursor-pointer disabled:cursor-not-allowed ${
                            isSelected
                              ? isFocusSeat
                                ? 'bg-white scale-125 shadow-[0_0_8px_rgba(255,255,255,0.95)]'
                                : 'bg-[#2563eb] shadow-[0_0_8px_rgba(37,99,235,0.95)]'
                              : isTaken
                                ? 'bg-zinc-800/80'
                                : 'bg-white/22 hover:bg-blue-400/70'
                          }`}
                        />
                        {isCenterAisleAfter && <span className="w-2" aria-hidden="true" />}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Optional Seat-by-Seat Angle Jump when > 1 seat selected */}
        {selectedSeats.length > 1 && (
          <div className="mt-1.5 flex items-center gap-1 border-t border-white/8 pt-1.5">
            <button
              type="button"
              onClick={() => setActivePreviewSeatId(null)}
              className={`rounded px-1.5 py-0.5 text-[9px] font-medium transition cursor-pointer ${
                activePreviewSeatId === null
                  ? 'bg-[#2563eb]/25 text-blue-200 ring-1 ring-blue-400/45'
                  : 'bg-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              Center
            </button>
            {selectedSeats.map((seatId) => {
              const active = activePreviewSeatId === seatId;
              return (
                <button
                  key={seatId}
                  type="button"
                  onClick={() => setActivePreviewSeatId(seatId)}
                  className={`rounded px-1.5 py-0.5 text-[9px] font-medium tabular-nums transition cursor-pointer ${
                    active
                      ? 'bg-[#2563eb] text-white'
                      : 'bg-white/5 text-zinc-400 hover:text-white'
                  }`}
                >
                  {seatId}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </motion.aside>
  );
}
