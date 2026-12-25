import test from 'node:test';
import assert from 'node:assert/strict';
import { N, E, S, W, rotate, solvedBoard, powered, isSolved, newBoard, sourceIndex } from '../src/games/circuit/board.js';

function seeded(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

const rotations = (mask) => [mask, rotate(mask), rotate(rotate(mask)), rotate(rotate(rotate(mask)))];
const ends = (tiles) => tiles.reduce((sum, m) => sum + [N, E, S, W].filter((b) => m & b).length, 0);

test('rotate turns clockwise and returns after four turns', () => {
  assert.equal(rotate(N), E);
  assert.equal(rotate(W), N);
  for (let mask = 0; mask < 16; mask++) assert.equal(rotate(rotations(mask)[3]), mask);
});

test('generated boards are trees that power every tile', () => {
  for (const size of [4, 5, 7]) {
    for (let seed = 1; seed <= 200; seed++) {
      const tiles = solvedBoard(size, seeded(seed));
      assert.ok(isSolved(tiles, size), `size ${size}, seed ${seed}`);
      assert.equal(ends(tiles), 2 * (size * size - 1));
    }
  }
});

test('scrambled boards can be solved and do not start solved', () => {
  for (const size of [4, 5, 7]) {
    for (let seed = 1; seed <= 200; seed++) {
      const solved = solvedBoard(size, seeded(seed));
      const tiles = newBoard(size, seeded(seed));
      assert.ok(!isSolved(tiles, size));
      tiles.forEach((mask, i) => assert.ok(rotations(mask).includes(solved[i])));
    }
  }
});

test('power needs wire on both sides of an edge', () => {
  const tiles = new Array(16).fill(0);
  const source = sourceIndex(4);
  tiles[source] = E;
  assert.deepEqual([...powered(tiles, 4)], [source]);
  tiles[source + 1] = W;
  assert.deepEqual([...powered(tiles, 4)], [source, source + 1]);
});

test('power does not wrap around the board edge', () => {
  const tiles = new Array(16).fill(N | E | S | W);
  assert.ok(isSolved(tiles, 4));
  tiles.fill(0);
  tiles[sourceIndex(4)] = E;
  tiles[sourceIndex(4) + 1] = W | E;
  tiles[sourceIndex(4) + 2] = W;
  assert.equal(powered(tiles, 4).size, 2);
});
