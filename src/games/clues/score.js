/**
 * Marks each letter of a guess: 'hit' is in the right spot, 'near' is elsewhere
 * in the word, 'miss' is not there. A repeated letter is marked only as often as
 * the answer has it, with right spots counted first.
 */
export function score(guess, answer) {
  const marks = [...guess].map((letter, i) => (letter === answer[i] ? 'hit' : 'miss'));
  const spare = [...answer].filter((_, i) => marks[i] !== 'hit');
  [...guess].forEach((letter, i) => {
    const at = spare.indexOf(letter);
    if (marks[i] === 'hit' || at < 0) return;
    marks[i] = 'near';
    spare.splice(at, 1);
  });
  return marks;
}
