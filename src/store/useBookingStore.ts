import { create } from 'zustand';
import {
  INITIAL_TAKEN_SEATS,
  MOVIE_METADATA,
  SEAT_BY_ID,
  findContiguousBlockInRow,
  findNearestAvailableBlock,
  sortSeatIds,
} from '../data/theaterLayout';

export type ViewMode = '2d' | '3d';

export interface BookingReceipt {
  reference: string;
  seats: string[];
  schedule: string;
  total: number;
}

interface BookingState {
  ticketCount: number;
  selectedSeats: string[];
  takenSeats: string[];
  viewMode: ViewMode;

  // Additional UI/3D sync fields
  hoveredSeatId: string | null;
  activePreviewSeatId: string | null;
  isBookingModalOpen: boolean;
  lastBooking: BookingReceipt | null;
  lookResetToken: number;

  // Core Phase 1 actions
  setTicketCount: (count: number) => void;
  selectSeatBlock: (row: string, startCol: number) => void;
  toggleViewMode: () => void;

  // Supporting UI/3D actions
  setSelectedSeats: (seatIds: string[]) => void;
  setHoveredSeat: (seatId: string | null) => void;
  setViewMode: (mode: ViewMode) => void;
  setActivePreviewSeatId: (seatId: string | null) => void;
  triggerLookReset: () => void;
  openBookingModal: () => void;
  closeBookingModal: () => void;
  confirmBooking: () => void;
  dismissReceipt: () => void;
}

export const useBookingStore = create<BookingState>((set, get) => ({
  ticketCount: 2,
  selectedSeats: ['G9', 'G10'],
  takenSeats: [...INITIAL_TAKEN_SEATS],
  viewMode: '2d',

  hoveredSeatId: null,
  activePreviewSeatId: null,
  isBookingModalOpen: false,
  lastBooking: null,
  lookResetToken: 0,

  setTicketCount: (count) => {
    const clamped = Math.max(1, Math.min(6, count));
    const { takenSeats, selectedSeats } = get();
    const takenSet = new Set(takenSeats);

    const anchorSeat = SEAT_BY_ID[selectedSeats[0]] ?? SEAT_BY_ID['G9'];
    const row = anchorSeat.row;
    const currentStartCol = anchorSeat.col;

    // Try expanding/shrinking in the current row first, shifting inward if near block boundary
    const sameRowMatch = findContiguousBlockInRow(row, currentStartCol, clamped, takenSet);
    const nextSelected =
      sameRowMatch ?? findNearestAvailableBlock(clamped, takenSet, row, currentStartCol);

    set({
      ticketCount: clamped,
      selectedSeats: nextSelected,
      activePreviewSeatId: null,
    });
  },

  selectSeatBlock: (row, startCol) => {
    const { ticketCount, takenSeats } = get();
    const takenSet = new Set(takenSeats);
    const match = findContiguousBlockInRow(row, startCol, ticketCount, takenSet);
    if (match) {
      set({
        selectedSeats: match,
        activePreviewSeatId: null,
      });
    }
  },

  toggleViewMode: () => {
    const next: ViewMode = get().viewMode === '2d' ? '3d' : '2d';
    set({ viewMode: next, hoveredSeatId: null });
  },

  setSelectedSeats: (seatIds) => {
    set({
      selectedSeats: sortSeatIds(seatIds),
      activePreviewSeatId: null,
    });
  },

  setHoveredSeat: (seatId) => {
    if (get().hoveredSeatId === seatId) return;
    set({ hoveredSeatId: seatId });
  },

  setViewMode: (mode) => {
    set({ viewMode: mode, hoveredSeatId: null });
  },

  setActivePreviewSeatId: (seatId) => {
    set({ activePreviewSeatId: seatId });
  },

  triggerLookReset: () => {
    set((s) => ({ lookResetToken: s.lookResetToken + 1 }));
  },

  openBookingModal: () => set({ isBookingModalOpen: true, lastBooking: null }),
  closeBookingModal: () => set({ isBookingModalOpen: false, lastBooking: null }),

  confirmBooking: () => {
    const { selectedSeats, takenSeats, ticketCount } = get();
    if (selectedSeats.length === 0) return;

    const total = selectedSeats.length * MOVIE_METADATA.ticketPrice;
    const reference = `AVD-${Math.floor(1000 + Math.random() * 9000)}`;

    const updatedTaken = Array.from(new Set([...takenSeats, ...selectedSeats]));
    const takenSet = new Set(updatedTaken);

    const anchor = SEAT_BY_ID[selectedSeats[0]];
    const nextAvailable = findNearestAvailableBlock(
      ticketCount,
      takenSet,
      anchor?.row ?? 'G',
      anchor?.col ?? 9,
    );

    set({
      takenSeats: updatedTaken,
      selectedSeats: nextAvailable,
      isBookingModalOpen: false,
      viewMode: '2d',
      activePreviewSeatId: null,
      lastBooking: {
        reference,
        seats: [...selectedSeats],
        schedule: MOVIE_METADATA.schedule,
        total,
      },
    });
  },

  dismissReceipt: () => set({ isBookingModalOpen: false, lastBooking: null }),
}));
