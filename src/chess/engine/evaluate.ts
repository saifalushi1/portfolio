import {
  ALL_DIRECTIONS,
  BISHOP,
  DIAGONALS,
  KING,
  KNIGHT,
  KNIGHT_STEPS,
  PAWN,
  type Position,
  QUEEN,
  ROOK,
  STRAIGHTS,
  WHITE,
  sideOf,
  typeOf,
} from './position.ts';

/** Values in hundredths of a pawn, indexed by piece type. */
export const PIECE_VALUES = [0, 100, 320, 335, 500, 950, 0];
const ENDGAME_VALUES = [0, 125, 300, 330, 540, 980, 0];

/** How much each piece keeps the game in its middle phase. The full set adds up to 24. */
const PHASE_WEIGHTS = [0, 0, 1, 1, 2, 4, 0];
const FULL_PHASE = 24;

/** Files a to d from rank 8 down to rank 1, seen from White. The other half of the board mirrors them. */
const halfBoard = (rows: number[][]) => rows.flat();
const SQUARE_VALUES: Record<number, number[]> = {
  [PAWN]: halfBoard([
    [0, 0, 0, 0],
    [50, 50, 50, 50],
    [10, 14, 22, 32],
    [4, 6, 12, 26],
    [0, 0, 6, 24],
    [4, -2, -4, 4],
    [4, 8, 6, -22],
    [0, 0, 0, 0],
  ]),
  [KNIGHT]: halfBoard([
    [-50, -36, -28, -26],
    [-34, -16, 2, 6],
    [-22, 6, 18, 24],
    [-18, 6, 20, 26],
    [-20, 2, 16, 22],
    [-24, 4, 12, 14],
    [-34, -18, 0, 6],
    [-52, -34, -28, -24],
  ]),
  [BISHOP]: halfBoard([
    [-18, -10, -10, -10],
    [-10, 0, 2, 2],
    [-8, 4, 8, 12],
    [-6, 8, 10, 16],
    [-6, 6, 14, 16],
    [-4, 12, 10, 10],
    [-6, 14, 4, 6],
    [-18, -10, -14, -10],
  ]),
  [ROOK]: halfBoard([
    [4, 6, 8, 10],
    [12, 16, 18, 18],
    [-4, 0, 2, 4],
    [-6, 0, 0, 2],
    [-8, -2, 0, 2],
    [-8, -2, 0, 2],
    [-10, -2, 0, 2],
    [-6, -2, 6, 10],
  ]),
  [QUEEN]: halfBoard([
    [-16, -8, -4, -2],
    [-10, -8, 2, 2],
    [-6, 0, 6, 8],
    [-4, 0, 6, 8],
    [-4, 2, 6, 8],
    [-6, 4, 6, 4],
    [-10, 0, 6, 2],
    [-16, -10, -8, 2],
  ]),
  [KING]: halfBoard([
    [-50, -60, -65, -70],
    [-50, -60, -65, -70],
    [-45, -55, -60, -65],
    [-40, -50, -55, -60],
    [-30, -35, -40, -50],
    [-15, -20, -28, -35],
    [12, 10, -10, -20],
    [20, 34, 12, -6],
  ]),
};
const KING_ENDGAME = halfBoard([
  [-50, -30, -20, -15],
  [-25, -8, 4, 10],
  [-15, 8, 20, 26],
  [-15, 8, 24, 32],
  [-18, 4, 20, 30],
  [-20, 0, 12, 18],
  [-30, -10, 2, 6],
  [-50, -32, -22, -20],
]);
/** Reward for a passed pawn by the number of ranks it has advanced. */
const PASSED_PAWN = [0, 5, 10, 20, 40, 70, 110, 0];

/** One lookup per piece and square, so that the evaluation only adds numbers. */
const buildTable = (endgame: boolean) => {
  const table = new Int16Array(16 * 128);
  for (let type = PAWN; type <= KING; type++) {
    const squares = endgame && type === KING ? KING_ENDGAME : SQUARE_VALUES[type]!;
    const scale = endgame && type !== KING ? 0.6 : 1;
    const value = (endgame ? ENDGAME_VALUES : PIECE_VALUES)[type]!;
    for (let square = 0; square < 128; square++) {
      if (square & 0x88) continue;
      const file = Math.min(square & 7, 7 - (square & 7));
      const rank = square >> 4;
      table[type * 128 + square] = value + squares[(7 - rank) * 4 + file]! * scale;
      table[(type | 8) * 128 + square] = value + squares[rank * 4 + file]! * scale;
    }
  }
  return table;
};
const middleTable = buildTable(false);
const endTable = buildTable(true);

const centreDistance = (square: number) => {
  const file = square & 7;
  const rank = square >> 4;
  return Math.max(3 - file, file - 4) + Math.max(3 - rank, rank - 4);
};
const distance = (a: number, b: number) => Math.abs((a & 7) - (b & 7)) + Math.abs((a >> 4) - (b >> 4));

const mobility = (squares: Uint8Array, from: number, steps: number[]) => {
  let count = 0;
  for (const step of steps) {
    let to = from + step;
    while (!(to & 0x88) && squares[to] === 0) {
      count += 1;
      to += step;
    }
  }
  return count;
};

const pawnCounts = new Uint8Array(20);
const rearmostWhite = new Int8Array(10);
const rearmostBlack = new Int8Array(10);
const pawnSquares = new Uint8Array(16);
const material = new Int32Array(2);
const minors = new Uint8Array(2);
const bishops = new Uint8Array(2);

/** The value of a quiet position for the side to move, in hundredths of a pawn. */
export function evaluate({ squares, kings, side }: Position): number {
  let middle = 0;
  let end = 0;
  let phase = 0;
  let pawnTotal = 0;
  // Files are stored one to the right, so that the neighbours of the edge files exist.
  pawnCounts.fill(0);
  rearmostWhite.fill(9);
  rearmostBlack.fill(-1);
  material.fill(0);
  minors.fill(0);
  bishops.fill(0);

  for (let square = 0; square < 120; square++) {
    if (square & 0x88) {
      square += 7;
      continue;
    }
    const piece = squares[square]!;
    if (piece === 0) continue;
    const type = typeOf(piece);
    const owner = sideOf(piece);
    const sign = owner === WHITE ? 1 : -1;
    middle += sign * middleTable[piece * 128 + square]!;
    end += sign * endTable[piece * 128 + square]!;
    phase += PHASE_WEIGHTS[type]!;
    material[owner]! += PIECE_VALUES[type]!;

    if (type === PAWN) {
      const file = (square & 7) + 1;
      const rank = square >> 4;
      pawnCounts[owner * 10 + file]! += 1;
      if (owner === WHITE) rearmostWhite[file] = Math.min(rearmostWhite[file]!, rank);
      else rearmostBlack[file] = Math.max(rearmostBlack[file]!, rank);
      pawnSquares[pawnTotal++] = square;
    } else if (type === KNIGHT) {
      minors[owner]! += 1;
      let reach = -4;
      for (const step of KNIGHT_STEPS) if (!((square + step) & 0x88) && !squares[square + step]) reach += 1;
      middle += sign * reach * 4;
      end += sign * reach * 3;
    } else if (type === BISHOP) {
      minors[owner]! += 1;
      bishops[owner]! += 1;
      const reach = mobility(squares, square, DIAGONALS) - 5;
      middle += sign * reach * 4;
      end += sign * reach * 4;
    } else if (type === ROOK) {
      const reach = mobility(squares, square, STRAIGHTS) - 6;
      middle += sign * reach * 2;
      end += sign * reach * 4;
    } else if (type === QUEEN) {
      const reach = mobility(squares, square, ALL_DIRECTIONS) - 12;
      middle += sign * reach;
      end += sign * reach * 2;
    }
  }

  // Neither side can force mate with at most one knight or bishop each.
  if (pawnTotal === 0 && phase <= 2 && material[0]! < 400 && material[1]! < 400) return 0;

  for (let index = 0; index < pawnTotal; index++) {
    const square = pawnSquares[index]!;
    const owner = sideOf(squares[square]!);
    const sign = owner === WHITE ? 1 : -1;
    const file = (square & 7) + 1;
    const rank = square >> 4;
    if (!pawnCounts[owner * 10 + file - 1] && !pawnCounts[owner * 10 + file + 1]) {
      middle -= sign * 12;
      end -= sign * 14;
    }
    if (pawnCounts[owner * 10 + file]! > 1) {
      middle -= sign * 6;
      end -= sign * 12;
    }
    const passed =
      owner === WHITE
        ? rearmostBlack[file - 1]! <= rank && rearmostBlack[file]! <= rank && rearmostBlack[file + 1]! <= rank
        : rearmostWhite[file - 1]! >= rank && rearmostWhite[file]! >= rank && rearmostWhite[file + 1]! >= rank;
    if (passed) {
      const reward = PASSED_PAWN[owner === WHITE ? rank : 7 - rank]!;
      middle += sign * reward * 0.5;
      end += sign * reward;
    }
  }

  for (const owner of [0, 1]) {
    const sign = owner === WHITE ? 1 : -1;
    const king = kings[owner]!;
    if (bishops[owner]! > 1) {
      middle += sign * 25;
      end += sign * 40;
    }
    // Open files next to the king invite rooks and queens.
    for (let file = king & 7; file <= (king & 7) + 2; file++) {
      if (file > 0 && file < 9 && !pawnCounts[owner * 10 + file]) middle -= sign * 16;
    }
    // With a won ending, drive the bare king to the edge and bring the own king closer.
    const lead = material[owner]! - material[owner ^ 1]!;
    if (lead > 350 && material[owner ^ 1]! < 400) {
      end += sign * (centreDistance(kings[owner ^ 1]!) * 14 + (14 - distance(kings[0]!, kings[1]!)) * 6);
    }
  }

  const weight = Math.min(phase, FULL_PHASE);
  const score = (middle * weight + end * (FULL_PHASE - weight)) / FULL_PHASE;
  return Math.round(side === WHITE ? score : -score) + 8;
}
