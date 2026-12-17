import { CheckCircle2, Film, MapPin, QrCode, Ticket, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo } from 'react';
import { MOVIE_METADATA, SEAT_BY_ID, type SeatDefinition } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

const QR_SIZE = 21;

function isFinderModule(r: number, c: number): boolean | null {
  const checkCorner = (tr: number, tc: number): boolean | null => {
    const dr = r - tr;
    const dc = c - tc;
    if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
    return false;
  };

  return (
    checkCorner(0, 0) ??
    checkCorner(0, QR_SIZE - 7) ??
    checkCorner(QR_SIZE - 7, 0)
  );
}

/**
 * Generates a deterministic 21×21 simulated QR matrix seeded from the seat IDs.
 */
function buildSimulatedQrCells(seedText: string): Array<{ r: number; c: number }> {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const cells: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < QR_SIZE; r++) {
    for (let c = 0; c < QR_SIZE; c++) {
      const finder = isFinderModule(r, c);
      if (finder !== null) {
        if (finder) cells.push({ r, c });
        continue;
      }

      // Skip quiet margin around finder patterns
      if (
        (r === 7 && (c <= 7 || c >= QR_SIZE - 8)) ||
        (r === QR_SIZE - 8 && c <= 7) ||
        (c === 7 && (r <= 7 || r >= QR_SIZE - 8)) ||
        (c === QR_SIZE - 8 && r <= 7)
      ) {
        continue;
      }

      // Timing strips
      if (r === 6 || c === 6) {
        if ((r + c) % 2 === 0) cells.push({ r, c });
        continue;
      }

      const bit = ((hash ^ Math.imul(r * 31 + 17, c * 13 + 7)) >>> ((r + c) % 16)) & 1;
      if (bit === 1 || (r * c + hash) % 5 === 0) {
        cells.push({ r, c });
      }
    }
  }
  return cells;
}

function formatPassCode(seatIds: string[]): string {
  const joined = seatIds.join('');
  let sum = 0;
  for (let i = 0; i < joined.length; i++) {
    sum = (sum * 31 + joined.charCodeAt(i)) % 9000;
  }
  return `AVD-${1000 + sum}`;
}

export function BookingModal() {
  const isOpen = useBookingStore((s) => s.isBookingModalOpen);
  const selectedSeats = useBookingStore((s) => s.selectedSeats);

  const closeBookingModal = useBookingStore((s) => s.closeBookingModal);
  const confirmBooking = useBookingStore((s) => s.confirmBooking);

  const seatDetails = useMemo(
    () =>
      selectedSeats
        .map((id) => SEAT_BY_ID[id])
        .filter((s): s is SeatDefinition => Boolean(s)),
    [selectedSeats],
  );

  const total = seatDetails.length * MOVIE_METADATA.ticketPrice;

  const seatRangeText = useMemo(() => {
    if (seatDetails.length === 0) return '—';
    const row = seatDetails[0].row;
    if (seatDetails.length === 1) return `Row ${row} · Seat ${seatDetails[0].col}`;
    return `Row ${row} · Seats ${seatDetails[0].col}–${seatDetails[seatDetails.length - 1].col}`;
  }, [seatDetails]);

  const passCode = useMemo(() => formatPassCode(selectedSeats), [selectedSeats]);
  const qrCells = useMemo(
    () => buildSimulatedQrCells(`${MOVIE_METADATA.title}-${selectedSeats.join(',')}`),
    [selectedSeats],
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={closeBookingModal}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="hud-glass relative w-full max-w-md overflow-hidden rounded-3xl border border-white/15 text-zinc-100 shadow-2xl"
          >
            {/* Top Ticket Header */}
            <div className="p-6 pb-5">
              <button
                type="button"
                onClick={closeBookingModal}
                aria-label="Close modal"
                className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400 transition hover:scale-105 hover:bg-white/12 hover:text-white active:scale-90 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-blue-400/35 bg-[#2563eb]/20 text-blue-300 shadow-[0_0_24px_rgba(37,99,235,0.28)]">
                  <Ticket className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-blue-300">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Digital Ticket Pass</span>
                  </div>
                  <h2 className="text-lg font-semibold text-white">{MOVIE_METADATA.title}</h2>
                </div>
              </div>

              {/* Movie & Seat Details */}
              <div className="mt-5 space-y-2.5 rounded-2xl border border-white/10 bg-black/40 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-zinc-400">
                    <Film className="h-3.5 w-3.5" />
                    Showtime
                  </span>
                  <span className="font-medium text-white">{MOVIE_METADATA.schedule}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-zinc-400">
                    <MapPin className="h-3.5 w-3.5" />
                    Seats ({seatRangeText})
                  </span>
                  <div className="flex flex-wrap justify-end gap-1">
                    {seatDetails.map((seat) => (
                      <span
                        key={seat.id}
                        className="rounded-md bg-[#2563eb] px-2 py-0.5 font-semibold text-white tabular-nums"
                      >
                        {seat.id}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                  <span className="text-zinc-400">
                    Total ({seatDetails.length} × {MOVIE_METADATA.currencySymbol}
                    {MOVIE_METADATA.ticketPrice.toFixed(2)})
                  </span>
                  <span className="text-lg font-bold text-white tabular-nums">
                    {MOVIE_METADATA.currencySymbol}
                    {total.toFixed(2)} {MOVIE_METADATA.currency}
                  </span>
                </div>
              </div>
            </div>

            {/* Perforated Ticket Divider */}
            <div className="relative flex items-center px-4">
              <div className="h-5 w-5 -ml-6.5 rounded-full border border-white/15 bg-[#09090b]" />
              <div className="mx-2 flex-1 border-t border-dashed border-white/15" />
              <div className="h-5 w-5 -mr-6.5 rounded-full border border-white/15 bg-[#09090b]" />
            </div>

            {/* Simulated QR Pass Section */}
            <div className="p-6 pt-4">
              <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-zinc-950/70 p-3.5">
                <div className="shrink-0 rounded-xl bg-white p-2 shadow-lg">
                  <svg
                    viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`}
                    className="h-20 w-20"
                    role="img"
                    aria-label={`Simulated QR pass ${passCode}`}
                  >
                    <rect width={QR_SIZE} height={QR_SIZE} fill="#ffffff" />
                    {qrCells.map((cell) => (
                      <rect
                        key={`${cell.r}-${cell.c}`}
                        x={cell.c}
                        y={cell.r}
                        width={1}
                        height={1}
                        fill="#09090b"
                      />
                    ))}
                  </svg>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                    <QrCode className="h-3.5 w-3.5 text-blue-400" />
                    <span>Mobile Entry Pass</span>
                  </div>
                  <div className="font-mono text-sm font-semibold tracking-wider text-white">
                    #{passCode}
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-400">
                    Present this pass at {MOVIE_METADATA.hallLabel} doors.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={confirmBooking}
                className="mt-5 w-full rounded-xl bg-white py-3 text-xs font-semibold text-zinc-950 shadow-lg transition hover:scale-[1.01] hover:bg-zinc-200 active:scale-[0.98] cursor-pointer sm:text-sm"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
