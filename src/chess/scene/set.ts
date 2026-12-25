import type { Color, PieceSymbol } from 'chess.js';
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Group,
  type Material,
  Mesh,
  type MeshPhysicalMaterialParameters,
  MeshStandardMaterial,
} from 'three';
import type { MeshData } from './geometry/mesh.ts';
import type { Detail } from './geometry/pieces.ts';
import type { PieceMeshes } from './geometry/pieces.worker.ts';
import { FELT } from '../pieces/outlines.ts';
import { pieceWood, timbers } from './wood.ts';

/** Radius of the foot and height, for shadows and for telling which piece the pointer is on. */
export const pieceSizes: Record<PieceSymbol, { radius: number; height: number }> = {
  p: { radius: 0.285, height: 0.81 },
  n: { radius: 0.335, height: 1.17 },
  b: { radius: 0.315, height: 1.16 },
  r: { radius: 0.335, height: 0.93 },
  q: { radius: 0.355, height: 1.4 },
  k: { radius: 0.375, height: 1.73 },
};

/** Shapes the pieces away from the page's own thread, because it takes up to a second on a phone. */
export function shapePieces(detail: Detail, signal: AbortSignal): Promise<PieceMeshes> {
  const worker = new Worker(new URL('./geometry/pieces.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<PieceMeshes>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<PieceMeshes>) => resolve(data);
    worker.onerror = () => reject(new Error('The chess pieces could not be shaped'));
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    worker.postMessage(detail);
  }).finally(() => worker.terminate());
}

const toGeometry = ({ positions, normals, openness, indices }: MeshData) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('openness', new BufferAttribute(openness, 1));
  geometry.setIndex(new BufferAttribute(indices, 1));
  return geometry;
};

const woodFinish: Record<Color, MeshPhysicalMaterialParameters> = {
  w: { roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.16 },
  b: { roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.14 },
};

/** The two armies' shapes and surfaces, shared by all pieces. */
export class ChessSet {
  private readonly shapes: Record<PieceSymbol, BufferGeometry>;
  private readonly felts = new Map<PieceSymbol, BufferGeometry>();
  private readonly felt = new MeshStandardMaterial({ color: '#2f7350', roughness: 1 });
  private readonly woods = {
    w: pieceWood(timbers.boxwood, woodFinish.w),
    b: pieceWood(timbers.ebony, woodFinish.b),
  };

  constructor(meshes: PieceMeshes) {
    this.shapes = {
      p: toGeometry(meshes.p),
      n: toGeometry(meshes.n),
      b: toGeometry(meshes.b),
      r: toGeometry(meshes.r),
      q: toGeometry(meshes.q),
      k: toGeometry(meshes.k),
    };
  }

  /** A piece whose origin lies under the middle of its foot. */
  piece(type: PieceSymbol, color: Color): { group: Group; wood: Mesh } {
    const wood = new Mesh(this.shapes[type], this.woods[color]);
    const felt = new Mesh(this.feltFor(type), this.felt);
    wood.castShadow = true;
    wood.receiveShadow = true;
    return { group: new Group().add(wood, felt), wood };
  }

  /** A surface of its own for one piece, which can then fade in or out. */
  fadingWood(color: Color): Material {
    const wood = pieceWood(timbers[color === 'w' ? 'boxwood' : 'ebony'], woodFinish[color]);
    wood.transparent = true;
    return wood;
  }

  dispose(): void {
    for (const geometry of [...Object.values(this.shapes), ...this.felts.values()]) geometry.dispose();
    for (const material of [this.felt, this.woods.w, this.woods.b]) material.dispose();
  }

  /** The pad under the foot, which shows when a piece is lifted. */
  private feltFor(type: PieceSymbol): BufferGeometry {
    const known = this.felts.get(type);
    if (known) return known;
    const pad = new CircleGeometry(pieceSizes[type].radius - 0.022, 40).rotateX(Math.PI / 2).translate(0, FELT * 0.4, 0);
    this.felts.set(type, pad);
    return pad;
  }
}
