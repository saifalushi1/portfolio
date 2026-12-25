import type { PieceSymbol } from 'chess.js';
import type { MeshData } from './mesh.ts';
import { type Detail, buildPiece } from './pieces.ts';

export type PieceMeshes = Record<PieceSymbol, MeshData>;

self.onmessage = ({ data: detail }: MessageEvent<Detail>) => {
  const meshes = Object.fromEntries(
    (['p', 'n', 'b', 'r', 'q', 'k'] as const).map((type) => [type, buildPiece(type, detail)]),
  ) as PieceMeshes;
  const buffers = Object.values(meshes).flatMap((mesh) =>
    [mesh.positions, mesh.normals, mesh.openness, mesh.indices].map(({ buffer }) => buffer),
  );
  self.postMessage(meshes, { transfer: buffers });
};
