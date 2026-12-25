import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import type { Square } from 'chess.js';
import { Game, toBoardMove } from '../../src/chess/game.ts';
import { describeEnding, describeMove } from '../../src/chess/words.ts';

const saved = new Map<string, string>();
const storage = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
};
Object.defineProperty(globalThis, 'sessionStorage', { value: storage, configurable: true });

beforeEach(() => saved.clear());

const white = { side: 'w', strength: 'medium' } as const;
const black = { side: 'b', strength: 'easy' } as const;

test('castling moves the rook too', () => {
  const kingside = new Game(white, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5']).play('O-O');
  assert.deepEqual(toBoardMove(kingside).rook, { from: 'h1', to: 'f1' });
  assert.equal(describeMove(kingside), 'Castles on the king’s side');

  const queenside = new Game(white, ['d2d4', 'd7d5', 'b1c3', 'b8c6', 'c1f4', 'c8f5', 'd1d2', 'd8d7', 'a2a3']).play('O-O-O');
  assert.deepEqual(toBoardMove(queenside).rook, { from: 'a8', to: 'd8' });
});

test('a pawn taken in passing leaves from the square it stood on', () => {
  const move = new Game(white, ['e2e4', 'a7a6', 'e4e5', 'd7d5']).play({ from: 'e5', to: 'd6' });
  assert.deepEqual(toBoardMove(move).taken, { square: 'd5' as Square, type: 'p' });
  assert.equal(describeMove(move), 'Pawn from e5 to d6, takes pawn in passing');
});

test('a promotion says what the pawn becomes', () => {
  const game = new Game(white, ['a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'h7h6', 'a6a7', 'h6h5']);
  const move = game.play({ from: 'a7', to: 'b8', promotion: 'n' });
  assert.equal(toBoardMove(move).promotion, 'n');
  assert.equal(describeMove(move), 'Pawn from a7 to b8, takes knight, becomes a knight');
});

test('taking back returns to a turn of the visitor', () => {
  const answered = new Game(white, ['e2e4', 'e7e5']);
  assert.equal(answered.takeBack().length, 2);
  assert.equal(answered.canTakeBack, false);

  const waiting = new Game(white, ['e2e4']);
  assert.equal(waiting.takeBack().length, 1);

  const asBlack = new Game(black, ['e2e4', 'e7e5', 'g1f3']);
  assert.equal(asBlack.takeBack().length, 2);
  assert.deepEqual(asBlack.notation, ['e4']);
  assert.equal(asBlack.canTakeBack, false);
});

test('the game of this tab goes on where it was', () => {
  const game = new Game(black, ['e2e4', 'c7c5']);
  game.save();
  const restored = Game.restore();
  assert.deepEqual([restored.side, restored.strength, restored.notation], ['b', 'easy', ['e4', 'c5']]);
});

test('a damaged saved game starts a new one', () => {
  for (const value of ['', '{', 'null', '{"side":"w","strength":"easy","moves":["e2e5"]}', '{"side":"x"}']) {
    saved.set('chess-game', value);
    const game = Game.restore();
    assert.deepEqual([game.side, game.strength, game.notation], ['w', 'medium', []], value);
  }
});

test('every way to end is told apart', () => {
  const mate = new Game(white, ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  assert.deepEqual(mate.ending, { kind: 'checkmate', winner: 'b' });
  assert.equal(mate.isPlayersTurn, false);
  assert.equal(describeEnding(mate.ending!, 'w'), 'Checkmate. The computer won.');
  assert.equal(describeEnding(mate.ending!, 'b'), 'Checkmate. You won.');

  const there = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  assert.deepEqual(new Game(white, [...there, ...there]).ending, { kind: 'repetition' });
  assert.equal(new Game(white, there).ending, undefined);
});
