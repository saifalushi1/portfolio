import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { ProfilePoint } from '../pieces/profile.ts';

/**
 * Four mouldings around a rectangle that meet in mitred corners. The section runs outwards and down,
 * and its `r` is measured from the edge of the rectangle. The grain of each runs along its own length.
 */
export function mouldingGeometry(section: ProfilePoint[], halfWidth: number, halfDepth: number): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const grain: number[] = [];
  const indices: number[] = [];
  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2;
    const [cos, sin] = [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))];
    const [halfOut, halfAlong] = side % 2 === 0 ? [halfWidth, halfDepth] : [halfDepth, halfWidth];
    for (const [index, { r, y, normalR, normalY }] of section.entries()) {
      const first = positions.length / 3;
      const out = halfOut + r;
      for (const along of [-halfAlong - r, halfAlong + r]) {
        positions.push(out * cos - along * sin, y, out * sin + along * cos);
        // The section runs downwards, so its normals point into the wood.
        normals.push(-normalR * cos, -normalY, -normalR * sin);
        grain.push(out + side * 3.7, along + side * 11, y);
      }
      if (index < section.length - 1) {
        indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('grain', new Float32BufferAttribute(grain, 3));
  geometry.setIndex(indices);
  return geometry;
}
