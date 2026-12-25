import type { Color } from 'chess.js';
import { type BufferGeometry, Group, type Material, Mesh, PlaneGeometry, Vector3 } from 'three';
import { Profile } from '../pieces/profile.ts';
import { BOARD_HEIGHT, FRAME_HALF } from './board.ts';
import { mouldingGeometry } from './moulding.ts';
import { type PieceShadows, occlusionShader } from './occlusion.ts';
import { lacquered, timberUniform, timbers } from './wood.ts';

const HALF_WIDTH = 0.7;
const HALF_DEPTH = 4.42;
const RIM = 0.12;
const GAP = 0.14;
const FLOOR = -BOARD_HEIGHT + 0.05;
const IN_A_ROW = 8;

/** How far the trays reach out beside the board. */
export const TRAY_REACH = GAP + 2 * (HALF_WIDTH + RIM);
const MIDDLE = FRAME_HALF + GAP + RIM + HALF_WIDTH;

const rim = new Profile(0, FLOOR)
  .line(0, FLOOR + 0.1)
  .curve(0.01, FLOOR + 0.14, RIM - 0.03, FLOOR + 0.14, RIM - 0.01, FLOOR + 0.09)
  .line(RIM, -BOARD_HEIGHT).points;

/** Two shallow trays beside the board, in which the taken pieces stand. */
export class Trays {
  readonly group = new Group();
  readonly floor = FLOOR;
  private readonly wood: Material;
  private readonly parts: BufferGeometry[];

  constructor(shadows: PieceShadows) {
    this.wood = lacquered(
      { roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.26 },
      {
        uniforms: { walnut: timberUniform(timbers.walnut), ...shadows.uniforms },
        vertexHead: 'attribute vec3 grain; varying vec3 vGrain; varying vec2 vPlace;',
        vertexBody: 'vGrain = grain; vPlace = (modelMatrix * vec4(position, 1.0)).xz;',
        fragmentHead: `uniform Timber walnut; varying vec3 vGrain; varying vec2 vPlace; ${occlusionShader}`,
        colour: 'diffuseColor.rgb = woodColour(vGrain * vec3(1.0, 0.8, 1.0) + vec3(0.0, 0.0, 2.6), walnut) * 0.7;',
        openness: 'opennessAmongPieces(vPlace)',
      },
    );
    const floor = new PlaneGeometry(HALF_WIDTH * 2, HALF_DEPTH * 2).rotateX(-Math.PI / 2).translate(0, FLOOR, 0);
    // The boards of the floor run along the tray.
    const grain = floor.getAttribute('position').clone();
    for (let index = 0; index < grain.count; index++) {
      grain.setXYZ(index, grain.getX(index) + 5, grain.getZ(index), 0.3);
    }
    floor.setAttribute('grain', grain);
    this.parts = [floor, mouldingGeometry(rim, HALF_WIDTH, HALF_DEPTH)];
    for (const side of [-1, 1]) {
      for (const geometry of this.parts) {
        const mesh = new Mesh(geometry, this.wood);
        mesh.position.x = side * MIDDLE;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
  }

  /** The place of the next piece of a colour. Each player collects on the right, beginning near themselves. */
  place(color: Color, index: number): Vector3 {
    const near = color === 'w' ? -1 : 1;
    const row = index < IN_A_ROW ? -0.34 : 0.34;
    const along = HALF_DEPTH - 0.48 - (index % IN_A_ROW) * ((HALF_DEPTH - 0.48) / (IN_A_ROW - 1)) * 2;
    return new Vector3(near * (MIDDLE + row), FLOOR, near * along);
  }

  dispose(): void {
    this.wood.dispose();
    for (const geometry of this.parts) geometry.dispose();
  }
}
