import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, conflicts, isSolved, solve, newPuzzle } from '../src/games/sudoku/board.js';

function seeded(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

test('a repeated number is a conflict', () => {
  const grid = new Array(81).fill(0);
  grid[0] = grid[8] = 5;
  grid[40] = 5;
  assert.deepEqual([...conflicts(grid)], [0, 8]);
});

test('an empty grid is not guessed', () => {
  assert.ok(solve(new Array(81).fill(0)).every((digit) => digit === 0));
});

// Counts answers by trying numbers, without the logic solver. Stops at two.
function answers(puzzle) {
  const grid = [...puzzle];
  const options = (i) => [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .filter((d) => !UNITS.some((unit) => unit.includes(i) && unit.some((j) => grid[j] === d)));
  let found = 0;
  (function fill() {
    let best = null;
    for (let i = 0; i < 81; i++) {
      if (grid[i]) continue;
      const open = options(i);
      if (!best || open.length < best.open.length) best = { i, open };
    }
    if (!best) {
      found++;
      return;
    }
    for (const digit of best.open) {
      if (found > 1) break;
      grid[best.i] = digit;
      fill();
      grid[best.i] = 0;
    }
  })();
  return found;
}

test('puzzles have one answer, found by logic', () => {
  for (const givens of [40, 32, 17]) {
    for (let seed = 1; seed <= 20; seed++) {
      const puzzle = newPuzzle(givens, seeded(seed));
      assert.ok(isSolved(solve(puzzle)), `${givens}, seed ${seed}`);
      assert.equal(answers(puzzle), 1, `${givens}, seed ${seed}`);
    }
  }
});

test('harder levels give fewer numbers', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const count = (givens) => newPuzzle(givens, seeded(seed)).filter(Boolean).length;
    assert.equal(count(40), 40);
    assert.equal(count(32), 32);
    assert.ok(count(17) < 32, `seed ${seed}: ${count(17)}`);
  }
});
