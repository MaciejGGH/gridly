import test from 'node:test';
import assert from 'node:assert/strict';
import { clue, solveLine, solve, toPuzzle, isSolved } from '../src/games/nonograms/board.js';
import { PICTURES } from '../src/games/nonograms/pictures.js';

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

test('each size has ten different pictures of that size', () => {
  for (const [size, pictures] of Object.entries(PICTURES)) {
    assert.equal(new Set(pictures.map((p) => p.rows.join())).size, 10, `size ${size}`);
    for (const { name, rows } of pictures) {
      assert.deepEqual(rows.map((row) => row.length), Array(Number(size)).fill(Number(size)), name);
      assert.match(rows.join(''), /^[#.]+$/, name);
    }
  }
});

test('every picture is solved by logic alone', () => {
  for (const [size, pictures] of Object.entries(PICTURES)) {
    for (const picture of pictures) {
      const puzzle = toPuzzle(picture);
      assert.deepEqual(solve(puzzle.rows, puzzle.columns), puzzle.answer, `${picture.name} ${size}`);
      assert.ok(isSolved(puzzle.answer, puzzle), `${picture.name} ${size}`);
    }
  }
});

test('small pictures have no second answer', () => {
  for (const picture of PICTURES[5]) assert.equal(answers(toPuzzle(picture)).length, 1, picture.name);
});
