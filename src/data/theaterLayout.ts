export type SeatBlock = 'left' | 'right';

export interface Seat2DPosition {
  rowIndex: number;
  colIndex: number;
  /** Logical 2D grid X coordinate (includes center aisle offset) */
  gridX: number;
  /** Logical 2D grid Y coordinate (0 = front Row A .. 7 = back Row H) */
  gridY: number;
  /** Normalized [0..1] X coordinate */
  normX: number;
  /** Normalized [0..1] Y coordinate */
  normY: number;
}

export interface SeatDefinition {
  id: string;
  row: string;
  rowIndex: number;
  col: number;
  colIndex: number;
  block: SeatBlock;
  price: number;
  /** Exact 2D grid coordinates */
  gridPosition: Seat2DPosition;
  /** Exact 3D floor coordinates [x, y, z] */
  position: [number, number, number];
  /** Exact 3D seated viewer eye coordinates [x, y, z] */
  eyePosition: [number, number, number];
  /** Subtle Y-axis toe-in rotation (radians) toward the screen */
  rotationY: number;
}

export const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
export const COLS = 12;
export const LEFT_BLOCK_END = 6; // Columns 1-6 (left) | Center Aisle | Columns 7-12 (right)

export const TICKET_PRICE = 650;
export const CURRENCY_SYMBOL = '₹';

/**
 * Formats an INR currency amount without unnecessary `.00` decimals.
 */
export function formatPrice(amount: number): string {
  return `${CURRENCY_SYMBOL}${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export const MOVIE_METADATA = {
  title: 'Avengers: Doomsday',
  schedule: 'Fri 18 Dec · 20:30 · Hall 3',
  dateLabel: 'Fri 18 Dec',
  timeLabel: '20:30',
  hallLabel: 'Hall 3',
  format: 'IMAX Laser',
  ticketPrice: TICKET_PRICE,
  currency: 'INR',
  currencySymbol: CURRENCY_SYMBOL,
} as const;

export const INITIAL_TAKEN_SEATS: string[] = [
  'B5', 'B6',
  'C4', 'C5', 'C9', 'C10',
  'D6', 'D7', 'D8',
  'E4', 'E5', 'E8', 'E9',
  'F2', 'F3', 'F7', 'F8',
  'G3',
];

export const FRONT_WALKWAY_DEPTH = 2.1; // Realistic 2-person walking aisle between stage step and Row A riser
export const SEAT_SPACING_X = 0.86; // Flush armrest-to-armrest spacing (outer chair width = 0.85)
export const ROW_SPACING_Z = 1.12; // Compact real-cinema row-to-row depth spacing
export const CENTER_AISLE_WIDTH = 1.24; // Clean, proportional center aisle (~1.25 units clear walking gap)

const BASE_ROW_Z = -4.9; // Row A seat center (riser front edge at -5.38)
const STAGE_FRONT_Z = BASE_ROW_Z - 0.48 - FRONT_WALKWAY_DEPTH; // -7.48 -> 2.10-unit walkway before Row A
const SCREEN_Z = STAGE_FRONT_Z - 1.9; // -9.38 (compact architectural stage depth)
const SCREEN_CENTER_Y = 3.85; // Bottom = 1.465 (~1.1 above stage), Top = 6.235 (~2.2 below ceiling)

export const THEATER_DIMENSIONS = {
  screenZ: SCREEN_Z,
  screenCenterY: SCREEN_CENTER_Y,
  screenWidth: 11.4, // ~76% of 15.0 front wall width (~1.8 dark matte margins on each side)
  screenHeight: 4.77, // Exact 2.39:1 CinemaScope aspect ratio
  screenTarget: [0, SCREEN_CENTER_Y, SCREEN_Z] as [number, number, number],
  overheadCameraPos: [0, 18.5, 1.2] as [number, number, number],
  overheadCameraTarget: [0, 0, -1.1] as [number, number, number],
  overheadFov: 56,
  povFov: 56,
  seatPitchX: SEAT_SPACING_X,
  centerAisleWidth: CENTER_AISLE_WIDTH,
  stageFrontZ: STAGE_FRONT_Z,
  frontWalkwayDepth: FRONT_WALKWAY_DEPTH,
  baseRowZ: BASE_ROW_Z,
  rowPitchZ: ROW_SPACING_Z,
  baseTierY: 0.25,
  tierRiseY: 0.34,
  eyeOffsetY: 1.05,
  eyeOffsetZ: -0.08,
  roomWidth: 15.0,
  roomDepth: 15.8,
  roomHeight: 8.45,
} as const;

const TOTAL_3D_WIDTH =
  (COLS - 1) * THEATER_DIMENSIONS.seatPitchX + THEATER_DIMENSIONS.centerAisleWidth;

const TOTAL_2D_GRID_WIDTH = (COLS - 1) + 0.85; // 0.85-unit logical center aisle gap

/**
 * Computes the 2D grid coordinates for any (rowIndex, colIndex) pair.
 */
export function getSeat2DPosition(rowIndex: number, colIndex: number): Seat2DPosition {
  const aisleGap = colIndex >= LEFT_BLOCK_END ? 0.85 : 0;
  const gridX = colIndex + aisleGap;
  const gridY = rowIndex;
  return {
    rowIndex,
    colIndex,
    gridX,
    gridY,
    normX: gridX / TOTAL_2D_GRID_WIDTH,
    normY: rowIndex / (ROWS.length - 1),
  };
}

/**
 * Computes the exact 3D world floor coordinates [x, y, z] for a seat.
 * Stepped tier elevation y rises from Row A to Row H, and z moves back from the screen.
 */
export function getSeat3DPosition(
  rowIndex: number,
  colIndex: number,
): [number, number, number] {
  const aisleOffset =
    colIndex >= LEFT_BLOCK_END ? THEATER_DIMENSIONS.centerAisleWidth : 0;
  const x = colIndex * THEATER_DIMENSIONS.seatPitchX + aisleOffset - TOTAL_3D_WIDTH / 2;
  const curveZ = 0.009 * x * x;
  const y = THEATER_DIMENSIONS.baseTierY + rowIndex * THEATER_DIMENSIONS.tierRiseY;
  const z = THEATER_DIMENSIONS.baseRowZ + rowIndex * THEATER_DIMENSIONS.rowPitchZ + curveZ;
  return [x, y, z];
}

function buildSeats(): SeatDefinition[] {
  const list: SeatDefinition[] = [];

  for (let rowIndex = 0; rowIndex < ROWS.length; rowIndex++) {
    const row = ROWS[rowIndex];

    for (let colIndex = 0; colIndex < COLS; colIndex++) {
      const col = colIndex + 1;
      const id = `${row}${col}`;
      const block: SeatBlock = col <= LEFT_BLOCK_END ? 'left' : 'right';
      const gridPosition = getSeat2DPosition(rowIndex, colIndex);
      const position = getSeat3DPosition(rowIndex, colIndex);
      const [x, y, z] = position;

      const rotationY = Math.atan2(x, z - THEATER_DIMENSIONS.screenZ) * 0.26;
      const eyePosition: [number, number, number] = [
        x,
        y + THEATER_DIMENSIONS.eyeOffsetY,
        z + THEATER_DIMENSIONS.eyeOffsetZ,
      ];

      list.push({
        id,
        row,
        rowIndex,
        col,
        colIndex,
        block,
        price: MOVIE_METADATA.ticketPrice,
        gridPosition,
        position,
        eyePosition,
        rotationY,
      });
    }
  }

  return list;
}

export const SEATS: SeatDefinition[] = buildSeats();

export const SEAT_BY_ID: Record<string, SeatDefinition> = Object.fromEntries(
  SEATS.map((seat) => [seat.id, seat]),
);

export const SEATS_BY_ROW: Record<string, SeatDefinition[]> = Object.fromEntries(
  ROWS.map((row) => [row, SEATS.filter((s) => s.row === row)]),
);

export function getSeatById(id: string): SeatDefinition | undefined {
  return SEAT_BY_ID[id];
}

export function sortSeatIds(seatIds: string[]): string[] {
  return [...seatIds].sort((a, b) => {
    const sa = SEAT_BY_ID[a];
    const sb = SEAT_BY_ID[b];
    if (!sa || !sb) return a.localeCompare(b);
    if (sa.rowIndex !== sb.rowIndex) return sa.rowIndex - sb.rowIndex;
    return sa.colIndex - sb.colIndex;
  });
}

/**
 * Finds the best contiguous block of `count` free seats on `row` starting at or near `startCol`
 * (1-based column 1..12), keeping seats inside a single 6-seat block (1-6 or 7-12) first.
 */
export function findContiguousBlockInRow(
  row: string,
  startCol: number,
  count: number,
  takenSet: Set<string>,
): string[] | null {
  const rowSeats = SEATS_BY_ROW[row];
  if (!rowSeats || count < 1 || count > 6) return null;

  const clampedStart = Math.max(1, Math.min(COLS, Math.round(startCol)));
  const preferredBlock: SeatBlock = clampedStart <= LEFT_BLOCK_END ? 'left' : 'right';

  const candidates: Array<{ seatIds: string[]; distance: number; sameBlock: boolean }> = [];

  // Search contiguous spans inside left block (cols 1..6) and right block (cols 7..12)
  const ranges: Array<[number, number, SeatBlock]> = [
    [1, LEFT_BLOCK_END, 'left'],
    [LEFT_BLOCK_END + 1, COLS, 'right'],
  ];

  for (const [blockMin, blockMax, blockName] of ranges) {
    for (let sCol = blockMin; sCol <= blockMax - count + 1; sCol++) {
      const slice = rowSeats.slice(sCol - 1, sCol - 1 + count);
      if (slice.some((seat) => takenSet.has(seat.id))) continue;

      candidates.push({
        seatIds: slice.map((s) => s.id),
        distance: Math.abs(sCol - clampedStart),
        sameBlock: blockName === preferredBlock,
      });
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (a.sameBlock !== b.sameBlock) return a.sameBlock ? -1 : 1;
    return a.distance - b.distance;
  });

  return candidates[0].seatIds;
}

/**
 * Finds a contiguous block of `count` free seats anywhere in the hall,
 * searching outward from `preferredRow` and `preferredStartCol`.
 */
export function findNearestAvailableBlock(
  count: number,
  takenSet: Set<string>,
  preferredRow = 'G',
  preferredStartCol = 9,
): string[] {
  const preferredRowIdx = Math.max(0, ROWS.indexOf(preferredRow as (typeof ROWS)[number]));
  const rowIndices = [...Array(ROWS.length).keys()].sort(
    (a, b) => Math.abs(a - preferredRowIdx) - Math.abs(b - preferredRowIdx),
  );

  for (const idx of rowIndices) {
    const match = findContiguousBlockInRow(ROWS[idx], preferredStartCol, count, takenSet);
    if (match) return match;
  }

  return [];
}

/**
 * Computes exact 3D eye coordinates and centers lookTarget directly on the 2.39:1 cinema screen.
 */
export function getCameraPovForSeats(
  selectedSeatIds: string[],
  specificSeatId: string | null = null,
): { eyePosition: [number, number, number]; lookTarget: [number, number, number] } {
  const target: [number, number, number] = [...THEATER_DIMENSIONS.screenTarget];

  if (specificSeatId && SEAT_BY_ID[specificSeatId]) {
    const seat = SEAT_BY_ID[specificSeatId];
    return {
      eyePosition: [...seat.eyePosition],
      lookTarget: target,
    };
  }

  const validSeats = selectedSeatIds
    .map((id) => SEAT_BY_ID[id])
    .filter((s): s is SeatDefinition => Boolean(s));

  if (validSeats.length === 0) {
    const fallback = SEAT_BY_ID['G9'];
    return {
      eyePosition: [...fallback.eyePosition],
      lookTarget: target,
    };
  }

  const sum = validSeats.reduce(
    (acc, seat) => {
      acc[0] += seat.eyePosition[0];
      acc[1] += seat.eyePosition[1];
      acc[2] += seat.eyePosition[2];
      return acc;
    },
    [0, 0, 0],
  );

  return {
    eyePosition: [
      sum[0] / validSeats.length,
      sum[1] / validSeats.length,
      sum[2] / validSeats.length,
    ],
    lookTarget: target,
  };
}
