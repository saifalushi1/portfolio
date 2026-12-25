import type { PieceSymbol } from 'chess.js';
import { QUEEN_RIM, ROOK_RIM, bishopHead, queenHead, rookHead, turnedPieces } from '../../pieces/outlines.ts';
import type { Profile } from '../../pieces/profile.ts';
import { type Bounds, carve, cut } from './carved.ts';
import { knightField } from './knight.ts';
import { type Field, type MeshData, join } from './mesh.ts';
import { turn, turnedField } from './turned.ts';

export interface Detail {
  /** Flat sides around a turned piece. */
  segments: number;
  /** Size of the grid that carved parts are cut from. */
  cell: number;
}

const headBounds = (radius: number, bottom: number, top: number, cell: number): Bounds => ({
  from: [-radius - cell * 2, bottom - cell * 2, -radius - cell * 2],
  to: [radius + cell * 2, top + cell * 2, radius + cell * 2],
});

/** Folds the surroundings of the axis into one wedge, so that a single cut appears `count` times. */
const wedge = (x: number, z: number, count: number): [along: number, across: number] => {
  const step = (Math.PI * 2) / count;
  const angle = Math.atan2(z, x);
  const folded = angle - step * Math.round(angle / step);
  const r = Math.hypot(x, z);
  return [r * Math.cos(folded), r * Math.sin(folded)];
};

/** How much is sanded off the outer edges of a turned head. */
const EDGE = 0.006;

const cutHead = (profile: Profile, tool: Field, rounding: number): Field => {
  const head = turnedField(profile.points);
  return (x, y, z) => cut(head(x, y, z) - EDGE, tool(x, y, z), rounding);
};

export const heads: Record<'r' | 'b' | 'q' | 'n', { field: () => Field; bounds: (cell: number) => Bounds }> = {
  r: {
    field: () =>
      cutHead(
        rookHead,
        (x, y, z) => {
          const [along, across] = wedge(x, z, ROOK_RIM.slots);
          return Math.max(Math.abs(across) - 0.04, ROOK_RIM.floor - y, 0.1 - along);
        },
        0.018,
      ),
    bounds: (cell) => headBounds(0.245, 0.69, ROOK_RIM.top, cell),
  },
  b: {
    field: () =>
      cutHead(
        bishopHead,
        (x, y) => {
          // The slot of the mitre runs down and inwards from the upper right.
          const [cos, sin] = [Math.cos(0.95), Math.sin(0.95)];
          const across = (x - 0.075) * -sin + (y - 0.965) * cos;
          const along = (x - 0.075) * cos + (y - 0.965) * sin;
          return Math.max(Math.abs(across) - 0.0135, -0.085 - along);
        },
        0.01,
      ),
    bounds: (cell) => headBounds(0.165, 0.73, 1.17, cell),
  },
  q: {
    field: () =>
      cutHead(
        queenHead,
        (x, y, z) => {
          const [along, across] = wedge(x, z, QUEEN_RIM.scoops);
          return Math.max(Math.hypot(across, y - QUEEN_RIM.top - 0.012) - 0.054, 0.15 - along);
        },
        0.014,
      ),
    bounds: (cell) => headBounds(0.24, 0.952, 1.415, cell),
  },
  n: {
    field: knightField,
    bounds: () => ({ from: [-0.29, 0.25, -0.24], to: [0.38, 1.24, 0.24] }),
  },
};

export function buildPiece(type: PieceSymbol, { segments, cell }: Detail): MeshData {
  const body = turn(turnedPieces[type].points, segments);
  if (type === 'p' || type === 'k') return body;
  const { field, bounds } = heads[type];
  return join([body, carve(field(), bounds(cell), cell)]);
}
