import type { Color, PieceSymbol, Square } from 'chess.js';
import {
  type BoardInput,
  type BoardMove,
  type BoardView,
  type Marks,
  type PlacedPiece,
  files,
  placeOf,
  squareAt,
} from './board-view.ts';
import { make } from './dom.ts';
import { pieceIcon } from './pieces/icon.ts';
import { listenToPointer } from './pointer.ts';

const MOVE_TIME = 220;

interface FlatPiece {
  type: PieceSymbol;
  color: Color;
  element: HTMLElement;
}

/** The board seen from straight above, without WebGL. */
export class FlatBoard implements BoardView {
  private readonly board = make('div', { className: 'chess-flat', ariaHidden: 'true' });
  private readonly cells = new Map<Square, HTMLElement>();
  private readonly pieces = new Map<Square, FlatPiece>();
  private readonly listening: AbortController;

  constructor(
    host: HTMLElement,
    private side: Color,
    input: BoardInput,
  ) {
    for (let index = 0; index < 64; index++) {
      const [file, rank] = [index % 8, index >> 3];
      const cell = make('span', { className: (file + rank) % 2 ? 'chess-cell is-light' : 'chess-cell' });
      this.cells.set(squareAt(file, rank)!, cell);
    }
    this.board.append(...this.cells.values());
    this.arrange();
    this.listening = listenToPointer(this.board, this, input);
    host.append(this.board);
  }

  show(pieces: PlacedPiece[]): void {
    const wanted = new Map(pieces.map((piece) => [piece.square, piece]));
    for (const [square, piece] of this.pieces) {
      const next = wanted.get(square);
      if (next?.type === piece.type && next.color === piece.color) continue;
      piece.element.remove();
      this.pieces.delete(square);
    }
    for (const { square, type, color } of pieces) if (!this.pieces.has(square)) this.add(square, type, color);
  }

  async play({ from, to, color, taken, promotion, rook }: BoardMove): Promise<void> {
    if (taken) this.removeFrom(taken.square);
    this.move(from, to);
    if (rook) this.move(rook.from, rook.to);
    await this.pause();
    if (promotion && this.pieces.has(to)) {
      this.removeFrom(to);
      this.add(to, promotion, color);
    }
  }

  async takeBack({ from, to, type, color, taken, promotion, rook }: BoardMove): Promise<void> {
    if (promotion) {
      this.removeFrom(to);
      this.add(to, type, color);
    }
    this.move(to, from);
    if (rook) this.move(rook.to, rook.from);
    if (taken) this.add(taken.square, taken.type, color === 'w' ? 'b' : 'w');
    await this.pause();
  }

  hurry(): void {
    // Movements are short, and the style sheet ends them by itself.
  }

  mark({ lastMove, selected, targets, check, cursor }: Marks): void {
    for (const [square, cell] of this.cells) {
      cell.classList.toggle('is-last', square === lastMove?.from || square === lastMove?.to);
      cell.classList.toggle('is-selected', square === selected);
      cell.classList.toggle('is-free', targets.get(square) === 'free');
      cell.classList.toggle('is-target', targets.get(square) === 'takes');
      cell.classList.toggle('is-check', square === check);
      cell.classList.toggle('is-cursor', square === cursor);
    }
  }

  turn(side: Color): void {
    this.side = side;
    this.arrange();
  }

  setTheme(): void {
    // The colours come from the style sheet.
  }

  setSize(): void {
    // The board follows its container.
  }

  dispose(): void {
    this.listening.abort();
    this.board.remove();
  }

  squaresAt(x: number, y: number): Square[] {
    const { left, top, width, height } = this.board.getBoundingClientRect();
    const column = Math.floor(((x - left) / width) * 8);
    const row = Math.floor(((y - top) / height) * 8);
    const square = this.side === 'w' ? squareAt(column, 7 - row) : squareAt(7 - column, row);
    return square ? [square] : [];
  }

  carry(square: Square, x: number, y: number): void {
    const element = this.pieces.get(square)?.element;
    if (!element) return;
    const { left, top, width } = this.board.getBoundingClientRect();
    const size = width / 8;
    element.classList.add('is-carried');
    element.style.translate = `${x - left - size / 2}px ${y - top - size / 2}px`;
  }

  letGo(square: Square): void {
    const piece = this.pieces.get(square);
    piece?.element.classList.remove('is-carried');
    if (piece) this.place(piece.element, square);
  }

  private add(square: Square, type: PieceSymbol, color: Color): void {
    this.removeFrom(square);
    const element = make('span', { className: 'chess-flat-piece' }, pieceIcon(type, color));
    this.place(element, square);
    this.pieces.set(square, { type, color, element });
    this.board.append(element);
  }

  private move(from: Square, to: Square): void {
    const piece = this.pieces.get(from);
    if (!piece) return;
    this.pieces.delete(from);
    this.pieces.set(to, piece);
    this.place(piece.element, to);
  }

  private removeFrom(square: Square): void {
    this.pieces.get(square)?.element.remove();
    this.pieces.delete(square);
  }

  private pause(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, MOVE_TIME));
  }

  private seat(square: Square): { column: number; row: number } {
    const { file, rank } = placeOf(square);
    return this.side === 'w' ? { column: file, row: 7 - rank } : { column: 7 - file, row: rank };
  }

  private place(element: HTMLElement, square: Square): void {
    const { column, row } = this.seat(square);
    element.style.translate = `${column * 100}% ${row * 100}%`;
  }

  private arrange(): void {
    for (const [square, cell] of this.cells) {
      const { column, row } = this.seat(square);
      const { file, rank } = placeOf(square);
      cell.style.gridArea = `${row + 1} / ${column + 1}`;
      cell.dataset.file = row === 7 ? files.charAt(file) : '';
      cell.dataset.rank = column === 0 ? String(rank + 1) : '';
    }
    for (const [square, { element }] of this.pieces) this.place(element, square);
  }
}
