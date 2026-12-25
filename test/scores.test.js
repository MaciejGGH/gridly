import test from 'node:test';
import assert from 'node:assert/strict';
import { createScores } from '../src/scores.js';

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

test('keeps the lowest value of each result, per variant', () => {
  const scores = createScores('circuit', memory());
  scores.record(4, { time: 900, moves: 20 });
  scores.record(4, { time: 1200, moves: 12 });
  assert.deepEqual(scores.best(4), { time: 900, moves: 12 });
  assert.deepEqual(scores.best(5), {});
});

test('works without storage', () => {
  const scores = createScores('circuit', null);
  assert.doesNotThrow(() => scores.record(4, { time: 1 }));
  assert.deepEqual(scores.best(4), {});
});
