import type { Color, Square } from 'chess.js';
import { type PlacedPiece, type Marks, placeOf, squareAt } from './board-view.ts';
import { make } from './dom.ts';
import { colorNames, pieceNames } from './words.ts';

const steps: Record<string, [across: number, up: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/**
 * The board as 64 labelled buttons. It is how the keyboard and screen readers play. Over the 3D scene
 * it is hidden from sight, and the scene shows which square has the focus.
 */
export class Squares {
  readonly element = make('div', { className: 'chess-squares', role: 'grid', ariaLabel: 'Chess board' });
  private readonly buttons = new Map<Square, HTMLButtonElement>();
  private side: Color | undefined;
  private current: Square = 'e2';

  constructor(choose: (square: Square) => void, onCursor: (square: Square | undefined) => void) {
    for (let index = 0; index < 64; index++) {
      const square = squareAt(index % 8, index >> 3)!;
      const button = make('button', { type: 'button', tabIndex: -1 });
      button.dataset.square = square;
      button.addEventListener('click', () => choose(square));
      button.addEventListener('focus', () => {
        this.moveTo(square);
        onCursor(button.matches(':focus-visible') ? square : undefined);
      });
      this.buttons.set(square, button);
    }
    this.element.addEventListener('focusout', () => onCursor(undefined));
    this.element.addEventListener('keydown', (event) => this.onKey(event));
  }

  /** Rows run from the far side to the near side, as the player sees them. */
  turn(side: Color): void {
    if (side === this.side) return;
    this.side = side;
    this.moveTo(side === 'w' ? 'e2' : 'e7');
    const rows = Array.from({ length: 8 }, (_, row) =>
      make(
        'div',
        { role: 'row' },
        ...Array.from({ length: 8 }, (_, column) => {
          const square = side === 'w' ? squareAt(column, 7 - row)! : squareAt(7 - column, row)!;
          return make('div', { role: 'gridcell' }, this.buttons.get(square)!);
        }),
      ),
    );
    this.element.replaceChildren(...rows);
  }

  update(pieces: PlacedPiece[], { selected, targets, check }: Marks): void {
    const standing = new Map(pieces.map((piece) => [piece.square, piece]));
    for (const [square, button] of this.buttons) {
      const piece = standing.get(square);
      const parts = [square, piece ? `${colorNames[piece.color]} ${pieceNames[piece.type]}` : 'empty'];
      if (square === selected) parts.push('selected');
      if (square === check) parts.push('in check');
      const target = targets.get(square);
      if (target) parts.push(target === 'takes' ? 'can be taken' : 'can move here');
      button.ariaLabel = parts.join(', ');
      button.ariaPressed = String(square === selected);
    }
  }

  private moveTo(square: Square): void {
    this.buttons.get(this.current)!.tabIndex = -1;
    this.current = square;
    this.buttons.get(square)!.tabIndex = 0;
  }

  private onKey(event: KeyboardEvent): void {
    const step = steps[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const direction = this.side === 'b' ? -1 : 1;
    const { file, rank } = placeOf(this.current);
    const next = squareAt(file + step[0] * direction, rank + step[1] * direction);
    if (next) this.buttons.get(next)!.focus();
  }
}
