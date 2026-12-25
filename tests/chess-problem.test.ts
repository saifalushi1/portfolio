import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Chess } from 'chess.js';
import { position, solution } from '../src/versions/b/problem.ts';

/** The first moves after which White mates on move two whatever Black replies. */
function keyMoves() {
  const game = new Chess(position);
  return game.moves().filter((key) => {
    game.move(key);
    const replies = game.moves();
    const forced =
      replies.length > 0 &&
      replies.every((reply) => {
        game.move(reply);
        const mates = game.moves().some((move) => move.endsWith('#'));
        game.undo();
        return mates;
      });
    game.undo();
    return forced;
  });
}

test('the problem on the plain version has exactly the printed solution', () => {
  assert.deepEqual(keyMoves(), [solution.key]);

  const game = new Chess(position);
  game.move(solution.key);
  for (const reply of game.moves()) {
    const answer = reply.startsWith('B') ? solution.bishopMoves : solution.pawnTakes;
    game.move(reply);
    assert.ok(game.moves().includes(`${answer}#`), `${answer} does not mate after ${reply}`);
    game.undo();
  }
});
