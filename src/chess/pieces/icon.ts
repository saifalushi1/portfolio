import type { Color, PieceSymbol } from 'chess.js';
import { bishopHead, knightOutline, queenHead, smoothOutline, turnedPieces } from './outlines.ts';
import type { Profile } from './profile.ts';

const SVG = 'http://www.w3.org/2000/svg';

const toPath = (points: [number, number][]) =>
  `M${points.map(([x, y]) => `${(x * 100).toFixed(1)} ${(-y * 100).toFixed(1)}`).join('L')}Z`;

const silhouette = ({ points }: Profile): string => {
  const right = points.map(({ r, y }): [number, number] => [r, y]);
  const left = right.map(([x, y]): [number, number] => [-x, y]).reverse();
  return toPath([...right, ...left]);
};

/** What a turned outline cannot show: battlements, the points of the crown, the horse. */
const heads: Partial<Record<PieceSymbol, string>> = {
  n: toPath(smoothOutline(knightOutline, 4)),
  b: silhouette(bishopHead),
  r: toPath([
    [-0.24, 0.68],
    [-0.24, 0.95],
    [-0.13, 0.95],
    [-0.13, 0.86],
    [-0.055, 0.86],
    [-0.055, 0.95],
    [0.055, 0.95],
    [0.055, 0.86],
    [0.13, 0.86],
    [0.13, 0.95],
    [0.24, 0.95],
    [0.24, 0.68],
  ]),
  q:
    silhouette(queenHead) +
    // In the same direction as the silhouette, or the overlap would become a hole.
    toPath([
      [0.17, 1.12],
      [0.27, 1.32],
      [0.15, 1.24],
      [0.09, 1.36],
      [-0.09, 1.36],
      [-0.15, 1.24],
      [-0.27, 1.32],
      [-0.17, 1.12],
    ]),
};

const headTops: Partial<Record<PieceSymbol, number>> = { n: 1.18, b: 1.16, r: 0.95, q: 1.4 };

const lines: Partial<Record<PieceSymbol, string>> = {
  b: 'M-2 -100L7 -86',
  n: 'M17 -94L20 -92',
};

/** A flat drawing of a piece, from the same outline that the 3D piece is turned from. */
export function pieceIcon(type: PieceSymbol, color: Color): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  // Small pieces are drawn a little larger than they are, or a pawn would be lost on its square.
  const height = Math.max(...turnedPieces[type].points.map(({ y }) => y), headTops[type] ?? 0) * 100;
  const size = height * 0.6 + 173 * 0.4 + 14;
  svg.setAttribute('viewBox', `${-size / 2} ${7 - size} ${size} ${size}`);
  svg.setAttribute('class', `chess-icon chess-icon-${color}`);
  svg.ariaHidden = 'true';
  for (const outline of [silhouette(turnedPieces[type]), heads[type], lines[type]]) {
    if (!outline) continue;
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', outline);
    path.setAttribute('transform', 'scale(1.3 1)');
    svg.append(path);
  }
  return svg;
}
