import { Minus, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { MOVIE_METADATA } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

export function TopBar() {
  const ticketCount = useBookingStore((s) => s.ticketCount);
  const viewMode = useBookingStore((s) => s.viewMode);
  const viewPhase = useBookingStore((s) => s.viewPhase);
  const setTicketCount = useBookingStore((s) => s.setTicketCount);

  const is2D = viewMode === '2d';
  const isTransitioning = viewPhase !== '2d' && viewPhase !== '3d';

  return (
    <motion.header
      initial={false}
      animate={{
        paddingTop: is2D ? 'max(16px, calc(50vh - 285px))' : '16px',
      }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className={`pointer-events-none fixed top-0 inset-x-0 z-30 px-4 pb-8 sm:px-8 ${
        is2D
          ? 'bg-transparent'
          : 'bg-gradient-to-b from-black/85 via-black/45 to-transparent'
      }`}
    >
      <motion.div
        initial={false}
        animate={{ maxWidth: is2D ? 488 : 896 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-auto mx-auto flex w-full items-center justify-between gap-4 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
      >
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
            {MOVIE_METADATA.title}
          </h1>
          <p className="truncate text-xs text-zinc-400 sm:text-sm">
            {MOVIE_METADATA.schedule}
          </p>
        </div>

        <div
          aria-label="Ticket count stepper"
          className={`flex shrink-0 items-center gap-2 rounded-full border border-white/12 bg-zinc-900/80 px-2 py-1.5 backdrop-blur-md ${
            isTransitioning ? 'pointer-events-none' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => setTicketCount(ticketCount - 1)}
            disabled={ticketCount <= 1 || isTransitioning}
            aria-label="Decrease tickets"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-zinc-200 transition hover:scale-105 hover:bg-white/15 active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:scale-100 cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <span className="min-w-[66px] text-center text-xs font-medium text-zinc-100 tabular-nums sm:text-sm">
            {ticketCount} {ticketCount === 1 ? 'ticket' : 'tickets'}
          </span>

          <button
            type="button"
            onClick={() => setTicketCount(ticketCount + 1)}
            disabled={ticketCount >= 6 || isTransitioning}
            aria-label="Increase tickets"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-zinc-200 transition hover:scale-105 hover:bg-white/15 active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:scale-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </motion.div>
    </motion.header>
  );
}
