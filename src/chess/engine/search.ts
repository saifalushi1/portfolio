import { PIECE_VALUES, evaluate } from './evaluate.ts';
import {
  type PackedMove,
  PAWN,
  Position,
  QUEEN,
  fromOf,
  promotionOf,
  toOf,
  toUci,
  typeOf,
} from './position.ts';
import type { Limits } from './strength.ts';

const INFINITY = 32_000;
const MATE = 31_000;
const isMateScore = (score: number) => Math.abs(score) > MATE - 500;
const MAX_PLY = 96;
/** The first moves of a game vary a little even at full strength, so that games differ. */
const OPENING_PLIES = 8;
const OPENING_MARGIN = 12;

/**
 * A search that sees a win many moves deep likes every move that keeps it, and can put off the
 * winning step for ever. From this score on, moves that make progress at once are preferred.
 */
const WINNING = 300;
const WINNING_MARGIN = 30;

const TABLE_SIZE = 1 << 18;
const EXACT = 0;
const AT_LEAST = 1;
const AT_MOST = 2;

export interface SearchResult {
  /** Coordinates such as `e2e4` or `e7e8q`. */
  move: string;
  /** For the side to move, in hundredths of a pawn. */
  score: number;
  depth: number;
  nodes: number;
}

export interface SearchRequest {
  /** The position before `moves`. */
  fen: string;
  /** Moves played since, which the search needs to see repetitions. */
  moves: string[];
  limits: Limits;
}

interface ScoredMove {
  move: PackedMove;
  score: number;
}

class OutOfTime extends Error {}

class Search {
  private readonly position: Position;
  private readonly deadline: number;
  private readonly tableKeys = new Int32Array(TABLE_SIZE);
  private readonly tableMoves = new Int32Array(TABLE_SIZE);
  private readonly tableScores = new Int16Array(TABLE_SIZE);
  private readonly tableDepths = new Int8Array(TABLE_SIZE);
  private readonly tableBounds = new Uint8Array(TABLE_SIZE);
  private readonly killers = new Int32Array(MAX_PLY * 2);
  private readonly history = new Int32Array(16 * 128);
  nodes = 0;

  constructor(position: Position, milliseconds: number) {
    this.position = position;
    this.deadline = performance.now() + milliseconds;
  }

  /**
   * Scores the legal moves, best first. The best score and those less than `margin` below it are
   * exact. Any other is only a limit that the move does not exceed.
   */
  root(moves: PackedMove[], depth: number, margin: number): ScoredMove[] {
    const { position } = this;
    const scored: ScoredMove[] = [];
    let best = -INFINITY;
    for (const move of moves) {
      const floor = Math.max(best - margin, -INFINITY);
      position.play(move);
      let score: number;
      try {
        score =
          best === -INFINITY
            ? -this.visit(depth - 1, -INFINITY, INFINITY, 1, true)
            : -this.visit(depth - 1, -floor - 1, -floor, 1, true);
        if (best !== -INFINITY && score > floor) score = -this.visit(depth - 1, -INFINITY, -floor, 1, true);
      } finally {
        position.takeBack(move);
      }
      best = Math.max(best, score);
      scored.push({ move, score });
    }
    return scored.sort((a, b) => b.score - a.score);
  }

  private visit(depth: number, alpha: number, beta: number, ply: number, mayPass: boolean): number {
    const { position } = this;
    if (position.quietPlies >= 100 || position.isRepetition()) return 0;
    const checked = position.inCheck();
    if (checked) depth += 1;
    if (depth <= 0 || ply >= MAX_PLY - 1) return this.settle(alpha, beta, ply);
    this.countNode();

    // A shorter mate found elsewhere cannot be improved here.
    alpha = Math.max(alpha, ply - MATE);
    beta = Math.min(beta, MATE - ply - 1);
    if (alpha >= beta) return alpha;

    const slot = position.keyLow & (TABLE_SIZE - 1);
    const known = this.tableKeys[slot] === position.keyHigh;
    const knownMove = known ? this.tableMoves[slot]! : 0;
    const narrow = beta - alpha === 1;
    if (known && narrow && this.tableDepths[slot]! >= depth) {
      const stored = this.tableScores[slot]!;
      const score = isMateScore(stored) ? stored - Math.sign(stored) * ply : stored;
      const bound = this.tableBounds[slot];
      if (bound === EXACT || (bound === AT_LEAST ? score >= beta : score <= alpha)) return score;
    }

    // If passing the turn still beats beta, a real move will too. Unsafe with only pawns left.
    if (mayPass && narrow && !checked && depth >= 3 && this.hasPieces() && evaluate(position) >= beta) {
      position.playNothing();
      const score = -this.visit(depth - 3 - (depth >> 2), -beta, 1 - beta, ply + 1, false);
      position.takeBackNothing();
      if (score >= beta) return isMateScore(score) ? beta : score;
    }

    const firstAlpha = alpha;
    let best = -INFINITY;
    let bestMove = 0;
    let played = 0;
    const moves = position.moves();
    const order = this.rate(moves, knownMove, ply);
    for (let index = 0; index < moves.length; index++) {
      const move = takeHighest(moves, order, index);
      const loud = position.isCapture(move) || promotionOf(move) !== 0;
      if (!position.play(move)) continue;
      played += 1;

      let score: number;
      if (played === 1) score = -this.visit(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        // Late quiet moves are rarely best, so they get a shallower first look.
        const reduce = depth >= 3 && played > 3 && !loud && !checked ? 1 + (played > 10 ? 1 : 0) : 0;
        score = -this.visit(depth - 1 - reduce, -alpha - 1, -alpha, ply + 1, true);
        if (reduce && score > alpha) score = -this.visit(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (score > alpha && score < beta) score = -this.visit(depth - 1, -beta, -alpha, ply + 1, true);
      }
      position.takeBack(move);

      if (score > best) {
        best = score;
        bestMove = move;
      }
      alpha = Math.max(alpha, score);
      if (alpha >= beta) {
        if (!loud) this.rememberQuiet(move, depth, ply);
        break;
      }
    }
    if (played === 0) return checked ? ply - MATE : 0;

    this.tableKeys[slot] = position.keyHigh;
    this.tableMoves[slot] = bestMove;
    this.tableScores[slot] = isMateScore(best) ? best + Math.sign(best) * ply : best;
    this.tableDepths[slot] = depth;
    this.tableBounds[slot] = best >= beta ? AT_LEAST : best > firstAlpha ? EXACT : AT_MOST;
    return best;
  }

  /** Follows captures until the position is quiet, so that no exchange is judged halfway. */
  private settle(alpha: number, beta: number, ply: number): number {
    this.countNode();
    const { position } = this;
    const checked = position.inCheck();
    let best = checked ? ply - MATE : evaluate(position);
    if (best >= beta || ply >= MAX_PLY - 1) return best;
    alpha = Math.max(alpha, best);

    const quietScore = best;
    const moves = position.moves(!checked);
    const order = this.rate(moves, 0, ply);
    for (let index = 0; index < moves.length; index++) {
      const move = takeHighest(moves, order, index);
      if (!checked) {
        const gain = PIECE_VALUES[typeOf(position.squares[toOf(move)]!) || PAWN]!;
        const promotion = promotionOf(move);
        if (promotion !== 0 && promotion !== QUEEN) continue;
        if (promotion === 0 && quietScore + gain + 180 < alpha) continue;
      }
      if (!position.play(move)) continue;
      const score = -this.settle(-beta, -alpha, ply + 1);
      position.takeBack(move);
      best = Math.max(best, score);
      alpha = Math.max(alpha, score);
      if (alpha >= beta) break;
    }
    return best;
  }

  private rate(moves: PackedMove[], first: PackedMove, ply: number): number[] {
    const { squares } = this.position;
    const killer = this.killers[ply * 2];
    const olderKiller = this.killers[ply * 2 + 1];
    return moves.map((move) => {
      if (move === first) return 1e9;
      const attacker = squares[fromOf(move)]!;
      const target = squares[toOf(move)]!;
      const promotion = PIECE_VALUES[promotionOf(move)]!;
      if (target !== 0 || promotion !== 0) {
        return 1e8 + (PIECE_VALUES[typeOf(target)]! + promotion) * 16 - PIECE_VALUES[typeOf(attacker)]!;
      }
      if (move === killer) return 9e7;
      if (move === olderKiller) return 8e7;
      return this.history[attacker * 128 + toOf(move)]!;
    });
  }

  private rememberQuiet(move: PackedMove, depth: number, ply: number): void {
    if (this.killers[ply * 2] !== move) {
      this.killers[ply * 2 + 1] = this.killers[ply * 2]!;
      this.killers[ply * 2] = move;
    }
    const slot = this.position.squares[fromOf(move)]! * 128 + toOf(move);
    this.history[slot] = Math.min(this.history[slot]! + depth * depth, 7e7);
  }

  private hasPieces(): boolean {
    const { squares, side } = this.position;
    for (let square = 0; square < 120; square++) {
      const piece = squares[square]!;
      if (!(square & 0x88) && piece >> 3 === side && typeOf(piece) > PAWN && typeOf(piece) <= QUEEN) return true;
    }
    return false;
  }

  private countNode(): void {
    this.nodes += 1;
    if ((this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new OutOfTime();
  }
}

/** Moves the highest rated of the remaining moves to `index`. Most nodes end before a full sort pays off. */
function takeHighest(moves: PackedMove[], order: number[], index: number): PackedMove {
  let highest = index;
  for (let other = index + 1; other < moves.length; other++) {
    if (order[other]! > order[highest]!) highest = other;
  }
  const move = moves[highest]!;
  moves[highest] = moves[index]!;
  moves[index] = move;
  order[highest] = order[index]!;
  return move;
}

export function legalMoves(position: Position): PackedMove[] {
  return position.moves().filter((move) => {
    const legal = position.play(move);
    if (legal) position.takeBack(move);
    return legal;
  });
}

const playUci = (position: Position, uci: string) => {
  const move = legalMoves(position).find((candidate) => toUci(candidate) === uci);
  if (move === undefined) throw new Error(`${uci} is not legal here`);
  position.play(move);
};

const positionAfter = (fen: string, moves: string[]) => {
  const position = new Position(fen);
  for (const move of moves) playUci(position, move);
  return position;
};

function mostProgress(position: Position, choices: ScoredMove[]): ScoredMove {
  const progress = ({ move, score }: ScoredMove) => {
    position.play(move);
    const gained = -evaluate(position);
    position.takeBack(move);
    return score + gained / 2;
  };
  return choices
    .map((choice) => ({ choice, progress: progress(choice) }))
    .reduce((a, b) => (b.progress > a.progress ? b : a)).choice;
}

/** Finds a move for the side to move, or undefined when the game is over. */
export function findMove(
  { fen, moves, limits }: SearchRequest,
  random: () => number = Math.random,
): SearchResult | undefined {
  const position = positionAfter(fen, moves);
  const legal = legalMoves(position);
  if (legal.length === 0) return undefined;

  const slip = limits.slip && random() < limits.slip.chance ? limits.slip.margin : 0;
  const openingMargin = moves.length < OPENING_PLIES ? OPENING_MARGIN : 0;
  const usualMargin = Math.max(limits.margin, slip, openingMargin);

  // Starting from a random order spreads the choice between equal moves.
  let scored = legal
    .map((move) => ({ move, score: 0, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ move, score }) => ({ move, score }));
  let depth = 0;
  let margin = usualMargin;
  const search = new Search(position, limits.milliseconds);
  try {
    while (depth < limits.depth && (legal.length > 1 || depth === 0)) {
      margin = scored[0]!.score > WINNING ? Math.max(usualMargin, WINNING_MARGIN) : usualMargin;
      scored = search.root(scored.map(({ move }) => move), depth + 1, margin);
      depth += 1;
      if (isMateScore(scored[0]!.score)) break;
    }
  } catch (error) {
    if (!(error instanceof OutOfTime)) throw error;
  }

  const best = scored[0]!;
  // A move that scores just at the edge may be far worse: see `root`.
  const choices = isMateScore(best.score)
    ? [best]
    : scored.filter((choice) => choice === best || choice.score > best.score - margin);
  const { move, score } =
    best.score > WINNING && !slip
      ? // A search that ran out of time leaves its position in the middle of a line.
        mostProgress(positionAfter(fen, moves), choices)
      : choices[Math.floor(random() * choices.length)]!;
  return { move: toUci(move), score, depth, nodes: search.nodes };
}
