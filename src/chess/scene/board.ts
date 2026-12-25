import type { Color } from 'chess.js';
import {
  type BufferGeometry,
  CanvasTexture,
  DataTexture,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PlaneGeometry,
  RGBAFormat,
  ShadowMaterial,
  SRGBColorSpace,
  Vector2,
} from 'three';
import { files } from '../board-view.ts';
import { Profile } from '../pieces/profile.ts';
import { mouldingGeometry } from './moulding.ts';
import { type PieceShadows, occlusionShader } from './occlusion.ts';
import { lacquered, timberUniform, timbers } from './wood.ts';

export const BOARD_HALF = 4;
export const FRAME_HALF = 4.62;
export const BOARD_HEIGHT = 0.36;

/** What the board shows on a square. All run from 0 to 1. */
export interface SquareMark {
  lastMove: number;
  target: number;
  selected: number;
  /** Red under a king in check. */
  check: number;
}

/** The section of the frame, from the playing surface outwards and down. */
const frameSection = new Profile(BOARD_HALF, 0)
  .line(BOARD_HALF, 0.012)
  .line(BOARD_HALF + 0.012, 0.02)
  .line(FRAME_HALF - 0.1, 0.02)
  .line(FRAME_HALF - 0.095, 0.008)
  .curve(FRAME_HALF - 0.03, 0.008, FRAME_HALF, -0.03, FRAME_HALF, -0.1)
  .line(FRAME_HALF, -0.17)
  .line(FRAME_HALF - 0.015, -0.18)
  .curve(FRAME_HALF - 0.015, -0.225, FRAME_HALF + 0.005, -0.255, FRAME_HALF + 0.042, -0.262)
  .line(FRAME_HALF + 0.048, -0.27)
  .line(FRAME_HALF + 0.048, -BOARD_HEIGHT + 0.01)
  .line(FRAME_HALF + 0.038, -BOARD_HEIGHT).points;

/** Draws the letters and numbers of the squares on the two edges that the player reads them from. */
function drawLabels(canvas: HTMLCanvasElement, fontFamily: string, side: Color): void {
  const size = 2048;
  // Setting the size also clears the canvas.
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d')!;
  const unit = size / (FRAME_HALF * 2);
  context.font = `500 ${unit * 0.25}px ${fontFamily}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#d9b37a';
  const edge = BOARD_HALF + 0.27;
  context.translate(size / 2, size / 2);
  if (side === 'b') context.rotate(Math.PI);
  for (let index = 0; index < 8; index++) {
    const number = side === 'b' ? 7 - index : index;
    const at = (index - 3.5) * unit;
    context.fillText(files.charAt(number), at, edge * unit);
    context.fillText(String(number + 1), -edge * unit, -at);
  }
}

export class Board {
  readonly group = new Group();
  private readonly cursor = { value: new Vector2(-1, -1) };
  private readonly marks = new Uint8Array(64 * 4);
  private readonly marksTexture = new DataTexture(this.marks, 8, 8, RGBAFormat);
  private readonly labels = new CanvasTexture(document.createElement('canvas'));
  private readonly parts: { geometry: BufferGeometry; material: Material }[] = [];

  constructor(
    shadows: PieceShadows,
    private readonly fontFamily: string,
    side: Color,
  ) {
    this.marksTexture.magFilter = NearestFilter;
    this.marksTexture.minFilter = NearestFilter;
    this.marksTexture.needsUpdate = true;

    this.add(new PlaneGeometry(BOARD_HALF * 2, BOARD_HALF * 2).rotateX(-Math.PI / 2), this.surface(shadows));
    this.add(mouldingGeometry(frameSection, 0, 0), this.frame(shadows));

    this.labels.colorSpace = SRGBColorSpace;
    this.labels.anisotropy = 8;
    this.turn(side);
    const labels = this.add(
      new PlaneGeometry(FRAME_HALF * 2, FRAME_HALF * 2).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ map: this.labels, transparent: true, opacity: 0.9, color: '#ffffff', depthWrite: false }),
    );
    labels.position.y = 0.0215;
    labels.castShadow = false;
    labels.receiveShadow = false;

    const ground = this.add(new PlaneGeometry(24, 24).rotateX(-Math.PI / 2), this.ground(shadows));
    ground.position.y = -BOARD_HEIGHT;
    ground.castShadow = false;
  }

  /** Puts the letters and numbers where this side reads them. */
  turn(side: Color): void {
    drawLabels(this.labels.image, this.fontFamily, side);
    this.labels.needsUpdate = true;
  }

  /** Outlines the square that the keyboard is on. */
  setCursor(square?: { file: number; rank: number }): void {
    this.cursor.value.set(square?.file ?? -1, square?.rank ?? -1);
  }

  /** `file` and `rank` run from 0 to 7. */
  setMark(file: number, rank: number, { lastMove, target, selected, check }: SquareMark): void {
    this.marks.set(
      [lastMove, target, selected, check].map((value) => Math.round(value * 255)),
      (rank * 8 + file) * 4,
    );
    this.marksTexture.needsUpdate = true;
  }

  dispose(): void {
    this.marksTexture.dispose();
    this.labels.dispose();
    for (const { geometry, material } of this.parts) {
      geometry.dispose();
      material.dispose();
    }
  }

  private add(geometry: BufferGeometry, material: Material): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.parts.push({ geometry, material });
    return mesh;
  }

  private surface(shadows: PieceShadows): Material {
    return lacquered(
      { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.22 },
      {
        uniforms: {
          maple: timberUniform(timbers.maple),
          walnut: timberUniform(timbers.walnut),
          marks: { value: this.marksTexture },
          cursor: this.cursor,
          ...shadows.uniforms,
        },
        vertexHead: 'varying vec2 vPlace;',
        vertexBody: 'vPlace = position.xz;',
        fragmentHead: /* glsl */ `
          uniform Timber maple;
          uniform Timber walnut;
          uniform sampler2D marks;
          uniform vec2 cursor;
          varying vec2 vPlace;
          ${occlusionShader}
        `,
        colour: /* glsl */ `
          vec2 onBoard = vec2(vPlace.x, -vPlace.y) + 4.0;
          vec2 cell = clamp(floor(onBoard), 0.0, 7.0);
          vec2 within = onBoard - cell;
          float isLight = mod(cell.x + cell.y, 2.0);
          float pick = woodHash(ivec3(cell, 1));
          vec3 cutAt = vec3(within.x + pick * 9.0 - 3.0, within.y + cell.y * 3.1, 2.4 + pick * 1.7);
          vec3 pale = woodColour(cutAt, maple);
          vec3 deep = woodColour(cutAt, walnut);
          diffuseColor.rgb = mix(deep, pale, isLight) * (0.9 + 0.2 * woodHash(ivec3(cell, 2)));

          // The glued joint between two squares.
          vec2 toEdge = min(within, 1.0 - within);
          float joint = min(toEdge.x, toEdge.y);
          float pixel = fwidth(onBoard.x) + fwidth(onBoard.y);
          // Thinner than a pixel, it is drawn a pixel wide and that much fainter.
          diffuseColor.rgb *= 1.0 - 0.55 * min(0.014 / pixel, 1.0) * (1.0 - smoothstep(0.0, max(0.007, pixel * 0.7), joint));

          vec4 mark = texelFetch(marks, ivec2(cell), 0);
          vec2 fromCentre = within - 0.5;
          float away = length(fromCentre);
          vec3 glow = vec3(0.93, 0.62, 0.16);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.52, 0.25, 0.05), glow, isLight), mark.r * mix(0.7, 0.45, isLight));
          diffuseColor.rgb = mix(diffuseColor.rgb, glow, mark.b * 0.6);
          float fromEdge = 0.5 - max(abs(fromCentre.x), abs(fromCentre.y));
          float ring = 1.0 - smoothstep(0.055, 0.055 + pixel, fromEdge);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.06, 0.03), mark.a * mix(0.55, 0.95, ring));
          // A free square gets a dot. A square with a piece to take gets a ring around the piece.
          float free = 1.0 - smoothstep(0.135, 0.135 + pixel, away);
          float takes = smoothstep(0.405 - pixel, 0.405, away) * (1.0 - smoothstep(0.465, 0.465 + pixel, away));
          float shape = mark.g > 0.75 ? takes : free;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.045, 0.03), shape * min(mark.g * 2.0, 1.0) * mix(0.0, 0.78, isLight));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.76, 0.42), shape * min(mark.g * 2.0, 1.0) * mix(0.82, 0.0, isLight));

          float outline = 1.0 - smoothstep(0.07, 0.07 + pixel, fromEdge);
          float under = smoothstep(0.035 - pixel, 0.035, fromEdge);
          vec3 cursorColour = mix(vec3(0.02), vec3(1.0, 0.96, 0.88), under);
          diffuseColor.rgb = mix(diffuseColor.rgb, cursorColour, outline * step(distance(cell, cursor), 0.1));
        `,
        openness: 'opennessAmongPieces(vPlace)',
      },
    );
  }

  private frame(shadows: PieceShadows): Material {
    return lacquered(
      { roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.18 },
      {
        uniforms: {
          walnut: timberUniform(timbers.walnut),
          maple: timberUniform(timbers.maple),
          ...shadows.uniforms,
        },
        vertexHead: 'attribute vec3 grain; varying vec3 vGrain; varying vec3 vPlace;',
        vertexBody: 'vGrain = grain; vPlace = position;',
        fragmentHead: /* glsl */ `
          uniform Timber walnut;
          uniform Timber maple;
          varying vec3 vGrain;
          varying vec3 vPlace;
          ${occlusionShader}
        `,
        colour: /* glsl */ `
          float out_ = max(abs(vPlace.x), abs(vPlace.z));
          float pixel = fwidth(out_);
          vec3 dark = woodColour(vGrain * vec3(1.0, 0.8, 1.0) + vec3(0.0, 0.0, 2.6), walnut) * 0.62;
          vec3 pale = woodColour(vGrain + vec3(0.0, 0.0, 2.6), maple);
          float inlay = smoothstep(4.045 - pixel, 4.045, out_) * (1.0 - smoothstep(4.085, 4.085 + pixel, out_));
          inlay *= step(0.0, vPlace.y);
          diffuseColor.rgb = mix(dark, pale, inlay);
          // The mitre joint in the corners.
          float mitre = abs(abs(vPlace.x) - abs(vPlace.z));
          diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, 0.008 + pixel, mitre));
        `,
        openness: /* glsl */ `opennessAmongPieces(vPlace.xz) * smoothstep(-${BOARD_HEIGHT.toFixed(2)} - 0.12, -0.05, vPlace.y)`,
      },
    );
  }

  /** Shows nothing but the shadow of the board, so that the page behind the canvas is the table. */
  private ground(shadows: PieceShadows): Material {
    const material = new ShadowMaterial({ transparent: true, opacity: 1 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shadows.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPlace;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position.xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vPlace;\n${occlusionShader}`)
        .replace(
          'opacity * ( 1.0 - getShadowMask() )',
          /* glsl */ `
            opacity * (1.0 - (0.72 + 0.28 * getShadowMask()) * opennessAmongPieces(vPlace) * besideBoard(vPlace))
          `,
        )
        .replace(
          'void main() {',
          /* glsl */ `
            float besideBoard(vec2 place) {
              vec2 beyond = abs(place) - ${(FRAME_HALF + 0.03).toFixed(3)};
              float away = length(max(beyond, 0.0));
              float high = ${BOARD_HEIGHT.toFixed(3)};
              return 1.0 - 0.5 * high * high / (high * high + away * away * 3.0) * (1.0 - smoothstep(0.0, 1.5, away));
            }
            void main() {
          `,
        );
    };
    return material;
  }
}
