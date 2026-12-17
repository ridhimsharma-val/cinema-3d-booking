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
  const ticketCount = useBookingStore((s) => s.ticketCount);
  const selectedSeats = useBookingStore((s) => s.selectedSeats);
  const takenSeats = useBookingStore((s) => s.takenSeats);
  const hoveredSeatId = useBookingStore((s) => s.hoveredSeatId);
  const viewMode = useBookingStore((s) => s.viewMode);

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

  // Synchronize floating white pill coordinates directly with DOM seat elements while dragging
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
    <motion.div
      key="seat-map-2d"
      initial={{ opacity: 0, scale: 0.95, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{
        opacity: 0,
        scale: 1.12,
        y: 28,
        filter: 'blur(6px)',
      }}
      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center px-3 pt-20 pb-24 sm:px-6"
    >
      <div
        className={`hud-glass relative flex w-full max-w-3xl flex-col items-center rounded-3xl border border-white/10 px-4 py-5 sm:px-8 sm:py-6 ${
          viewMode === '2d' ? 'pointer-events-auto' : 'pointer-events-none'
        } ${isDraggingCluster ? 'cursor-grabbing select-none' : ''}`}
      >
        {/* Subtle Curved SCREEN Arc */}
        <div className="mb-5 flex w-full max-w-md flex-col items-center">
          <svg
            viewBox="0 0 420 30"
            className="w-full overflow-visible drop-shadow-[0_6px_18px_rgba(255,255,255,0.22)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="screenCurveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#71717a" stopOpacity="0.15" />
                <stop offset="25%" stopColor="#e4e4e7" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="75%" stopColor="#e4e4e7" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#71717a" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <path
              d="M 18 24 Q 210 2 402 24"
              fill="none"
              stroke="url(#screenCurveGrad)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
          <span className="-mt-1 text-[10px] font-semibold uppercase tracking-[0.38em] text-zinc-400">
            SCREEN
          </span>
        </div>

        {/* Centered Interactive 2D Seat Grid */}
        <div
          ref={gridWrapperRef}
          className="no-scrollbar relative w-full overflow-x-auto touch-none py-1"
          onPointerLeave={() => {
            if (!dragRef.current.active) {
              setHoveredSeat(null);
            }
          }}
        >
          {/* Floating White Pill Tooltip Above Selected Block While Dragging */}
          <AnimatePresence>
            {isDraggingCluster && blockLabel && (
              <motion.div
                ref={pillRef}
                initial={{ opacity: 0, y: 4, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 2, scale: 0.94 }}
                transition={{ duration: 0.12 }}
                className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full bg-white px-3 py-1 text-xs font-semibold text-zinc-950 shadow-[0_8px_24px_rgba(0,0,0,0.45)] tabular-nums"
              >
                {blockLabel}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mx-auto flex w-full max-w-[560px] flex-col gap-1.5 sm:gap-2">
            {ROWS.map((rowLabel) => {
              const rowSeats = SEATS_BY_ROW[rowLabel];

              return (
                <div key={rowLabel} className="flex items-center justify-center gap-1.5 sm:gap-3">
                  <span className="w-3.5 text-center text-[10px] font-medium text-zinc-500 sm:w-4 sm:text-xs">
                    {rowLabel}
                  </span>

                  <div className="flex items-center gap-1 sm:gap-2">
                    {rowSeats.map((seat) => {
                      const isTaken = takenSet.has(seat.id);
                      const isSelected = selectedSet.has(seat.id);
                      const isHovered = hoveredSeatId === seat.id;
                      const isCenterAisleAfter = seat.col === LEFT_BLOCK_END;

                      let seatStyle =
                        'border border-zinc-700/85 bg-zinc-950/60 text-zinc-400 hover:border-zinc-400 hover:text-zinc-200 active:scale-95 cursor-pointer';

                      if (isTaken) {
                        seatStyle =
                          'border border-transparent bg-zinc-800/80 text-zinc-600 cursor-not-allowed';
                      } else if (isSelected) {
                        seatStyle =
                          'border border-blue-400/80 bg-[#2563eb] text-white font-semibold shadow-[0_0_18px_rgba(37,99,235,0.6)] scale-[1.06] cursor-grab active:cursor-grabbing';
                      } else if (isHovered) {
                        seatStyle =
                          'border border-zinc-400 bg-zinc-900/90 text-white scale-[1.05] active:scale-95 cursor-pointer';
                      }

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
                            className={`flex h-6 w-[21px] items-center justify-center rounded-md text-[9px] transition-all duration-150 tabular-nums sm:h-8 sm:w-8 sm:rounded-lg sm:text-[11px] ${seatStyle}`}
                          >
                            {seat.col}
                          </button>

                          {isCenterAisleAfter && (
                            <div className="w-2.5 sm:w-8" aria-hidden="true" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <span className="w-3.5 text-center text-[10px] font-medium text-zinc-500 sm:w-4 sm:text-xs">
                    {rowLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Minimal Legend Below the Grid: Free, Taken, Yours */}
        <div className="mt-5 flex w-full flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4 text-xs text-zinc-400">
          <div className="flex items-center gap-5">
            <span className="inline-flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded-[5px] border border-zinc-600 bg-zinc-950/70" />
              <span>Free</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded-[5px] bg-zinc-800" />
              <span>Taken</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-3.5 w-3.5 rounded-[5px] bg-[#2563eb] shadow-[0_0_10px_rgba(37,99,235,0.65)]" />
              <span className="font-medium text-zinc-200">Yours</span>
            </span>
          </div>

          <span className="text-[11px] text-zinc-500">
            Click a seat or drag your {ticketCount}-seat block
          </span>
        </div>
      </div>
    </motion.div>
  );
}
