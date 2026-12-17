import { AnimatePresence, motion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  LEFT_BLOCK_END,
  ROWS,
  SEATS,
  SEATS_BY_ROW,
  SEAT_BY_ID,
  findContiguousBlockInRow,
  type SeatDefinition,
} from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

interface DragContext {
  active: boolean;
  pointerId: number;
  startX: number;
  startY: number;
  hasDragged: boolean;
  originSeatId: string;
  anchorStartOffset: number;
}

function formatBlockLabel(seatIds: string[]): string {
  if (seatIds.length === 0) return '';
  const seats = seatIds
    .map((id) => SEAT_BY_ID[id])
    .filter((s): s is SeatDefinition => Boolean(s));
  if (seats.length === 0) return '';

  const row = seats[0].row;
  const firstCol = seats[0].col;
  const lastCol = seats[seats.length - 1].col;
  if (seats.length === 1) return `Row ${row} · ${firstCol}`;
  return `Row ${row} · ${firstCol}–${lastCol}`;
}

export function SeatMap2D() {
  const selectedSeats = useBookingStore((s) => s.selectedSeats);
  const takenSeats = useBookingStore((s) => s.takenSeats);

  const selectSeatBlock = useBookingStore((s) => s.selectSeatBlock);
  const setSelectedSeats = useBookingStore((s) => s.setSelectedSeats);
  const setHoveredSeat = useBookingStore((s) => s.setHoveredSeat);

  const gridWrapperRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const seatRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const dragRef = useRef<DragContext>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    hasDragged: false,
    originSeatId: '',
    anchorStartOffset: 0,
  });

  const [isDraggingCluster, setIsDraggingCluster] = useState(false);

  const takenSet = useMemo(() => new Set(takenSeats), [takenSeats]);
  const selectedSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);
  const blockLabel = useMemo(() => formatBlockLabel(selectedSeats), [selectedSeats]);

  const registerSeatRef = useCallback(
    (id: string) => (el: HTMLButtonElement | null) => {
      if (el) {
        seatRefs.current.set(id, el);
      } else {
        seatRefs.current.delete(id);
      }
    },
    [],
  );

  // Position floating white pill directly above the dragged blue seat block
  useLayoutEffect(() => {
    const pill = pillRef.current;
    const container = gridWrapperRef.current;
    if (!isDraggingCluster || !pill || !container || selectedSeats.length === 0) return;

    const firstEl = seatRefs.current.get(selectedSeats[0]);
    const lastEl = seatRefs.current.get(selectedSeats[selectedSeats.length - 1]);
    if (!firstEl || !lastEl) return;

    const containerRect = container.getBoundingClientRect();
    const firstRect = firstEl.getBoundingClientRect();
    const lastRect = lastEl.getBoundingClientRect();

    const x = (firstRect.left + lastRect.right) / 2 - containerRect.left;
    const y = Math.max(28, Math.min(firstRect.top, lastRect.top) - containerRect.top - 10);

    pill.style.left = `${x}px`;
    pill.style.top = `${y}px`;
  }, [isDraggingCluster, selectedSeats]);

  const findClosestSeat = useCallback((clientX: number, clientY: number): SeatDefinition | null => {
    let bestSeat: SeatDefinition | null = null;
    let bestDistSq = Infinity;

    for (const seat of SEATS) {
      const el = seatRefs.current.get(seat.id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestSeat = seat;
      }
    }

    if (bestDistSq > 95 * 95) return null;
    return bestSeat;
  }, []);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      if (drag.pointerId !== -1 && e.pointerId !== drag.pointerId) return;

      const movedDist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.hasDragged && movedDist >= 4) {
        drag.hasDragged = true;
        setIsDraggingCluster(true);
        setHoveredSeat(null);
      }

      if (!drag.hasDragged) return;

      const targetSeat = findClosestSeat(e.clientX, e.clientY);
      if (!targetSeat) return;

      const store = useBookingStore.getState();
      const currentTaken = new Set(store.takenSeats);
      const desiredStartCol = targetSeat.col - drag.anchorStartOffset;
      const match = findContiguousBlockInRow(
        targetSeat.row,
        desiredStartCol,
        store.ticketCount,
        currentTaken,
      );

      if (match && match.join(',') !== store.selectedSeats.join(',')) {
        setSelectedSeats(match);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      if (drag.pointerId !== -1 && e.pointerId !== drag.pointerId) return;

      const wasClick = !drag.hasDragged;
      const originId = drag.originSeatId;

      drag.active = false;
      drag.pointerId = -1;
      drag.hasDragged = false;
      setIsDraggingCluster(false);

      if (wasClick && originId) {
        const seat = SEAT_BY_ID[originId];
        const store = useBookingStore.getState();
        const currentTaken = new Set(store.takenSeats);
        if (seat && !currentTaken.has(seat.id)) {
          const desiredStartCol = seat.col - Math.floor((store.ticketCount - 1) / 2);
          selectSeatBlock(seat.row, desiredStartCol);
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [findClosestSeat, selectSeatBlock, setHoveredSeat, setSelectedSeats]);

  const handleSeatPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    seat: SeatDefinition,
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const store = useBookingStore.getState();
    const currentSelected = store.selectedSeats;
    const startedOnSelected = currentSelected.includes(seat.id);

    if (!startedOnSelected && takenSet.has(seat.id)) return;

    let anchorStartOffset = Math.floor((store.ticketCount - 1) / 2);
    if (startedOnSelected && currentSelected.length > 0) {
      const firstSeat = SEAT_BY_ID[currentSelected[0]];
      if (firstSeat) {
        anchorStartOffset = Math.max(0, seat.col - firstSeat.col);
      }
    }

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      hasDragged: false,
      originSeatId: seat.id,
      anchorStartOffset,
    };
  };

  return (
    <section
      className={`flex w-full flex-col items-center ${
        isDraggingCluster ? 'cursor-grabbing select-none' : ''
      }`}
    >
      {/* Subtle Thin Curved SCREEN Arc */}
      <div className="mb-6 flex w-full max-w-[360px] flex-col items-center">
        <svg
          viewBox="0 0 380 26"
          className="w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="screenLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#71717a" stopOpacity="0.1" />
              <stop offset="25%" stopColor="#d4d4d8" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="75%" stopColor="#d4d4d8" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#71717a" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <path
            d="M 16 20 Q 190 2 364 20"
            fill="none"
            stroke="url(#screenLineGrad)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
        <span className="-mt-1 text-[10px] font-medium uppercase tracking-[0.42em] text-zinc-500">
          SCREEN
        </span>
      </div>

      {/* Minimalist 2D Seat Matrix (8 rows A–H × 12 seats split by center aisle) */}
      <div
        ref={gridWrapperRef}
        className="relative w-full touch-none py-1"
        onPointerLeave={() => {
          if (!dragRef.current.active) {
            setHoveredSeat(null);
          }
        }}
      >
        {/* Floating White Pill Tooltip Directly Above Selected Block While Dragging */}
        <AnimatePresence>
          {isDraggingCluster && blockLabel && (
            <motion.div
              ref={pillRef}
              initial={{ opacity: 0, y: 4, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 2, scale: 0.94 }}
              transition={{ duration: 0.12 }}
              className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full bg-white px-3 py-1 text-xs font-semibold text-zinc-950 shadow-[0_8px_24px_rgba(0,0,0,0.5)] tabular-nums"
            >
              {blockLabel}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex w-full flex-col gap-2">
          {ROWS.map((rowLabel) => {
            const rowSeats = SEATS_BY_ROW[rowLabel];

            return (
              <div key={rowLabel} className="flex items-center justify-between gap-1.5 sm:gap-2.5">
                {/* Left Row Letter */}
                <span className="w-3.5 text-left text-[11px] font-medium text-zinc-600">
                  {rowLabel}
                </span>

                {/* 12 Top-Down Cinema Chair Icons Split at Center Aisle */}
                <div className="flex items-center gap-1 sm:gap-1.5">
                  {rowSeats.map((seat) => {
                    const isTaken = takenSet.has(seat.id);
                    const isSelected = selectedSet.has(seat.id);
                    const isCenterAisleAfter = seat.col === LEFT_BLOCK_END;

                    const cushionClass = isSelected
                      ? 'bg-blue-600 text-white font-semibold text-xs shadow-[0_0_14px_rgba(37,99,235,0.65)] scale-[1.05]'
                      : isTaken
                        ? 'bg-zinc-800/70'
                        : 'border border-zinc-700/80 bg-zinc-950/40 group-hover:border-zinc-400';

                    const backrestBarClass = isSelected
                      ? 'bg-blue-500'
                      : isTaken
                        ? 'bg-zinc-800/50'
                        : 'bg-zinc-700/70 group-hover:bg-zinc-400';

                    return (
                      <div key={seat.id} className="flex items-center">
                        <button
                          ref={registerSeatRef(seat.id)}
                          type="button"
                          data-seat-id={seat.id}
                          aria-label={`Seat ${seat.id}${isTaken ? ', Taken' : isSelected ? ', Yours' : ', Free'}`}
                          onPointerDown={(e) => handleSeatPointerDown(e, seat)}
                          onPointerEnter={() => {
                            if (!dragRef.current.active) {
                              setHoveredSeat(seat.id);
                            }
                          }}
                          className={`group flex flex-col items-center transition-transform duration-150 ${
                            isTaken
                              ? 'cursor-not-allowed'
                              : isSelected
                                ? 'cursor-grab active:cursor-grabbing'
                                : 'cursor-pointer active:scale-95'
                          }`}
                        >
                          <span
                            className={`flex h-[21px] w-[21px] items-center justify-center rounded-[6px] transition-all duration-150 tabular-nums sm:h-7 sm:w-7 sm:rounded-[7px] ${cushionClass}`}
                          >
                            {isSelected ? seat.col : ''}
                          </span>
                          <span
                            className={`mt-[2px] h-[2px] w-3 rounded-full transition-colors duration-150 sm:w-4 ${backrestBarClass}`}
                          />
                        </button>

                        {isCenterAisleAfter && (
                          <div className="w-3 sm:w-5" aria-hidden="true" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Right Row Letter */}
                <span className="w-3.5 text-right text-[11px] font-medium text-zinc-600">
                  {rowLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Clean Centered Legend Directly Below Row H */}
      <div className="mt-6 flex items-center justify-center gap-6 text-xs text-zinc-400">
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-[4px] border border-zinc-700/80 bg-zinc-950/40" />
          <span>Free</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-[4px] bg-zinc-800/70" />
          <span>Taken</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-[4px] bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.65)]" />
          <span className="text-zinc-200 font-medium">Yours</span>
        </span>
      </div>
    </section>
  );
}
