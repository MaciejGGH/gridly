import test from 'node:test';
import assert from 'node:assert/strict';
import { clue, solveLine, solve, newPuzzle, isSolved } from '../src/games/nonograms/board.js';

function seeded(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

test('a clue lists the filled runs', () => {
  assert.deepEqual(clue([1, 1, 1, 0, 1]), [3, 1]);
  assert.deepEqual(clue([0, 0, 0]), []);
});

test('a line fills only what is certain', () => {
  assert.deepEqual(solveLine([-1, -1, -1, -1, -1], [3]), [-1, -1, 1, -1, -1]);
  assert.deepEqual(solveLine([-1, -1, -1, -1, -1], [3, 1]), [1, 1, 1, 0, 1]);
  assert.deepEqual(solveLine([-1, -1, -1], []), [0, 0, 0]);
});

test('a puzzle with two answers is not solved by guessing', () => {
  assert.deepEqual(solve([[1], [1]], [[1], [1]]), [-1, -1, -1, -1]);
});

// Tries every grid, so it does not rely on the line solver. Small sizes only.
function answers(puzzle) {
  const size = puzzle.rows.length;
  const rows = puzzle.rows.map((runs) => [...Array(2 ** size).keys()]
    .map((bits) => Array.from({ length: size }, (_, i) => (bits >> i) & 1))
    .filter((line) => String(clue(line)) === String(runs)));
  const found = [];
  (function place(grid, row) {
    if (row === size) {
      if (isSolved(grid, puzzle)) found.push(grid);
      return;
    }
    for (const line of rows[row]) place([...grid, ...line], row + 1);
  })([], 0);
  return found;
}

test('generated puzzles have exactly one answer', () => {
  for (let seed = 1; seed <= 100; seed++) {
    assert.equal(answers(newPuzzle(5, seeded(seed))).length, 1, `seed ${seed}`);
  }
});

test('every size is solved by logic alone', () => {
  for (const size of [5, 8, 10]) {
    for (let seed = 1; seed <= 30; seed++) {
      const puzzle = newPuzzle(size, seeded(seed));
      const grid = solve(puzzle.rows, puzzle.columns);
      assert.ok(!grid.includes(-1), `size ${size}, seed ${seed}`);
      assert.ok(isSolved(grid, puzzle), `size ${size}, seed ${seed}`);
    }
  }
});
