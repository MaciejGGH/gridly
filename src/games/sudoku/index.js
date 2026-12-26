import { createChoices } from '../../choices.js';
import { newPuzzle, conflicts, isSolved } from './board.js';

// Name and how many numbers are given. Hard removes as many as logic allows.
const LEVELS = { easy: ['Easy', 40], medium: ['Medium', 32], hard: ['Hard', 17] };
const ERASE = 0;
const KEYS = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };

let cleanup = null;

const formatTime = (ms) => `${(ms / 1000).toFixed(1)} s`;

function start(container, { scores }) {
  let level = 'easy';
  let round = 1;
  let puzzle, values, notes, history, buttons, focused, solved, elapsed, since, ticker;
  let selected = 1; // the number the next tap places, or ERASE
  let pencil = false;

  container.innerHTML = `
    <div class="sudoku">
      <p class="rules">Each row, column and box holds 1 to 9 once. Pick a number below, then tap the squares for it. Turn on Pencil mode to make small notes.</p>
      <div class="toolbar">
        <label>Level <select>${Object.entries(LEVELS).map(([id, [name]]) => `<option value="${id}">${name}</option>`).join('')}</select></label>
        <button type="button" data-action="undo">Undo</button>
        <button type="button" data-action="restart">Restart</button>
        <button type="button" data-action="new">New game</button>
      </div>
      <p class="stats"><span data-stat="round"></span><span data-stat="time"></span></p>
      <div class="board" role="group" aria-label="Sudoku board"></div>
      <div class="pad" role="group" aria-label="Number to place">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-number="${n}">${n}</button>`).join('')}
        <button type="button" data-number="${ERASE}">Erase</button>
      </div>
      <button type="button" class="pencil" aria-pressed="false">Pencil mode</button>
      <p class="message" role="status"></p>
      <p class="best"></p>
    </div>`;
  const find = (selector) => container.querySelector(selector);
  const board = find('.board');
  const choices = createChoices(board, {
    newRound: () => {
      round++;
      deal();
    },
    restart: () => reset(),
  });
  find('.message').after(choices.element);

  const time = () => elapsed + (since === null ? 0 : performance.now() - since);
  const showTime = () => { find('[data-stat="time"]').textContent = `Time: ${formatTime(time())}`; };

  function pause() {
    if (since !== null) elapsed = time();
    since = null;
    clearInterval(ticker);
  }

  function resume() {
    if (since !== null || solved || document.hidden) return;
    since = performance.now();
    ticker = setInterval(showTime, 100);
  }

  function showBest() {
    const [name] = LEVELS[level];
    const best = scores.best(level);
    find('.best').textContent = best.time === undefined
      ? `No best yet for ${name}.`
      : `Best for ${name}: ${formatTime(best.time)}.`;
  }

  function paint() {
    const bad = conflicts(values);
    buttons.forEach((button, i) => {
      const value = values[i];
      const marks = [...notes[i]].sort();
      button.classList.toggle('given', puzzle[i] !== 0);
      button.classList.toggle('conflict', bad.has(i));
      button.classList.toggle('same', value !== 0 && value === selected);
      button.innerHTML = value || (marks.length
        ? `<span class="notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<span>${notes[i].has(n) ? n : ''}</span>`).join('')}</span>`
        : '');
      const content = value
        ? `${value}${puzzle[i] ? ', given' : ''}${bad.has(i) ? ', repeated' : ''}`
        : marks.length ? `empty, pencil ${marks.join(' ')}` : 'empty';
      button.setAttribute('aria-label', `Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}, ${content}`);
    });
    for (const button of container.querySelectorAll('[data-number]')) {
      button.setAttribute('aria-pressed', Number(button.dataset.number) === selected);
    }
    find('.pencil').setAttribute('aria-pressed', pencil);
  }

  function setFocus(index) {
    buttons[focused].tabIndex = -1;
    focused = index;
    buttons[focused].tabIndex = 0;
  }

  /** Clears the player's numbers, notes and timer, keeping the puzzle. */
  function reset() {
    pause();
    choices.hide();
    values = [...puzzle];
    notes = puzzle.map(() => new Set());
    history = [];
    elapsed = 0;
    solved = false;
    board.classList.remove('solved');
    find('.message').textContent = '';
    find('[data-stat="round"]').textContent = `Round ${round}`;
    paint();
    showTime();
    showBest();
    resume();
  }

  function deal() {
    const hadFocus = board.contains(document.activeElement);
    puzzle = newPuzzle(LEVELS[level][1]);
    focused = 0;
    board.innerHTML = puzzle.map((_, i) => {
      const edges = `${i % 27 < 9 && i > 8 ? ' top' : ''}${i % 3 === 0 && i % 9 ? ' left' : ''}`;
      return `<button type="button" class="cell${edges}" data-index="${i}" tabindex="${i ? -1 : 0}"></button>`;
    }).join('');
    buttons = [...board.children];
    reset();
    if (hadFocus) buttons[0].focus();
  }

  function finish() {
    pause();
    solved = true;
    board.classList.add('solved');
    scores.record(level, { time: Math.round(elapsed) });
    find('.message').textContent = `Round ${round} solved in ${formatTime(elapsed)}!`;
    showTime();
    showBest();
    choices.show();
  }

  /** Puts the selected number in a square. In Pencil mode it changes only the notes. */
  function place(i) {
    if (solved || puzzle[i]) return;
    const value = values[i];
    const marks = new Set(notes[i]);
    if (pencil) {
      if (value) return; // a number hides its square's notes
      if (selected === ERASE) marks.clear();
      else if (!marks.delete(selected)) marks.add(selected);
    } else {
      values[i] = value === selected ? 0 : selected;
    }
    if (values[i] === value && String([...marks]) === String([...notes[i]])) return;
    history.push([i, value, notes[i]]);
    notes[i] = marks;
    paint();
    if (isSolved(values)) finish();
  }

  function select(number) {
    selected = number;
    paint();
  }

  function togglePencil() {
    pencil = !pencil;
    paint();
  }

  board.addEventListener('click', (event) => {
    const button = event.target.closest('.cell');
    if (!button) return;
    const index = Number(button.dataset.index);
    setFocus(index);
    place(index);
  });

  find('.sudoku').addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target.tagName === 'SELECT') return;
    if (/^[1-9]$/.test(event.key)) select(Number(event.key));
    else if (event.key === 'Backspace' || event.key === 'Delete') select(ERASE);
    else if (event.key.toLowerCase() === 'n') togglePencil();
    else if (KEYS[event.key] && board.contains(event.target)) {
      const [dx, dy] = KEYS[event.key];
      const x = Math.min(8, Math.max(0, (focused % 9) + dx));
      const y = Math.min(8, Math.max(0, Math.floor(focused / 9) + dy));
      setFocus(y * 9 + x);
      buttons[focused].focus();
    } else return;
    event.preventDefault();
  });

  find('.pad').addEventListener('click', (event) => {
    const button = event.target.closest('[data-number]');
    if (button) select(Number(button.dataset.number));
  });
  find('.pencil').addEventListener('click', togglePencil);
  find('select').addEventListener('change', (event) => {
    level = event.target.value;
    round = 1;
    deal();
  });
  find('[data-action="undo"]').addEventListener('click', () => {
    if (solved || !history.length) return;
    const [i, value, marks] = history.pop();
    values[i] = value;
    notes[i] = marks;
    paint();
  });
  find('[data-action="restart"]').addEventListener('click', reset);
  find('[data-action="new"]').addEventListener('click', deal);

  const onVisibility = () => (document.hidden ? pause() : resume());
  document.addEventListener('visibilitychange', onVisibility);
  cleanup = () => {
    pause();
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
  id: 'sudoku',
  name: 'Sudoku',
  color: '#8fbfbd',
  icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M2 2h20v20H2zM4 4v4.500h4.500V4zm6.200 0v4.500h3.600V4zm5.300 0v4.500H20V4zM4 10.200v3.600h4.500v-3.600zm6.200 0v3.600h3.600v-3.600zm5.300 0v3.600H20v-3.600zM4 15.500V20h4.500v-4.500zm6.200 0V20h3.600v-4.500zm5.300 0V20H20v-4.500z"/></svg>',
  description: 'Fill the grid with the numbers 1 to 9.',
  start,
  stop,
};
