import type { PieceSymbol } from 'chess.js';
import { Profile } from './profile.ts';

/**
 * Staunton proportions. One unit is the width of a square, which a king's foot fills to three
 * quarters. The flat board draws the same outlines.
 */
export const FELT = 0.014;

/** The heavy foot that all pieces share: plinth, quarter round and a narrow step. */
const foot = (radius: number) =>
  new Profile(0, FELT)
    .line(radius - 0.018, FELT)
    .line(radius, FELT + 0.016)
    .line(radius, 0.074)
    .curve(radius, 0.112, radius - 0.022, 0.138, radius - 0.058, 0.142)
    .line(radius - 0.058, 0.158)
    .line(radius - 0.066, 0.158);

export const turnedPieces = {
  p: foot(0.285)
    .curve(0.175, 0.17, 0.098, 0.27, 0.082, 0.475)
    .line(0.098, 0.488)
    .line(0.15, 0.494)
    .bead(0.15, 0.526, 0.5)
    .line(0.092, 0.538)
    .curve(0.082, 0.545, 0.079, 0.552, 0.08, 0.562)
    .curve(0.178, 0.615, 0.172, 0.812, 0, 0.812),
  r: foot(0.335)
    .curve(0.222, 0.17, 0.176, 0.3, 0.168, 0.56)
    .line(0.186, 0.572)
    .bead(0.186, 0.606, 0.5)
    .line(0.176, 0.616)
    .curve(0.176, 0.65, 0.19, 0.678, 0.222, 0.69)
    .line(0.2, 0.71)
    .line(0, 0.71),
  n: foot(0.335)
    .curve(0.262, 0.17, 0.244, 0.19, 0.24, 0.222)
    .line(0.252, 0.23)
    .bead(0.252, 0.262, 0.5)
    .line(0.236, 0.27)
    // Slightly domed: a flat top would mirror a whole lamp.
    .curve(0.19, 0.296, 0.1, 0.312, 0, 0.312),
  b: foot(0.315)
    .curve(0.19, 0.17, 0.106, 0.31, 0.088, 0.625)
    .line(0.106, 0.64)
    .line(0.17, 0.648)
    .bead(0.17, 0.682, 0.5)
    .line(0.12, 0.694)
    .bead(0.12, 0.728, 0.55)
    .line(0.084, 0.738)
    .line(0, 0.738),
  q: foot(0.355)
    .curve(0.225, 0.172, 0.124, 0.38, 0.104, 0.84)
    .line(0.124, 0.857)
    .line(0.196, 0.866)
    .bead(0.196, 0.902, 0.5)
    .line(0.142, 0.914)
    .bead(0.142, 0.95, 0.55)
    .line(0.108, 0.96)
    .line(0, 0.96),
  k: foot(0.375)
    .curve(0.24, 0.172, 0.136, 0.4, 0.116, 0.955)
    .line(0.138, 0.973)
    .line(0.214, 0.983)
    .bead(0.214, 1.021, 0.5)
    .line(0.158, 1.034)
    .bead(0.158, 1.072, 0.55)
    .line(0.122, 1.082)
    .curve(0.126, 1.19, 0.196, 1.3, 0.222, 1.392)
    .line(0.23, 1.398)
    .bead(0.228, 1.434, 0.5)
    .line(0.204, 1.438)
    .curve(0.19, 1.492, 0.105, 1.505, 0.052, 1.52)
    .line(0.052, 1.53)
    .bead(0.046, 1.556, 0.55)
    .line(0.034, 1.56)
    .curve(0.094, 1.6, 0.052, 1.665, 0, 1.73),
} satisfies Record<PieceSymbol, Profile>;

/** Heads that are turned first and then cut. They stand on the turned pieces above. */
export const ROOK_RIM = { top: 0.93, floor: 0.835, slots: 6 };
export const rookHead = new Profile(0, 0.69)
  .line(0.226, 0.69)
  .line(0.236, 0.7)
  .line(0.236, ROOK_RIM.top - 0.012)
  .line(0.226, ROOK_RIM.top)
  .line(0.172, ROOK_RIM.top)
  .line(0.164, ROOK_RIM.top - 0.01)
  .line(0.16, 0.8)
  .line(0, 0.79);

export const bishopHead = new Profile(0, 0.73)
  .line(0.082, 0.73)
  .curve(0.1, 0.752, 0.15, 0.782, 0.152, 0.866)
  .curve(0.152, 0.95, 0.075, 1.03, 0.032, 1.078)
  .line(0.026, 1.086)
  .curve(0.06, 1.1, 0.055, 1.158, 0, 1.158);

export const QUEEN_RIM = { top: 1.246, scoops: 9 };
export const queenHead = new Profile(0, 0.952)
  .line(0.106, 0.952)
  .curve(0.108, 1.05, 0.17, 1.13, 0.226, QUEEN_RIM.top - 0.012)
  .line(0.224, QUEEN_RIM.top)
  .line(0.19, QUEEN_RIM.top - 0.004)
  .curve(0.18, 1.21, 0.165, 1.2, 0.15, 1.2)
  .curve(0.135, 1.262, 0.09, 1.288, 0.04, 1.3)
  .line(0.034, 1.308)
  .curve(0.076, 1.326, 0.072, 1.404, 0, 1.404);

/**
 * The knight from the side, facing right, as corner points and smooth points. It starts at the front
 * of the chest and runs over the head and down the mane.
 */
export type OutlinePoint = [x: number, y: number, corner?: boolean];
export const knightOutline: OutlinePoint[] = [
  [0.21, 0.255, true],
  [0.23, 0.33],
  [0.222, 0.42],
  [0.178, 0.515],
  [0.114, 0.595],
  [0.084, 0.655],
  [0.108, 0.69],
  [0.172, 0.674],
  [0.234, 0.638],
  [0.278, 0.604],
  [0.318, 0.6],
  [0.35, 0.624],
  [0.374, 0.674],
  [0.366, 0.735],
  [0.324, 0.816],
  [0.278, 0.904],
  [0.228, 0.986],
  [0.176, 1.048],
  [0.134, 1.088],
  [0.118, 1.132],
  [0.1, 1.206, true],
  [0.044, 1.13],
  [-0.002, 1.1],
  [-0.085, 1.062],
  [-0.168, 0.982],
  [-0.228, 0.872],
  [-0.258, 0.742],
  [-0.258, 0.604],
  [-0.238, 0.474],
  [-0.226, 0.36],
  [-0.23, 0.255, true],
];
/** Where the mane starts and ends in the outline. */
export const MANE = { first: 21, last: 30 };

/** Rounds the outline with a spline that passes through every point. */
export function smoothOutline(points: OutlinePoint[], perSpan: number): [number, number][] {
  const result: [number, number][] = [];
  for (let index = 0; index < points.length - 1; index++) {
    const p1 = points[index]!;
    const p2 = points[index + 1]!;
    const p0 = p1[2] ? p1 : (points[index - 1] ?? p1);
    const p3 = p2[2] ? p2 : (points[index + 2] ?? p2);
    for (let step = 0; step < perSpan; step++) {
      const t = step / perSpan;
      const at = (axis: 0 | 1) =>
        p1[axis] +
        0.5 *
          t *
          (p2[axis] -
            p0[axis] +
            t *
              (2 * p0[axis] -
                5 * p1[axis] +
                4 * p2[axis] -
                p3[axis] +
                t * (3 * (p1[axis] - p2[axis]) + p3[axis] - p0[axis])));
      result.push([at(0), at(1)]);
    }
  }
  const last = points.at(-1)!;
  result.push([last[0], last[1]]);
  return result;
}
