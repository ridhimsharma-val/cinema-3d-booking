import { Minus, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { MOVIE_METADATA } from '../../data/theaterLayout';
import { useBookingStore } from '../../store/useBookingStore';

export function TopBar() {
  const ticketCount = useBookingStore((s) => s.ticketCount);
  const setTicketCount = useBookingStore((s) => s.setTicketCount);

  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed top-0 inset-x-0 z-30 flex justify-center px-4 pt-4 sm:px-6 sm:pt-5"
    >
      <div className="pointer-events-auto hud-glass flex w-full max-w-4xl items-center justify-between gap-4 rounded-2xl border border-white/10 px-4 py-3 sm:px-6">
        {/* Left: Movie Title & Subtitle */}
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
            {MOVIE_METADATA.title}
          </h1>
          <p className="truncate text-xs text-zinc-400 sm:text-sm">
            {MOVIE_METADATA.schedule}
          </p>
        </div>

        {/* Right: Dark Pill-Shaped Ticket Stepper */}
        <div
          aria-label="Ticket count stepper"
          className="flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-zinc-900/90 px-2 py-1.5 shadow-inner"
        >
          <button
            type="button"
            onClick={() => setTicketCount(ticketCount - 1)}
            disabled={ticketCount <= 1}
            aria-label="Decrease tickets"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800/90 text-zinc-200 transition hover:scale-105 hover:bg-zinc-700 active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:scale-100 cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <span className="min-w-[68px] text-center text-xs font-medium text-zinc-100 tabular-nums sm:text-sm">
            {ticketCount} {ticketCount === 1 ? 'ticket' : 'tickets'}
          </span>

          <button
            type="button"
            onClick={() => setTicketCount(ticketCount + 1)}
            disabled={ticketCount >= 6}
            aria-label="Increase tickets"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800/90 text-zinc-200 transition hover:scale-105 hover:bg-zinc-700 active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:scale-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.header>
  );
}
