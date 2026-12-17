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
export type ViewPhase =
  | '2d'
  | 'fading-to-3d'
  | 'diving-to-pov'
  | '3d'
  | 'rising-to-top'
  | 'fading-to-2d';
export type CameraTargetMode = 'overhead' | 'pov';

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
  viewPhase: ViewPhase;
  viewMode: ViewMode;
  cameraTargetMode: CameraTargetMode;

  // Additional UI/3D sync fields
  hoveredSeatId: string | null;
  activePreviewSeatId: string | null;
  isBookingModalOpen: boolean;
  lastBooking: BookingReceipt | null;
  lookResetToken: number;

  // Core actions
  setTicketCount: (count: number) => void;
  selectSeatBlock: (row: string, startCol: number) => void;
  toggleViewMode: () => void;
  setViewPhase: (phase: ViewPhase) => void;
  completeRiseToTop: () => void;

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
  viewPhase: '2d',
  viewMode: '2d',
  cameraTargetMode: 'overhead',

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
    const { viewPhase, selectedSeats } = get();
    // Lock button spam while any transition is in progress
    if (viewPhase !== '2d' && viewPhase !== '3d') return;
    if (viewPhase === '2d' && selectedSeats.length === 0) return;

    if (viewPhase === '2d') {
      // Step 1 forward: fade out 2D UI & swap to 3D HUD while camera waits overhead
      set({
        viewPhase: 'fading-to-3d',
        viewMode: '3d',
        cameraTargetMode: 'pov',
        hoveredSeatId: null,
      });
    } else {
      // Step 1 reverse: fade out MiniMapHUD, lock drag, fly camera back up to top-down
      set({
        viewPhase: 'rising-to-top',
        cameraTargetMode: 'overhead',
        hoveredSeatId: null,
      });
    }
  },

  setViewPhase: (phase) => {
    set({
      viewPhase: phase,
      viewMode: phase === '2d' || phase === 'fading-to-2d' ? '2d' : '3d',
    });
  },

  completeRiseToTop: () => {
    set({
      viewPhase: 'fading-to-2d',
      viewMode: '2d',
      hoveredSeatId: null,
    });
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
    const { viewPhase } = get();
    if (viewPhase !== '2d' && viewPhase !== '3d') return;
    if (mode === '3d' && viewPhase === '2d') {
      get().toggleViewMode();
    } else if (mode === '2d' && viewPhase === '3d') {
      get().toggleViewMode();
    }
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
    const { selectedSeats, takenSeats, ticketCount, viewPhase } = get();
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

    const wasIn3d = viewPhase !== '2d';

    set({
      takenSeats: updatedTaken,
      selectedSeats: nextAvailable,
      isBookingModalOpen: false,
      activePreviewSeatId: null,
      viewPhase: wasIn3d ? 'rising-to-top' : '2d',
      viewMode: wasIn3d ? '3d' : '2d',
      cameraTargetMode: 'overhead',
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
