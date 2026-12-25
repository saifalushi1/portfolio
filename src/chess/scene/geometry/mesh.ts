/** Triangles as plain arrays, so that a worker can hand them over without copying. */
export interface MeshData {
  positions: Float32Array<ArrayBuffer>;
  normals: Float32Array<ArrayBuffer>;
  /** How much of the surroundings each point sees, from 0 in a deep corner to 1 in the open. */
  openness: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
}

/** Distance to a surface: negative inside, positive outside. */
export type Field = (x: number, y: number, z: number) => number;

export function join(meshes: MeshData[]): MeshData {
  const points = meshes.reduce((sum, mesh) => sum + mesh.openness.length, 0);
  const corners = meshes.reduce((sum, mesh) => sum + mesh.indices.length, 0);
  const joined: MeshData = {
    positions: new Float32Array(points * 3),
    normals: new Float32Array(points * 3),
    openness: new Float32Array(points),
    indices: new Uint32Array(corners),
  };
  let point = 0;
  let corner = 0;
  for (const mesh of meshes) {
    joined.positions.set(mesh.positions, point * 3);
    joined.normals.set(mesh.normals, point * 3);
    joined.openness.set(mesh.openness, point);
    joined.indices.set(mesh.indices.map((index) => index + point), corner);
    point += mesh.openness.length;
    corner += mesh.indices.length;
  }
  return joined;
}

const STEPS = [0.02, 0.05, 0.1, 0.18];

/** Walks away from the surface and compares the way travelled with the room that is really there. */
export function opennessAt(field: Field, x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
  let blocked = 0;
  let weight = 1;
  let total = 0;
  for (const step of STEPS) {
    const room = Math.min(field(x + nx * step, y + ny * step, z + nz * step), y + ny * step);
    blocked += (weight * Math.max(step - room, 0)) / step;
    total += weight;
    weight *= 0.75;
  }
  return 1 - Math.min((blocked / total) * 1.15, 0.92);
}
