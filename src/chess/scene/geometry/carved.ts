import { type Field, type MeshData, opennessAt } from './mesh.ts';

export interface Bounds {
  from: [number, number, number];
  to: [number, number, number];
}

/** The part that two shapes share, with its new edge rounded to a radius. */
export const intersect = (a: number, b: number, radius: number): number =>
  Math.min(Math.max(a, b) + radius, 0) + Math.hypot(Math.max(a + radius, 0), Math.max(b + radius, 0)) - radius;

/** Cuts `tool` out of `body` and rounds the edge, as sanding would. */
export const cut = (body: number, tool: number, radius: number): number => intersect(body, -tool, radius);

/** Joins two shapes with a fillet. */
export const blend = (a: number, b: number, fillet: number): number => {
  const overlap = Math.max(fillet - Math.abs(a - b), 0) / fillet;
  return Math.min(a, b) - overlap * overlap * fillet * 0.25;
};

/**
 * Turns a field into triangles: every grid cell that the surface crosses gets one point, and
 * neighbouring points are connected ("surface nets"). The points are then pulled onto the surface.
 * Both the field and the bounds must be the same on either side of z = 0, which halves the work.
 */
export function carve(field: Field, { from, to }: Bounds, cell: number): MeshData {
  const steps = (axis: 0 | 1 | 2) => Math.ceil((to[axis] - from[axis]) / cell) + 1;
  const width = steps(0);
  const height = steps(1);
  const depth = 2 * Math.ceil(to[2] / cell) + 1;
  const layer = width * height;
  const values = new Float32Array(layer * depth);
  const x = (i: number) => from[0] + i * cell;
  const y = (j: number) => from[1] + j * cell;
  const z = (k: number) => (k - (depth - 1) / 2) * cell;
  // Most blocks of the grid lie clear of the surface. One look at their middle settles all of them.
  const block = 4;
  const clear = cell * block * 1.6;
  const half = depth >> 1;
  for (let k0 = half; k0 < depth; k0 += block) {
    for (let j0 = 0; j0 < height; j0 += block) {
      for (let i0 = 0; i0 < width; i0 += block) {
        const middle = field(x(i0 + 1.5), y(j0 + 1.5), z(k0 + 1.5));
        const known = Math.abs(middle) > clear;
        for (let k = k0; k < Math.min(k0 + block, depth); k++) {
          for (let j = j0; j < Math.min(j0 + block, height); j++) {
            for (let i = i0; i < Math.min(i0 + block, width); i++) {
              values[i + j * width + k * layer] = known ? middle : field(x(i), y(j), z(k));
            }
          }
        }
      }
    }
  }

  for (let k = 0; k < half; k++) values.copyWithin(k * layer, (depth - 1 - k) * layer, (depth - k) * layer);

  const corners = [0, 1, width, width + 1, layer, layer + 1, layer + width, layer + width + 1];
  const pointOf = new Int32Array(values.length).fill(-1);
  const positions: number[] = [];
  const normals: number[] = [];
  const openness: number[] = [];

  const addPoint = (i: number, j: number, k: number, start: number) => {
    let [sumX, sumY, sumZ, crossings] = [0, 0, 0, 0];
    for (let a = 0; a < 8; a++) {
      for (const bit of [1, 2, 4]) {
        if (a & bit) continue;
        const valueA = values[start + corners[a]!]!;
        const valueB = values[start + corners[a | bit]!]!;
        if (valueA < 0 === valueB < 0) continue;
        const t = valueA / (valueA - valueB);
        sumX += (a & 1) + (bit === 1 ? t : 0);
        sumY += ((a >> 1) & 1) + (bit === 2 ? t : 0);
        sumZ += (a >> 2) + (bit === 4 ? t : 0);
        crossings += 1;
      }
    }
    let px = x(i + sumX / crossings);
    let py = y(j + sumY / crossings);
    let pz = z(k + sumZ / crossings);
    const reach = cell * 0.35;
    let [nx, ny, nz] = [0, 1, 0];
    for (let pass = 0; pass < 2; pass++) {
      // Four looks at the corners of a tetrahedron give the slope in all three directions.
      const a = field(px + reach, py + reach, pz + reach);
      const b = field(px + reach, py - reach, pz - reach);
      const c = field(px - reach, py + reach, pz - reach);
      const d = field(px - reach, py - reach, pz + reach);
      nx = a + b - c - d;
      ny = a - b + c - d;
      nz = a - b - c + d;
      const slope = Math.hypot(nx, ny, nz) || 1;
      nx /= slope;
      ny /= slope;
      nz /= slope;
      if (pass === 1) break;
      const off = (field(px, py, pz) * 4 * reach) / slope;
      const pull = Math.min(Math.max(off, -cell * 0.5), cell * 0.5);
      px -= nx * pull;
      py -= ny * pull;
      pz -= nz * pull;
    }
    pointOf[start] = openness.length;
    positions.push(px, py, pz);
    normals.push(nx, ny, nz);
    openness.push(opennessAt(field, px, py, pz, nx, ny, nz));
  };

  const mirrorPoint = (point: number, start: number) => {
    pointOf[start] = openness.length;
    positions.push(positions[point * 3]!, positions[point * 3 + 1]!, -positions[point * 3 + 2]!);
    normals.push(normals[point * 3]!, normals[point * 3 + 1]!, -normals[point * 3 + 2]!);
    openness.push(openness[point]!);
  };

  for (let k = depth - 2; k >= 0; k--) {
    const opposite = depth - 2 - k;
    for (let j = 0; j < height - 1; j++) {
      for (let i = 0; i < width - 1; i++) {
        const start = i + j * width + k * layer;
        if (k < opposite) {
          const point = pointOf[i + j * width + opposite * layer]!;
          if (point >= 0) mirrorPoint(point, start);
          continue;
        }
        const inside = corners.reduce((count, corner) => count + (values[start + corner]! < 0 ? 1 : 0), 0);
        if (inside > 0 && inside < 8) addPoint(i, j, k, start);
      }
    }
  }

  const indices: number[] = [];
  const strides = [1, width, layer];
  for (let k = 1; k < depth - 1; k++) {
    for (let j = 1; j < height - 1; j++) {
      for (let i = 1; i < width - 1; i++) {
        const start = i + j * width + k * layer;
        const startsInside = values[start]! < 0;
        for (let axis = 0; axis < 3; axis++) {
          if (values[start + strides[axis]!]! < 0 === startsInside) continue;
          const u = strides[(axis + 1) % 3]!;
          const v = strides[(axis + 2) % 3]!;
          const a = pointOf[start]!;
          const b = pointOf[start - u]!;
          const c = pointOf[start - u - v]!;
          const d = pointOf[start - v]!;
          if (startsInside) indices.push(a, b, c, a, c, d);
          else indices.push(a, c, b, a, d, c);
        }
      }
    }
  }
  return {
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    openness: Float32Array.from(openness),
    indices: Uint32Array.from(indices),
  };
}
