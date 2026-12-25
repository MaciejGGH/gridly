import test from 'node:test';
import assert from 'node:assert/strict';
import { newBoard, solve, conflicts, isSolved } from '../src/games/queens/board.js';

function seeded(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

function pieces(regions, size, region) {
  const cells = new Set(regions.flatMap((r, i) => (r === region ? [i] : [])));
  let count = 0;
  while (cells.size) {
    count++;
    const queue = [cells.values().next().value];
    cells.delete(queue[0]);
    for (const at of queue) {
      for (const next of [at - size, at + size, at % size ? at - 1 : -1, at % size < size - 1 ? at + 1 : -1]) {
        if (cells.delete(next)) queue.push(next);
      }
    }
  }
  return count;
}

test('every board has one solution and connected regions', () => {
  for (const size of [6, 7, 8]) {
    for (let seed = 1; seed <= 100; seed++) {
      const regions = newBoard(size, seeded(seed));
      const solutions = solve(regions, size);
      assert.equal(solutions.length, 1, `size ${size}, seed ${seed}`);
      assert.ok(isSolved(solutions[0], regions, size));
      for (let region = 0; region < size; region++) assert.equal(pieces(regions, size, region), 1);
    }
  }
});

test('each rule is checked', () => {
  const size = 6;
  const regions = Array.from({ length: 36 }, (_, i) => Math.floor(i / 6));
  regions[20] = 0;
  const broken = (a, b) => conflicts([a, b], regions, size).size === 2;
  assert.ok(broken(0, 4), 'row');
  assert.ok(broken(0, 24), 'column');
  assert.ok(broken(0, 20), 'region');
  assert.ok(broken(7, 14), 'diagonal touch');
  assert.ok(!broken(0, 8), 'a knight move apart is fine');
  assert.ok(!broken(0, 14), 'a shared long diagonal is fine');
  assert.ok(!isSolved([0, 8], regions, size), 'too few queens');
});
