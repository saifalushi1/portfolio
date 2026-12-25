import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import { Position, toUci } from '../../src/chess/engine/position.ts';
import { findMove, legalMoves } from '../../src/chess/engine/search.ts';
import { type Strength, strengths } from '../../src/chess/engine/strength.ts';

const seeded = (seed: number) => () => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return seed / 2_147_483_648;
};

const best = (fen: string, limits = strengths.strong, moves: string[] = []) => {
  const result = findMove({ fen, moves, limits }, seeded(7));
  assert.ok(result, fen);
  return result;
};

const countMoves = (position: Position, depth: number): number => {
  if (depth === 0) return 1;
  let total = 0;
  for (const move of position.moves()) {
    if (!position.play(move)) continue;
    total += countMoves(position, depth - 1);
    position.takeBack(move);
  }
  return total;
};

test('the number of possible games matches the published counts', () => {
  const cases: [string, number, number][] = [
    [DEFAULT_POSITION, 4, 197_281],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97_862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674_624],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422_333],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62_379],
  ];
  for (const [fen, depth, expected] of cases) assert.equal(countMoves(new Position(fen), depth), expected, fen);
});

test('playing and taking back moves restores the position key', () => {
  const position = new Position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  const before = [position.keyLow, position.keyHigh, position.squares.join()];
  countMoves(position, 3);
  assert.deepEqual([position.keyLow, position.keyHigh, position.squares.join()], before);
});

test('it mates in one at every strength', () => {
  const cases: [string, string[]][] = [
    ['6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', ['d1d8']],
    ['r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', ['h5f7']],
    ['rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', ['d8h4']],
    ['6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', ['g5f7']],
  ];
  for (const strength of Object.values(strengths)) {
    for (const [fen, moves] of cases) assert.ok(moves.includes(best(fen, strength).move), fen);
  }
});

test('it finds mates in two and three', () => {
  const cases: [string, number][] = [
    ['kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1', 2],
    ['r1b1kb1r/pppp1ppp/5q2/4n3/3KP3/2N3PN/PPP4P/R1BQ1B1R b kq - 0 1', 3],
    ['6k1/pp4p1/2p5/2bp4/8/P5Pb/1P3rrP/2BRRN1K b - - 0 1', 2],
    ['4r1k1/pQ3pp1/7p/4q3/4r3/P7/1P2nPPP/2BR1R1K b - - 0 1', 2],
    ['7k/8/8/8/8/8/1R6/R5K1 w - - 0 1', 2],
  ];
  for (const [fen, count] of cases) {
    const game = new Chess(fen);
    const winner = game.turn();
    for (let ply = 0; ply < count * 2 - 1; ply++) game.move(best(game.fen()).move);
    assert.ok(game.isCheckmate(), `${fen} ended at ${game.fen()}`);
    assert.notEqual(game.turn(), winner);
  }
});

test('it finds winning tactics', () => {
  const cases: [string, string, string][] = [
    ['knight fork', '4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1', 'c3d5'],
    ['fork of king and queen', 'q3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7'],
    ['skewer', '8/8/8/3k3q/8/8/8/K6R w - - 0 1', 'h1h5'],
    ['deflection (Bednorz)', '2rr3k/pp3pp1/1nnqbN1p/3pN3/2pP4/2P3Q1/PPB4P/R4RK1 w - - 0 1', 'g3g6'],
  ];
  for (const [name, fen, move] of cases) assert.equal(best(fen).move, move, name);
});

test('it does not take a poisoned piece', () => {
  // Taking on d5 loses the queen to the pawn on e6.
  assert.notEqual(best('4k3/8/4p3/3p4/8/8/3Q4/3K4 w - - 0 1', strengths.medium).move, 'd2d5');
});

test('it avoids stalemate when winning and looks for it when losing', () => {
  for (const fen of ['7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'k7/2Q5/8/2K5/8/8/8/8 w - - 0 1']) {
    const game = new Chess(fen);
    const result = best(fen);
    game.move(result.move);
    assert.ok(!game.isStalemate(), fen);
  }
  // Black has to take the offered rook, which leaves White without a move.
  assert.equal(best('6rk/3R4/8/8/8/1q6/8/K7 w - - 0 1', { ...strengths.medium, margin: 0 }, []).score, 0);
});

test('it promotes, and to a knight when only that wins', () => {
  assert.equal(best('8/P1k5/8/8/8/8/8/2K5 w - - 0 1').move, 'a7a8q');
  assert.equal(best('6nr/5Ppk/7p/8/8/8/3q4/K7 w - - 0 1').move, 'f7f8n');
});

test('it promotes at once instead of putting off a sure win', () => {
  for (const strength of [strengths.medium, strengths.strong]) {
    assert.equal(best('8/P7/8/8/8/8/5k2/2K5 w - - 0 1', strength).move, 'a7a8q');
  }
});

test('a lost side takes a draw by repetition', () => {
  // White is a rook down and about to be mated, but the queen can give check for ever.
  const fen = '6k1/5p1p/5Q2/8/8/q7/1r3PPP/6K1 w - - 0 1';
  const game = new Chess(fen);
  const moves: string[] = [];
  while (!game.isGameOver() && moves.length < 40) {
    const { move } = best(fen, { ...strengths.strong, milliseconds: 200 }, moves);
    game.move(move);
    moves.push(move);
  }
  assert.ok(game.isThreefoldRepetition(), moves.join(' '));
});

test('a winning side does not repeat', () => {
  const fen = '7k/8/8/8/8/8/1R6/R5K1 w - - 90 80';
  const game = new Chess(fen);
  const moves: string[] = [];
  while (!game.isGameOver()) {
    const { move } = best(game.fen());
    game.move(move);
    moves.push(move);
  }
  assert.ok(game.isCheckmate(), moves.join(' '));
});

test('it reports no move when the game is over', () => {
  const limits = strengths.easy;
  assert.equal(findMove({ fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', moves: [], limits }), undefined);
});

test('games against itself stay legal and agree with chess.js on every move list', () => {
  const pairs: [Strength, Strength][] = [
    ['easy', 'medium'],
    ['medium', 'easy'],
    ['easy', 'easy'],
  ];
  for (let index = 0; index < 6; index++) {
    const random = seeded(index + 1);
    const players = pairs[index % pairs.length]!;
    const game = new Chess();
    const moves: string[] = [];
    while (!game.isGameOver()) {
      const position = new Position(game.fen());
      assert.deepEqual(
        legalMoves(position).map(toUci).sort(),
        game.moves({ verbose: true }).map(({ lan }) => lan).sort(),
        game.fen(),
      );
      const limits = strengths[players[moves.length % 2]!];
      const result = findMove({ fen: DEFAULT_POSITION, moves, limits: { ...limits, depth: Math.min(limits.depth, 3) } }, random);
      assert.ok(result);
      game.move(result.move);
      moves.push(result.move);
    }
  }
});

test('a move that only might be as good as the best one is never chosen', () => {
  // Moves that fail the quick look come back with a bound that often equals the best score.
  const positions = [
    DEFAULT_POSITION,
    'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
    'r2q1rk1/pp2bppp/2n1bn2/2pp4/3P4/2N1PN2/PPQ1BPPP/R1B2RK1 w - - 0 10',
  ];
  const limits = { depth: 4, milliseconds: 60_000, margin: 0 };
  for (const fen of positions) {
    for (let seed = 1; seed <= 12; seed++) {
      let state = seed;
      const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
      // Ten moves there and back, so that the freedom of the opening is over.
      const moves = fen === DEFAULT_POSITION ? ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'b1c3', 'b8c6', 'c3b1', 'c6b8'] : [];
      const played = findMove({ fen, moves, limits }, random)!;
      const answer = findMove(
        { fen, moves: [...moves, played.move], limits: { ...limits, depth: 3 } },
        random,
      )!;
      assert.ok(
        -answer.score > played.score - 60,
        `${played.move} was scored ${played.score} but is worth ${-answer.score} in ${fen}`,
      );
    }
  }
});
