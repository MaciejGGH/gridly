import test from 'node:test';
import assert from 'node:assert/strict';
import { neighbours, countAt, reveal, solvable, newBoard } from '../src/games/minesweeper/board.js';

function seeded(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

test('neighbours stay on the board', () => {
  assert.deepEqual(neighbours(0, 3), [1, 3, 4]);
  assert.equal(neighbours(4, 3).length, 8);
  assert.deepEqual(neighbours(5, 3), [1, 2, 4, 7, 8]);
});

test('opening a zero opens the area around it, but not mines', () => {
  const mines = new Set([8]);
  assert.deepEqual([...reveal(0, mines, 3)].sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual([...reveal(4, mines, 3)], [4]);
});

test('a board that needs a guess is rejected', () => {
  // The mine is in one of the two corner cells, and no number can tell which.
  assert.equal(solvable(new Set([3, 4]), 3, 2), false);
});

test('every board has a safe start and is cleared by logic', () => {
  for (const [size, count] of [[8, 10], [10, 15], [12, 25]]) {
    for (let seed = 1; seed <= 30; seed++) {
      const { mines, start } = newBoard(size, count, seeded(seed));
      assert.equal(mines.size, count);
      assert.ok(!mines.has(start));
      assert.equal(countAt(start, mines, size), 0);
      assert.ok(solvable(mines, size, start), `size ${size}, seed ${seed}`);
    }
  }
});
