import { type PerspectiveCamera, Vector2, Vector3 } from 'three';
import { BOARD_HEIGHT, FRAME_HALF } from './board.ts';

/** Room beside the board for taken pieces, from this width to height ratio on. */
export const WIDE = 1.3;
export const TRAY_WIDTH = 1.5;

const MARGIN = 0.012;
const DISTANCE_RANGE: [number, number] = [8, 110];

/** The points that have to be in the picture: the frame, and the tops of the pieces in the back row. */
const outline = (wide: boolean): Vector3[] => {
  const edge = FRAME_HALF + 0.05;
  const side = wide ? edge + TRAY_WIDTH : edge;
  return [-1, 1].flatMap((x) => [
    new Vector3(x * side, -BOARD_HEIGHT, wide ? 3.9 : edge),
    new Vector3(x * side, -BOARD_HEIGHT, wide ? -3.9 : -edge),
    new Vector3(x * edge, -BOARD_HEIGHT, edge),
    new Vector3(x * edge, 0, -edge),
    new Vector3(x * 3.8, 0.95, -3.5),
    new Vector3(x * 0.6, 1.76, -3.5),
  ]);
};

/**
 * Finds how far away the camera has to stand to fill the canvas with the board, and how far to shift
 * the picture to centre it. The camera then sits at (0, height, depth) and looks at the middle.
 */
export function frameBoard(camera: PerspectiveCamera, elevation: number, wide: boolean): { distance: number; shift: Vector2 } {
  const points = outline(wide);
  const measure = (distance: number) => {
    camera.position.set(0, Math.sin(elevation) * distance, Math.cos(elevation) * distance);
    camera.lookAt(0, 0, 0);
    camera.clearViewOffset();
    camera.updateMatrixWorld();
    const seen = points.map((point) => point.clone().project(camera));
    const xs = seen.map(({ x }) => x);
    const ys = seen.map(({ y }) => y);
    return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
  };

  let [near, far] = DISTANCE_RANGE;
  for (let step = 0; step < 24; step++) {
    const middle = (near + far) / 2;
    const { left, right, bottom, top } = measure(middle);
    if (Math.max(right - left, top - bottom) > 2 - MARGIN * 4) near = middle;
    else far = middle;
  }
  const { left, right, bottom, top } = measure(far);
  return { distance: far, shift: new Vector2((left + right) / 4, -(bottom + top) / 4) };
}
