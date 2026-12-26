import { createChoices } from '../../choices.js';
import { score } from './score.js';
import { ANSWERS, WORDS } from './words.js';

const LENGTH = 5;
const TRIES = 6;
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const RANK = { miss: 1, near: 2, hit: 3 };
const NAMES = { hit: 'right spot', near: 'elsewhere in the word', miss: 'not in the word' };

let cleanup = null;

const formatTime = (ms) => `${(ms / 1000).toFixed(1)} s`;

function keyboard() {
  const key = (value, label = value, name = '') =>
    `<button type="button" class="key" data-key="${value}"${name ? ` aria-label="${name}"` : ''}>${label}</button>`;
  return ROWS.map((letters, row) => {
    const keys = [...letters].map((letter) => key(letter));
    if (row === ROWS.length - 1) {
      keys.unshift(key('Enter', 'Enter'));
      keys.push(key('Backspace', '⌫', 'Delete letter'));
    }
    return `<div class="keys">${keys.join('')}</div>`;
  }).join('');
}

function start(container, { scores }) {
  let round = 1;
  let answer, guesses, typed, done, replay, elapsed, since, ticker;

  container.innerHTML = `
    <div class="clues">
      <p class="rules">Green square: right spot. Orange circle: elsewhere in the word.</p>
      <div class="toolbar">
        <button type="button" data-action="restart">Restart</button>
        <button type="button" data-action="new">New game</button>
      </div>
      <p class="stats"><span data-stat="round"></span><span data-stat="time"></span></p>
      <div class="board" role="group" aria-label="Clues guesses"></div>
      <p class="message" role="status"></p>
      <div class="keyboard" role="group" aria-label="Keyboard">${keyboard()}</div>
      <p class="best"></p>
    </div>`;
  const find = (selector) => container.querySelector(selector);
  const board = find('.board');
  const keys = find('.keyboard');
  keys.querySelector('.key').tabIndex = 0; // choices.js returns the focus here

  const choices = createChoices(keys, {
    newRound: () => {
      round++;
      deal();
    },
    restart: () => restart(),
  });
  find('.message').after(choices.element);

  const time = () => elapsed + (since === null ? 0 : performance.now() - since);
  const showTime = () => { find('[data-stat="time"]').textContent = `Time: ${formatTime(time())}`; };
  const say = (text) => { find('.message').textContent = text; };

  function pause() {
    if (since !== null) elapsed = time();
    since = null;
    clearInterval(ticker);
  }

  // The clock starts with the first letter.
  function resume() {
    if (since !== null || done || document.hidden || !(typed || guesses.length)) return;
    since = performance.now();
    ticker = setInterval(showTime, 100);
  }

  function showBest() {
    const best = scores.best(LENGTH);
    find('.best').textContent = best.time === undefined
      ? 'No best yet.'
      : `Best: ${formatTime(best.time)}, fewest guesses ${best.moves}.`;
  }

  function paint() {
    const marks = guesses.map((guess) => score(guess, answer));
    board.innerHTML = Array.from({ length: TRIES }, (_, row) => {
      const word = guesses[row] ?? (row === guesses.length ? typed : '');
      return Array.from({ length: LENGTH }, (_, i) => {
        const letter = word[i] ?? '';
        const mark = marks[row]?.[i] ?? '';
        const label = letter ? `${letter.toUpperCase()}${mark ? `, ${NAMES[mark]}` : ''}` : 'empty';
        return `<span class="tile ${mark}" role="img" aria-label="${label}">${letter}</span>`;
      }).join('');
    }).join('');

    // Each key shows the best mark its letter has had.
    const known = {};
    guesses.forEach((guess, row) => [...guess].forEach((letter, i) => {
      const mark = marks[row][i];
      if (!known[letter] || RANK[mark] > RANK[known[letter]]) known[letter] = mark;
    }));
    for (const key of keys.querySelectorAll('.key')) {
      const letter = key.dataset.key;
      if (letter.length > 1) continue;
      const mark = known[letter];
      key.className = `key ${mark ?? ''}`;
      key.setAttribute('aria-label', mark ? `${letter.toUpperCase()}, ${NAMES[mark]}` : letter.toUpperCase());
    }
  }

  /** Clears the guesses and timer, keeping the hidden word. */
  function reset() {
    pause();
    guesses = [];
    typed = '';
    elapsed = 0;
    done = false;
    choices.hide();
    keys.hidden = false;
    say('');
    find('[data-stat="round"]').textContent = `Round ${round}`;
    paint();
    showTime();
    showBest();
  }

  // A word you have had clues about can be replayed, but it sets no best.
  function restart() {
    replay ||= guesses.length > 0;
    reset();
  }

  function deal() {
    const last = answer;
    do {
      answer = ANSWERS[Math.floor(Math.random() * ANSWERS.length)];
    } while (answer === last);
    replay = false;
    reset();
  }

  function finish(won) {
    pause();
    done = true;
    if (won && !replay) scores.record(LENGTH, { time: Math.round(elapsed), moves: guesses.length });
    const word = answer.toUpperCase();
    const count = guesses.length === 1 ? '1 guess' : `${guesses.length} guesses`;
    say(won
      ? `You found ${word} in ${count}, ${formatTime(elapsed)}!`
      : `Out of tries. The word was ${word}.`);
    showTime();
    showBest();
    choices.show();
    keys.hidden = true;
  }

  function press(key) {
    if (done) return;
    if (key === 'Enter') {
      if (typed.length < LENGTH) return say('Not enough letters.');
      if (!WORDS.has(typed)) return say(`${typed.toUpperCase()} is not in the word list.`);
      const guess = typed;
      guesses.push(guess);
      typed = '';
      say('');
      paint();
      if (guess === answer || guesses.length === TRIES) finish(guess === answer);
      return;
    }
    if (key === 'Backspace') typed = typed.slice(0, -1);
    else if (typed.length < LENGTH) typed += key;
    say('');
    resume();
    paint();
  }

  keys.addEventListener('click', (event) => {
    const button = event.target.closest('.key');
    if (button) press(button.dataset.key);
  });
  // A tapped or clicked key takes no focus, so Enter on a real keyboard still sends the guess.
  keys.addEventListener('mousedown', (event) => event.preventDefault());

  const onKey = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // Enter on a focused button or link does what that control does.
    if (event.key === 'Enter' && event.target.closest('button, a')) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!/^([a-z]|Enter|Backspace)$/.test(key)) return;
    event.preventDefault();
    press(key);
  };
  document.addEventListener('keydown', onKey);

  find('[data-action="restart"]').addEventListener('click', restart);
  find('[data-action="new"]').addEventListener('click', deal);

  const onVisibility = () => (document.hidden ? pause() : resume());
  document.addEventListener('visibilitychange', onVisibility);
  cleanup = () => {
    pause();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
  };

  since = null;
  deal();
}

function stop() {
  cleanup?.();
  cleanup = null;
}

export default {
  id: 'clues',
  name: 'Clues',
  color: '#9fbb98',
  icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M5 2h14a3 3 0 013 3v14a3 3 0 01-3 3H5a3 3 0 01-3-3V5a3 3 0 013-3zm5.800 4L7 18h2.400l.8-2.800h3.600l.8 2.800H17L13.200 6zM12 8.800l1.200 4.400h-2.400z"/></svg>',
  description: 'Find the hidden five-letter word in six tries.',
  start,
  stop,
};
