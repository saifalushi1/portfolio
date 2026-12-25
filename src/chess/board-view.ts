import type { Color, PieceSymbol, Square } from 'chess.js';
import type { ChessSize, ChessTheme } from './contract.ts';

export interface PlacedPiece {
  square: Square;
  type: PieceSymbol;
  color: Color;
}

export interface BoardMove {
  from: Square;
  to: Square;
  type: PieceSymbol;
  color: Color;
  /** The square differs from `to` when a pawn is taken in passing. */
  taken?: { square: Square; type: PieceSymbol };
  promotion?: PieceSymbol;
  /** The rook's part of castling. */
  rook?: { from: Square; to: Square };
}

export interface Marks {
  lastMove?: { from: Square; to: Square };
  selected?: Square;
  /** Squares the selected piece can go to. */
  targets: ReadonlyMap<Square, 'free' | 'takes'>;
  check?: Square;
  /** The square the keyboard is on. */
  cursor?: Square;
}

/** A way to show the game: the 3D scene, or the flat board where WebGL is missing. */
export interface BoardView {
  /** Puts the pieces where the game has them, without movement. Pieces already there stay untouched. */
  show(pieces: PlacedPiece[], taken: Omit<PlacedPiece, 'square'>[]): void;
  /** Resolves when the piece stands on its new square. */
  play(move: BoardMove): Promise<void>;
  takeBack(move: BoardMove): Promise<void>;
  /** Ends the movement that is under way at once. */
  hurry(): void;
  mark(marks: Marks): void;
  /** Turns the board so that this side is nearest. */
  turn(side: Color): void;
  setTheme(theme: ChessTheme): void;
  setSize(size: ChessSize): void;
  dispose(): void;
}

/**
 * What the pointer does, told to the game. A tall piece can cover the square behind it, so a point on
 * the screen gives a list of squares, the likeliest first.
 */
export interface BoardInput {
  /** The square whose piece would be picked up from here, if it may be moved. */
  movable(squares: Square[]): Square | undefined;
  tap(squares: Square[]): void;
  pickUp(square: Square): void;
  drop(squares: Square[]): void;
  /** The browser ended the touch, for example to scroll. */
  putBack(): void;
}

export const files = 'abcdefgh';
export const placeOf = (square: Square) => ({
  file: files.indexOf(square.charAt(0)),
  rank: Number(square.charAt(1)) - 1,
});
export const squareAt = (file: number, rank: number): Square | undefined =>
  file >= 0 && file < 8 && rank >= 0 && rank < 8 ? (`${files.charAt(file)}${rank + 1}` as Square) : undefined;
