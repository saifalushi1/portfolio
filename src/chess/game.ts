import { Chess, type Color, DEFAULT_POSITION, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { BoardMove, PlacedPiece } from './board-view.ts';
import { type Strength, strengths } from './engine/strength.ts';

const STORAGE_KEY = 'chess-game';

export interface Setup {
  side: Color;
  strength: Strength;
}

export type Ending =
  | { kind: 'checkmate'; winner: Color }
  | { kind: 'stalemate' | 'repetition' | 'fifty-moves' | 'material' };

interface SavedGame extends Setup {
  moves: string[];
}

/** The game itself. chess.js decides what is legal, for the visitor and for the computer alike. */
export class Game {
  side: Color;
  strength: Strength;
  private readonly chess = new Chess();

  constructor({ side, strength }: Setup, moves: string[] = []) {
    this.side = side;
    this.strength = strength;
    for (const move of moves) this.chess.move(move);
  }

  /** Goes on with the game of this browser tab, so that reading a case study does not end it. */
  static restore(): Game {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '') as SavedGame;
      if ((saved.side === 'w' || saved.side === 'b') && saved.strength in strengths) return new Game(saved, saved.moves);
    } catch {
      // Nothing saved, storage switched off, or a game from an older version of this page.
    }
    return new Game({ side: 'w', strength: 'medium' });
  }

  save(): void {
    const { side, strength, coordinates: moves } = this;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ side, strength, moves } satisfies SavedGame));
    } catch {
      // The game works without being saved.
    }
  }

  get turn(): Color {
    return this.chess.turn();
  }

  get isPlayersTurn(): boolean {
    return !this.chess.isGameOver() && this.turn === this.side;
  }

  /** Whether the computer has to move. Never once the game is over. */
  get isComputersTurn(): boolean {
    return !this.chess.isGameOver() && this.turn !== this.side;
  }

  get inCheck(): boolean {
    return this.chess.inCheck();
  }

  get kingSquare(): Square {
    return this.chess.findPiece({ type: 'k', color: this.turn })[0]!;
  }

  get start(): string {
    return DEFAULT_POSITION;
  }

  /** The moves so far as the engine reads them, such as `e7e8q`. */
  get coordinates(): string[] {
    return this.chess.history({ verbose: true }).map(({ lan }) => lan);
  }

  /** The moves so far as people write them, such as `Nf3`. */
  get notation(): string[] {
    return this.chess.history();
  }

  get lastMove(): Move | undefined {
    return this.chess.history({ verbose: true }).at(-1);
  }

  get pieces(): PlacedPiece[] {
    return this.chess.board().flatMap((row) => row.filter((piece) => piece !== null));
  }

  get taken(): { type: PieceSymbol; color: Color }[] {
    return this.chess
      .history({ verbose: true })
      .flatMap(({ captured, color }) => (captured ? [{ type: captured, color: color === 'w' ? 'b' : 'w' }] : []));
  }

  get ending(): Ending | undefined {
    const { chess } = this;
    if (chess.isCheckmate()) return { kind: 'checkmate', winner: chess.turn() === 'w' ? 'b' : 'w' };
    if (chess.isStalemate()) return { kind: 'stalemate' };
    if (chess.isInsufficientMaterial()) return { kind: 'material' };
    if (chess.isThreefoldRepetition()) return { kind: 'repetition' };
    if (chess.isDrawByFiftyMoves()) return { kind: 'fifty-moves' };
    return undefined;
  }

  /** Whether there is a move of the visitor to take back. */
  get canTakeBack(): boolean {
    return this.chess.history().length > (this.side === 'w' ? 0 : 1);
  }

  pieceOn(square: Square): { type: PieceSymbol; color: Color } | undefined {
    return this.chess.get(square);
  }

  movesFrom(square: Square): Move[] {
    return this.chess.moves({ square, verbose: true });
  }

  /**
   * The legal moves that a typed text can mean, such as `Nf3`, `exd5` or `e2e4`. There are several
   * when a pawn reaches the last rank and the text does not say what it becomes.
   */
  meantBy(text: string): Move[] {
    const typed = bare(text);
    const legal = this.chess.moves({ verbose: true }).map((move) => ({ move, names: namesOf(move) }));
    const exact = legal.filter(({ names }) => names.includes(typed));
    const open = legal.filter(({ move, names }) => move.promotion && names.some((name) => name.slice(0, -1) === typed));
    return (exact.length > 0 ? exact : open).map(({ move }) => move);
  }

  /** Throws when the move is not legal. */
  play(move: { from: Square; to: Square; promotion?: PieceSymbol } | string): Move {
    // chess.js reads this as passing the turn, which chess does not allow.
    if (move === '--') throw new Error('Passing is not a move');
    return this.chess.move(move);
  }

  /** Takes back the visitor's last move, together with the computer's answer if there was one. */
  takeBack(): Move[] {
    const undone: Move[] = [];
    do {
      const move = this.chess.undo();
      if (!move) break;
      undone.push(move);
    } while (this.turn !== this.side);
    return undone;
  }
}

/** A move without the signs that people write or leave out, such as in `exd8=Q+` and `ed8q`. */
const bare = (text: string) =>
  text
    .replaceAll(/[0o]/g, 'O')
    .replaceAll(/[^a-hknqrA-Z1-8]/g, '')
    .replace(/^[knqr]|[qrbn]$/g, (piece) => piece.toUpperCase());

/** What a move may be called. People also say which piece they mean when only one can go there. */
const namesOf = ({ san, lan, piece, from, to, promotion }: Move) => {
  const end = to + (promotion ?? '');
  const origins = [from, from.charAt(0), from.charAt(1)];
  return [san, lan, ...origins.map((origin) => piece.toUpperCase() + origin + end)].map(bare);
};

/** What a move does to the pieces on the board. */
export function toBoardMove(move: Move): BoardMove {
  const { from, to, piece: type, color, captured, promotion } = move;
  const rank = from.charAt(1);
  const passed = `${to.charAt(0)}${rank}` as Square;
  return {
    from,
    to,
    type,
    color,
    ...(captured && { taken: { square: move.isEnPassant() ? passed : to, type: captured } }),
    ...(promotion && { promotion }),
    ...(move.isKingsideCastle() && { rook: { from: `h${rank}` as Square, to: `f${rank}` as Square } }),
    ...(move.isQueensideCastle() && { rook: { from: `a${rank}` as Square, to: `d${rank}` as Square } }),
  };
}
