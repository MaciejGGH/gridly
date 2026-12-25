import test from 'node:test';
import assert from 'node:assert/strict';
import { score } from '../src/games/clues/score.js';
import { ANSWERS, WORDS } from '../src/games/clues/words.js';

const marks = (guess, answer) => score(guess, answer).map((mark) => ({ hit: 'G', near: 'O', miss: '-' })[mark]).join('');

test('letters are marked by position', () => {
  assert.equal(marks('house', 'house'), 'GGGGG');
  assert.equal(marks('bread', 'house'), '--O--');
  assert.equal(marks('shore', 'house'), 'OOO-G');
});

test('a repeated letter is marked only as often as the word has it', () => {
  assert.equal(marks('geese', 'those'), '---GG');
  assert.equal(marks('eerie', 'there'), 'O-O-G');
  assert.equal(marks('apple', 'paper'), 'OOG-O');
});

test('every hidden word is an accepted guess, listed once', () => {
  assert.ok(ANSWERS.length >= 200);
  assert.equal(new Set(ANSWERS).size, ANSWERS.length);
  for (const word of ANSWERS) assert.ok(WORDS.has(word), word);
  for (const word of WORDS) assert.match(word, /^[a-z]{5}$/);
});
