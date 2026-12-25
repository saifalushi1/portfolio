import { type Field, type MeshData, opennessAt } from './mesh.ts';
import type { ProfilePoint } from '../../pieces/profile.ts';

/** Distance to the solid that a profile makes when it turns about the vertical axis. */
export function turnedField(points: ProfilePoint[]): Field {
  return (x, y, z) => {
    const r = Math.hypot(x, z);
    let nearest = Infinity;
    let inside = false;
    for (let index = 1; index < points.length; index++) {
      const a = points[index - 1]!;
      const b = points[index]!;
      const [dr, dy] = [b.r - a.r, b.y - a.y];
      const lengthSquared = dr * dr + dy * dy;
      if (lengthSquared === 0) continue;
      const t = Math.min(Math.max(((r - a.r) * dr + (y - a.y) * dy) / lengthSquared, 0), 1);
      nearest = Math.min(nearest, (r - a.r - dr * t) ** 2 + (y - a.y - dy * t) ** 2);
      if (a.y > y !== b.y > y && r < a.r + ((y - a.y) / dy) * dr) inside = !inside;
    }
    return inside ? -Math.sqrt(nearest) : Math.sqrt(nearest);
  };
}

/** Turns a profile about the vertical axis. */
export function turn(points: ProfilePoint[], segments: number, field = turnedField(points)): MeshData {
  const row = segments + 1;
  const count = points.length * row;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const openness = new Float32Array(count);
  const indices: number[] = [];

  for (const [level, { r, y, normalR, normalY }] of points.entries()) {
    const open = opennessAt(field, r, y, 0, normalR, normalY, 0);
    for (let segment = 0; segment <= segments; segment++) {
      const angle = (segment / segments) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const point = level * row + segment;
      positions.set([r * cos, y, r * sin], point * 3);
      normals.set([normalR * cos, normalY, normalR * sin], point * 3);
      openness[point] = open;

      const above = points[level + 1];
      if (segment === segments || !above || (above.r === r && above.y === y)) continue;
      if (r > 0) indices.push(point, point + row, point + 1);
      if (above.r > 0) indices.push(point + 1, point + row, point + row + 1);
    }
  }
  return { positions, normals, openness, indices: Uint32Array.from(indices) };
}
