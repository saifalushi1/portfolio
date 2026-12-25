import { MANE, knightOutline, smoothOutline } from '../../pieces/outlines.ts';
import { blend, cut, intersect } from './carved.ts';
import type { Field } from './mesh.ts';

const PER_SPAN = 6;
const CELL = 0.008;
const FROM_X = -0.36;
const FROM_Y = 0.16;
const COLUMNS = 104;
const ROWS = 140;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Reads a value between the points of a grid over the side view. */
const reader = (grid: Float32Array) => (x: number, y: number) => {
  const column = clamp((x - FROM_X) / CELL, 0, COLUMNS - 1.001);
  const row = clamp((y - FROM_Y) / CELL, 0, ROWS - 1.001);
  const start = Math.floor(row) * COLUMNS + Math.floor(column);
  const [tx, ty] = [column % 1, row % 1];
  return mix(
    mix(grid[start]!, grid[start + 1]!, tx),
    mix(grid[start + COLUMNS]!, grid[start + COLUMNS + 1]!, tx),
    ty,
  );
};

/** The side view never changes with depth, so its distances are worked out once. */
function readSideView() {
  const outline = smoothOutline(knightOutline, PER_SPAN);
  const silhouette = new Float32Array(COLUMNS * ROWS);
  const maneDistance = new Float32Array(COLUMNS * ROWS);
  const manePosition = new Float32Array(COLUMNS * ROWS);
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const [x, y] = [FROM_X + column * CELL, FROM_Y + row * CELL];
      let nearest = Infinity;
      let nearestMane = Infinity;
      let along = 0;
      let position = 0;
      let inside = false;
      for (let index = 0; index < outline.length; index++) {
        const [ax, ay] = outline[index]!;
        const [bx, by] = outline[(index + 1) % outline.length]!;
        const length = Math.hypot(bx - ax, by - ay);
        const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (length * length), 0, 1);
        const away = Math.hypot(x - mix(ax, bx, t), y - mix(ay, by, t));
        nearest = Math.min(nearest, away);
        if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
        if (index >= MANE.first * PER_SPAN && index < MANE.last * PER_SPAN) {
          if (away < nearestMane) {
            nearestMane = away;
            position = along + length * t;
          }
          along += length;
        }
      }
      const cell = row * COLUMNS + column;
      silhouette[cell] = inside ? -nearest : nearest;
      maneDistance[cell] = nearestMane;
      manePosition[cell] = position;
    }
  }
  return { silhouette: reader(silhouette), maneDistance: reader(maneDistance), manePosition: reader(manePosition) };
}

/** An egg shape turned by `angle` in the side view. Close enough to a distance for shapes this round. */
const egg = (
  [x, y, z]: [number, number, number],
  [cx, cy, cz]: [number, number, number],
  [rx, ry, rz]: [number, number, number],
  angle = 0,
) => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [dx, dy] = [x - cx, y - cy];
  const scaled = Math.hypot((dx * cos + dy * sin) / rx, (dy * cos - dx * sin) / ry, (z - cz) / rz);
  return (scaled - 1) * Math.min(rx, ry, rz);
};

/** Distance to a rod from a to b whose radius runs from ra to rb. */
const rod = (
  [x, y, z]: [number, number, number],
  [ax, ay, az]: [number, number, number],
  [bx, by, bz]: [number, number, number],
  ra: number,
  rb: number,
) => {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - mix(ra, rb, t);
};

/**
 * The knight's head and neck: the side view given a rounded thickness, then worked like a carver
 * would, with cheeks, brow, eyes, nostrils, mouth, ears and a mane cut in locks.
 */
export function knightField(): Field {
  const { silhouette, maneDistance, manePosition } = readSideView();

  return (x, y, signedZ) => {
    // Both sides are the same.
    const z = Math.abs(signedZ);
    const point: [number, number, number] = [x, y, z];
    const side = silhouette(x, y);

    // Wide at the shoulders, narrow at the poll and the muzzle.
    const neck = mix(0.2, 0.112, smooth(0.27, 0.8, y)) * mix(1, 0.78, smooth(0.85, 1.12, y));
    const muzzle = mix(1, 0.6, smooth(0.13, 0.31, x) * smooth(0.55, 0.62, y));
    const half = neck * muzzle;
    let body = intersect(side, z - half, Math.min(half * 0.98, mix(0.185, 0.115, smooth(0.35, 0.75, y))));

    // Mane: a raised band along the crest, cut into locks that sweep down from it.
    const fromCrest = maneDistance(x, y);
    const along = manePosition(x, y);
    // Locks of uneven width and depth: evenly spaced ones look like the plates of a shell.
    const phase = along * 7.4 + 0.3 * Math.sin(along * 13.1 + 0.6) - fromCrest * 5.2;
    const lock = Math.abs((((phase % 1) + 1) % 1) - 0.5) * 2;
    const depth = 0.0085 + 0.0035 * Math.sin(Math.floor(phase) * 2.4);
    const width = 0.128 - 0.03 * lock * lock;
    const band = 1 - smooth(width - 0.026, width, fromCrest);
    const groove = smooth(0.5, 1, lock);
    body -= band * smooth(0.27, 0.33, y) * (0.016 - depth * groove);
    // The parting on top of the crest.
    body += 0.012 * (1 - smooth(0, 0.016, z)) * band;

    // Cheek, the bone above the eye and the end of the nose.
    body = blend(body, egg(point, [0.128, 0.785, 0.034], [0.084, 0.112, 0.076], 0.35), 0.022);
    body = blend(body, rod(point, [0.13, 1.01, 0.062], [0.216, 0.93, 0.058], 0.024, 0.014), 0.03);
    body = blend(body, egg(point, [0.326, 0.696, 0.026], [0.044, 0.066, 0.046], 0.35), 0.04);

    // The flat between cheek and nose.
    body = cut(body, egg(point, [0.232, 0.806, 0.106], [0.034, 0.1, 0.042], 0.42), 0.04);

    // Ears, open to the front.
    body = blend(body, rod(point, [0.052, 1.06, 0.05], [0.101, 1.203, 0.064], 0.039, 0.007), 0.024);
    body = cut(body, rod(point, [0.102, 1.09, 0.062], [0.118, 1.17, 0.069], 0.015, 0.005), 0.012);

    // Eye: a socket with the ball set into it.
    body = cut(body, egg(point, [0.192, 0.93, 0.1], [0.044, 0.029, 0.034], -0.85), 0.014);
    body = blend(body, egg(point, [0.19, 0.93, 0.066], [0.03, 0.022, 0.026], -0.85), 0.003);

    // Nostril and mouth.
    body = cut(body, egg(point, [0.344, 0.708, 0.07], [0.015, 0.024, 0.034], -0.35), 0.012);
    body = cut(body, rod(point, [0.378, 0.636, 0.05], [0.25, 0.684, 0.08], 0.012, 0.008), 0.01);

    // The hollow behind the jaw and the line from it down to the shoulder.
    body = cut(body, rod(point, [0.03, 0.72, 0.146], [0.1, 0.645, 0.13], 0.022, 0.02), 0.06);
    body = cut(body, rod(point, [0.0, 0.62, 0.178], [0.13, 0.34, 0.215], 0.016, 0.014), 0.07);

    return Math.max(body, 0.26 - y);
  };
}
