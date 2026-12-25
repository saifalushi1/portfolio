/**
 * The engine's own board. chess.js keeps the rules for the game itself, but it is far too slow to
 * search with, so the search has this board of plain numbers.
 *
 * Squares are numbered `rank * 16 + file`. Every number with a bit of 0x88 set lies off the board,
 * which makes that test a single operation.
 */
export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

export const WHITE = 0;
export const BLACK = 1;
export type Side = 0 | 1;

/** A piece is its type plus this bit for black. An empty square is 0. */
const BLACK_BIT = 8;
export const typeOf = (piece: number) => piece & 7;
export const sideOf = (piece: number) => (piece >> 3) as Side;

/** Moves are packed into one number: from, to, promotion type, kind. */
export type PackedMove = number;
const DOUBLE_STEP = 1;
const EN_PASSANT = 2;
const CASTLE = 3;
const pack = (from: number, to: number, promotion = 0, kind = 0): PackedMove =>
  from | (to << 7) | (promotion << 14) | (kind << 17);
export const fromOf = (move: PackedMove) => move & 127;
export const toOf = (move: PackedMove) => (move >> 7) & 127;
export const promotionOf = (move: PackedMove) => (move >> 14) & 7;
const kindOf = (move: PackedMove) => move >> 17;

export const KNIGHT_STEPS = [-33, -31, -18, -14, 14, 18, 31, 33];
export const DIAGONALS = [-17, -15, 15, 17];
export const STRAIGHTS = [-16, -1, 1, 16];
export const ALL_DIRECTIONS = [...DIAGONALS, ...STRAIGHTS];

const WHITE_SHORT = 1;
const WHITE_LONG = 2;
const BLACK_SHORT = 4;
const BLACK_LONG = 8;

/** Rights that remain after a move touches a square. */
const rightsKept = new Uint8Array(128).fill(15);
rightsKept[0x00] = 15 - WHITE_LONG;
rightsKept[0x04] = 15 - WHITE_LONG - WHITE_SHORT;
rightsKept[0x07] = 15 - WHITE_SHORT;
rightsKept[0x70] = 15 - BLACK_LONG;
rightsKept[0x74] = 15 - BLACK_LONG - BLACK_SHORT;
rightsKept[0x77] = 15 - BLACK_SHORT;

// Two 32-bit halves of a Zobrist key, from a fixed seed so that searches can be repeated.
let seed = 0x2f6e2b1;
const randomBits = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return seed | 0;
};
const keys = (count: number) => Int32Array.from({ length: count }, randomBits);
const pieceKeysLow = keys(16 * 128);
const pieceKeysHigh = keys(16 * 128);
const rightsKeysLow = keys(16);
const rightsKeysHigh = keys(16);
const passantKeysLow = keys(128);
const passantKeysHigh = keys(128);
const [blackLow, blackHigh] = keys(2) as unknown as [number, number];

const PIECE_LETTERS = ' pnbrqk';
const squareName = (square: number) => 'abcdefgh'.charAt(square & 7) + ((square >> 4) + 1);
const squareNumber = (name: string) => name.charCodeAt(0) - 97 + (Number(name[1]) - 1) * 16;

export const toUci = (move: PackedMove) =>
  squareName(fromOf(move)) + squareName(toOf(move)) + PIECE_LETTERS.charAt(promotionOf(move)).trim();

export class Position {
  readonly squares = new Uint8Array(128);
  readonly kings = new Uint8Array(2);
  side: Side = WHITE;
  /** Half moves since the last capture or pawn move. */
  quietPlies = 0;
  keyLow = 0;
  keyHigh = 0;
  private rights = 0;
  /** The square behind a pawn that just made a double step, or -1. */
  private passant = -1;
  /** Six numbers per move played: captured piece, rights, passant, quietPlies and both key halves. */
  private readonly past: number[] = [];

  constructor(fen: string) {
    const [board = '', turn, castling = '-', passant = '-', quiet = '0'] = fen.split(' ');
    let square = 0x70;
    for (const letter of board) {
      if (letter === '/') square -= 24;
      else if (letter >= '1' && letter <= '8') square += Number(letter);
      else {
        const type = PIECE_LETTERS.indexOf(letter.toLowerCase());
        const side = letter === letter.toLowerCase() ? BLACK : WHITE;
        this.put(square, type | (side * BLACK_BIT));
        if (type === KING) this.kings[side] = square;
        square += 1;
      }
    }
    for (const [index, letter] of [...'KQkq'].entries()) {
      if (castling.includes(letter)) this.rights |= 1 << index;
    }
    this.keyLow ^= rightsKeysLow[this.rights]!;
    this.keyHigh ^= rightsKeysHigh[this.rights]!;
    if (turn === 'b') this.passTurn();
    if (passant !== '-') this.setPassant(squareNumber(passant));
    this.quietPlies = Number(quiet);
  }

  /** All moves that follow the movement rules, including ones that leave the own king in check. */
  moves(capturesOnly = false): PackedMove[] {
    const { squares, side } = this;
    const list: PackedMove[] = [];
    for (let from = 0; from < 120; from++) {
      if (from & 0x88) {
        from += 7;
        continue;
      }
      const piece = squares[from]!;
      if (piece === 0 || sideOf(piece) !== side) continue;
      const type = typeOf(piece);
      if (type === PAWN) this.pawnMoves(from, capturesOnly, list);
      else {
        const slides = type >= BISHOP && type <= QUEEN;
        const steps =
          type === KNIGHT ? KNIGHT_STEPS : type === BISHOP ? DIAGONALS : type === ROOK ? STRAIGHTS : ALL_DIRECTIONS;
        for (const step of steps) {
          for (let to = from + step; !(to & 0x88); to += step) {
            const target = squares[to]!;
            if (target !== 0) {
              if (sideOf(target) !== side) list.push(pack(from, to));
              break;
            }
            if (!capturesOnly) list.push(pack(from, to));
            if (!slides) break;
          }
        }
        if (type === KING && !capturesOnly) this.castlingMoves(from, list);
      }
    }
    return list;
  }

  /** Plays a move. Returns false, with the move already taken back, if it leaves the own king in check. */
  play(move: PackedMove): boolean {
    const { squares, side } = this;
    const from = fromOf(move);
    const to = toOf(move);
    const kind = kindOf(move);
    const piece = squares[from]!;
    const captured = kind === EN_PASSANT ? PAWN | ((side ^ 1) * BLACK_BIT) : squares[to]!;
    this.past.push(captured, this.rights, this.passant, this.quietPlies, this.keyLow, this.keyHigh);

    this.quietPlies = captured !== 0 || typeOf(piece) === PAWN ? 0 : this.quietPlies + 1;
    this.remove(from);
    if (kind === EN_PASSANT) this.remove(to ^ 16);
    else if (captured !== 0) this.remove(to);
    this.put(to, promotionOf(move) ? promotionOf(move) | (side * BLACK_BIT) : piece);
    if (typeOf(piece) === KING) this.kings[side] = to;
    if (kind === CASTLE) {
      const [rookFrom, rookTo] = to > from ? [to + 1, to - 1] : [to - 2, to + 1];
      const rook = squares[rookFrom]!;
      this.remove(rookFrom);
      this.put(rookTo, rook);
    }

    const rights = this.rights & rightsKept[from]! & rightsKept[to]!;
    this.keyLow ^= rightsKeysLow[this.rights]! ^ rightsKeysLow[rights]!;
    this.keyHigh ^= rightsKeysHigh[this.rights]! ^ rightsKeysHigh[rights]!;
    this.rights = rights;
    this.clearPassant();
    this.passTurn();
    if (kind === DOUBLE_STEP) this.setPassant((from + to) >> 1);

    if (this.attacked(this.kings[side]!, this.side)) {
      this.takeBack(move);
      return false;
    }
    return true;
  }

  takeBack(move: PackedMove): void {
    const { squares, past } = this;
    const from = fromOf(move);
    const to = toOf(move);
    const kind = kindOf(move);
    this.keyHigh = past.pop()!;
    this.keyLow = past.pop()!;
    this.quietPlies = past.pop()!;
    this.passant = past.pop()!;
    this.rights = past.pop()!;
    const captured = past.pop()!;
    this.side = (this.side ^ 1) as Side;

    const piece = promotionOf(move) ? PAWN | (this.side * BLACK_BIT) : squares[to]!;
    squares[from] = piece;
    squares[to] = kind === EN_PASSANT ? 0 : captured;
    if (kind === EN_PASSANT) squares[to ^ 16] = captured;
    if (typeOf(piece) === KING) this.kings[this.side] = from;
    if (kind === CASTLE) {
      const [rookFrom, rookTo] = to > from ? [to + 1, to - 1] : [to - 2, to + 1];
      squares[rookFrom] = squares[rookTo]!;
      squares[rookTo] = 0;
    }
  }

  /** Gives the turn away, which the search uses to see whether a position is good without moving. */
  playNothing(): void {
    this.past.push(0, this.rights, this.passant, this.quietPlies, this.keyLow, this.keyHigh);
    this.clearPassant();
    this.quietPlies += 1;
    this.passTurn();
  }

  takeBackNothing(): void {
    const { past } = this;
    this.keyHigh = past.pop()!;
    this.keyLow = past.pop()!;
    this.quietPlies = past.pop()!;
    this.passant = past.pop()!;
    this.rights = past.pop()!;
    past.pop();
    this.side = (this.side ^ 1) as Side;
  }

  inCheck(): boolean {
    return this.attacked(this.kings[this.side]!, (this.side ^ 1) as Side);
  }

  isCapture(move: PackedMove): boolean {
    return this.squares[toOf(move)] !== 0 || kindOf(move) === EN_PASSANT;
  }

  /** Whether this position occurred before, as far back as the last capture or pawn move. */
  isRepetition(): boolean {
    const { past, keyLow, keyHigh } = this;
    const oldest = Math.max(0, past.length - this.quietPlies * 6);
    for (let index = past.length - 12; index >= oldest; index -= 12) {
      if (past[index + 4] === keyLow && past[index + 5] === keyHigh) return true;
    }
    return false;
  }

  attacked(square: number, by: Side): boolean {
    const { squares } = this;
    const colour = by * BLACK_BIT;
    const pawnRow = by === WHITE ? square - 16 : square + 16;
    if (!((pawnRow - 1) & 0x88) && squares[pawnRow - 1] === (PAWN | colour)) return true;
    if (!((pawnRow + 1) & 0x88) && squares[pawnRow + 1] === (PAWN | colour)) return true;
    for (const step of KNIGHT_STEPS) {
      if (!((square + step) & 0x88) && squares[square + step] === (KNIGHT | colour)) return true;
    }
    return (
      this.attackedAlong(square, DIAGONALS, BISHOP | colour, colour) ||
      this.attackedAlong(square, STRAIGHTS, ROOK | colour, colour)
    );
  }

  private attackedAlong(square: number, directions: number[], slider: number, colour: number): boolean {
    const { squares } = this;
    for (const step of directions) {
      let target = square + step;
      if (target & 0x88) continue;
      if (squares[target] === (KING | colour)) return true;
      while (!(target & 0x88) && squares[target] === 0) target += step;
      if (target & 0x88) continue;
      if (squares[target] === slider || squares[target] === (QUEEN | colour)) return true;
    }
    return false;
  }

  private pawnMoves(from: number, capturesOnly: boolean, list: PackedMove[]): void {
    const { squares, side } = this;
    const forward = side === WHITE ? 16 : -16;
    const lastRank = side === WHITE ? 7 : 0;
    const startRank = side === WHITE ? 1 : 6;
    const add = (to: number) => {
      if (to >> 4 === lastRank) {
        for (let type = QUEEN; type >= KNIGHT; type--) list.push(pack(from, to, type));
      } else list.push(pack(from, to));
    };

    const ahead = from + forward;
    if (squares[ahead] === 0) {
      if (!capturesOnly || ahead >> 4 === lastRank) add(ahead);
      if (!capturesOnly && from >> 4 === startRank && squares[ahead + forward] === 0) {
        list.push(pack(from, ahead + forward, 0, DOUBLE_STEP));
      }
    }
    for (const to of [ahead - 1, ahead + 1]) {
      if (to & 0x88) continue;
      const target = squares[to]!;
      if (target !== 0 && sideOf(target) !== side) add(to);
      else if (to === this.passant) list.push(pack(from, to, 0, EN_PASSANT));
    }
  }

  private castlingMoves(king: number, list: PackedMove[]): void {
    const { squares, side, rights } = this;
    const enemy = (side ^ 1) as Side;
    const short = side === WHITE ? WHITE_SHORT : BLACK_SHORT;
    const long = side === WHITE ? WHITE_LONG : BLACK_LONG;
    if (!(rights & (short | long)) || this.attacked(king, enemy)) return;
    if (rights & short && !squares[king + 1] && !squares[king + 2] && !this.attacked(king + 1, enemy)) {
      list.push(pack(king, king + 2, 0, CASTLE));
    }
    if (
      rights & long &&
      !squares[king - 1] &&
      !squares[king - 2] &&
      !squares[king - 3] &&
      !this.attacked(king - 1, enemy)
    ) {
      list.push(pack(king, king - 2, 0, CASTLE));
    }
  }

  private put(square: number, piece: number): void {
    this.squares[square] = piece;
    this.keyLow ^= pieceKeysLow[piece * 128 + square]!;
    this.keyHigh ^= pieceKeysHigh[piece * 128 + square]!;
  }

  private remove(square: number): void {
    const piece = this.squares[square]!;
    this.keyLow ^= pieceKeysLow[piece * 128 + square]!;
    this.keyHigh ^= pieceKeysHigh[piece * 128 + square]!;
    this.squares[square] = 0;
  }

  private passTurn(): void {
    this.side = (this.side ^ 1) as Side;
    this.keyLow ^= blackLow;
    this.keyHigh ^= blackHigh;
  }

  /** Remembered only if a pawn can really take, so that equal positions get equal keys. */
  private setPassant(square: number): void {
    const pawn = PAWN | (this.side * BLACK_BIT);
    const row = this.side === WHITE ? square - 16 : square + 16;
    const canTake = [row - 1, row + 1].some((from) => !(from & 0x88) && this.squares[from] === pawn);
    if (!canTake) return;
    this.passant = square;
    this.keyLow ^= passantKeysLow[square]!;
    this.keyHigh ^= passantKeysHigh[square]!;
  }

  private clearPassant(): void {
    if (this.passant < 0) return;
    this.keyLow ^= passantKeysLow[this.passant]!;
    this.keyHigh ^= passantKeysHigh[this.passant]!;
    this.passant = -1;
  }
}
