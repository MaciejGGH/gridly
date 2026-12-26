import { createChoices } from '../../choices.js';
import { toPuzzle, clue, rowOf, columnOf, isSolved } from './board.js';
import { PICTURES } from './pictures.js';

const SIZES = [5, 8, 10];
const EMPTY = 0, FILLED = 1, CROSS = 2, WRONG = 3; // FILLED and WRONG are locked
const NAMES = ['empty', 'filled', 'crossed out', 'wrong, crossed out'];
const LIVES = 3;
const KEYS = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };
// What a drag does, by the mark it starts on: [the marks it changes, the mark it leaves].
// A wrong square starts no drag.
const DRAGS = {
  [EMPTY]: [[EMPTY], CROSS],
  [FILLED]: [[EMPTY, CROSS], FILLED],
  [CROSS]: [[EMPTY, CROSS], FILLED],
};

let cleanup = null;

// The pictures not played yet, for each size. Kept while the app is open.
const decks = {};
const last = {};

function nextPicture(size) {
  if (!decks[size]?.length) {
    const deck = [...PICTURES[size]];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    if (deck.at(-1) === last[size]) deck.unshift(deck.pop()); // no picture twice in a row
    decks[size] = deck;
  }
  last[size] = decks[size].pop();
  return last[size];
}

const formatTime = (ms) => `${(ms / 1000).toFixed(1)} s`;
const spoken = (runs) => runs.join(' ') || '0';

function start(container, { scores }) {
  let size = SIZES[0];
  let round = 1;
  let puzzle, marks, history, buttons, rowClues, columnClues, focused, lives, solved, elapsed, since, ticker;
  let stroke = null; // the pointer that is down on the board
  let dragged = false;

  container.innerHTML = `
    <div class="nonograms">
      <p class="rules">Fill squares to match the numbers. Tap once for an X, twice to fill. Filling a wrong square costs a heart. Swipe from an empty square to cross out, or from an X or a filled square to fill. Solve it to see the picture.</p>
      <div class="toolbar">
        <label>Size <select>${SIZES.map((s) => `<option value="${s}">${s}×${s}</option>`).join('')}</select></label>
        <button type="button" data-action="undo">Undo</button>
        <button type="button" data-action="restart">Restart</button>
        <button type="button" data-action="new">New game</button>
      </div>
      <p class="stats"><span data-stat="round"></span><span data-stat="lives" role="img"></span><span data-stat="time"></span></p>
      <div class="board" role="group" aria-label="Nonograms board"></div>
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

  const over = () => solved || lives === 0;

  function resume() {
    if (since !== null || over() || document.hidden) return;
    since = performance.now();
    ticker = setInterval(showTime, 100);
  }

  function showBest() {
    const best = scores.best(size);
    find('.best').textContent = best.time === undefined
      ? `No best yet for ${size}×${size}.`
      : `Best for ${size}×${size}: ${formatTime(best.time)}.`;
  }

  const filled = () => marks.map((mark) => Number(mark === FILLED));

  function paint() {
    const grid = filled();
    const hearts = find('[data-stat="lives"]');
    hearts.innerHTML = '♥'.repeat(lives) + `<span class="lost">${'♡'.repeat(LIVES - lives)}</span>`;
    hearts.setAttribute('aria-label', `${lives} of ${LIVES} hearts left`);
    rowClues.forEach((element, n) => {
      element.classList.toggle('done', String(clue(rowOf(grid, size, n))) === String(puzzle.rows[n]));
    });
    columnClues.forEach((element, n) => {
      element.classList.toggle('done', String(clue(columnOf(grid, size, n))) === String(puzzle.columns[n]));
    });
    buttons.forEach((button, i) => {
      const row = Math.floor(i / size);
      const column = i % size;
      button.classList.toggle('filled', marks[i] === FILLED);
      button.classList.toggle('crossed', marks[i] === CROSS || marks[i] === WRONG);
      button.classList.toggle('wrong', marks[i] === WRONG);
      button.setAttribute('aria-label',
        `Row ${row + 1}, clue ${spoken(puzzle.rows[row])}, column ${column + 1}, clue ${spoken(puzzle.columns[column])}, ${NAMES[marks[i]]}`);
    });
  }

  function setFocus(index) {
    buttons[focused].tabIndex = -1;
    focused = index;
    buttons[focused].tabIndex = 0;
  }

  /** Clears the marks and timer, keeping the current puzzle. */
  function reset() {
    pause();
    stroke = null;
    choices.hide();
    marks = new Array(size * size).fill(EMPTY);
    history = [];
    elapsed = 0;
    lives = LIVES;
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
    puzzle = toPuzzle(nextPicture(size));
    board.style.setProperty('--picture', puzzle.color);
    focused = 0;
    board.style.setProperty('--size', size);
    // Heavier lines split the board into blocks, to make counting easier.
    const block = size === 8 ? 4 : 5;
    const starts = (n) => n > 0 && n % block === 0;
    const numbers = (runs) => (runs.length ? runs : [0]).map((run) => `<span>${run}</span>`).join('');
    const lines = [...Array(size).keys()];
    board.innerHTML = '<div></div>'
      + lines.map((column) => `<div class="clue column">${numbers(puzzle.columns[column])}</div>`).join('')
      + lines.map((row) => `<div class="clue row">${numbers(puzzle.rows[row])}</div>` + lines.map((column) => {
        const i = row * size + column;
        const edges = `${starts(row) ? ' top' : ''}${starts(column) ? ' left' : ''}`;
        return `<button type="button" class="cell${edges}" data-index="${i}" tabindex="${i ? -1 : 0}"></button>`;
      }).join('')).join('');
    buttons = [...board.querySelectorAll('.cell')];
    rowClues = [...board.querySelectorAll('.clue.row')];
    columnClues = [...board.querySelectorAll('.clue.column')];
    reset();
    if (hadFocus) buttons[0].focus();
  }

  function finish() {
    pause();
    solved = true;
    stroke = null;
    board.classList.add('solved');
    scores.record(size, { time: Math.round(elapsed) });
    find('.message').textContent = `${puzzle.name}! Round ${round} solved in ${formatTime(elapsed)}.`;
    showTime();
    showBest();
    choices.show();
  }

  function fail() {
    pause();
    stroke = null;
    find('.message').textContent = 'Out of hearts. Try again!';
    showTime();
    choices.show();
  }

  /** Fills a square, or marks it wrong and takes a heart. Either way it stays. */
  function fill(index) {
    // Undo must not bring back an X under a locked square.
    history = history.map((step) => step.filter(([i]) => i !== index)).filter((step) => step.length);
    const right = puzzle.answer[index] === 1;
    marks[index] = right ? FILLED : WRONG;
    if (!right) {
      lives--;
      find('.message').textContent = `Wrong square. ${lives} ${lives === 1 ? 'heart' : 'hearts'} left.`;
    }
    paint();
    if (isSolved(filled(), puzzle)) finish();
    else if (!lives) fail();
    return right;
  }

  const cellAt = (x, y) => {
    const button = document.elementFromPoint(x, y)?.closest('.cell');
    return board.contains(button) ? Number(button.dataset.index) : null;
  };

  // The whole drag is one undo step, added once it has changed something.
  function mark(index) {
    if (!stroke || index === null || !stroke.from.includes(marks[index])) return;
    if (stroke.to === FILLED) {
      if (!fill(index)) stroke = null; // a swipe costs one heart at most
      return;
    }
    if (!stroke.step.length) history.push(stroke.step);
    stroke.step.push([index, marks[index]]);
    marks[index] = stroke.to;
    paint();
  }

  board.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    const start = cellAt(event.clientX, event.clientY);
    if (over() || start === null || marks[start] === WRONG) {
      stroke = null;
      return;
    }
    const [from, to] = DRAGS[marks[start]];
    stroke = { id: event.pointerId, start, from, to, x: event.clientX, y: event.clientY, moved: false, step: [] };
  });

  board.addEventListener('pointermove', (event) => {
    if (event.pointerId !== stroke?.id) return;
    if (!(event.buttons & 1)) { // released outside the board
      stroke = null;
      return;
    }
    const { x, y } = stroke;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    stroke.x = event.clientX;
    stroke.y = event.clientY;
    const current = stroke;
    // A fast swipe jumps over cells, so check points along the way.
    const steps = Math.ceil(Math.hypot(dx, dy) / (buttons[0].offsetWidth / 4)) || 1;
    for (let n = 1; n <= steps && stroke === current; n++) {
      const index = cellAt(x + (dx * n) / steps, y + (dy * n) / steps);
      if (!stroke.moved) {
        if (index === null || index === stroke.start) continue;
        stroke.moved = dragged = true;
        board.setPointerCapture(event.pointerId);
        setFocus(stroke.start);
        mark(stroke.start);
      }
      mark(index);
    }
  });

  const endStroke = (event) => {
    if (event.pointerId === stroke?.id) stroke = null;
  };
  board.addEventListener('pointerup', endStroke);
  board.addEventListener('pointercancel', endStroke);

  board.addEventListener('click', (event) => {
    // A drag can end in a click. Keyboard clicks have no detail and always count.
    if (dragged && event.detail) return;
    const button = event.target.closest('.cell');
    if (!button) return;
    const index = Number(button.dataset.index);
    setFocus(index);
    if (over()) return;
    if (marks[index] === CROSS) {
      fill(index);
    } else if (marks[index] === EMPTY) {
      history.push([[index, EMPTY]]);
      marks[index] = CROSS;
      paint();
    }
  });

  board.addEventListener('keydown', (event) => {
    const step = KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    const x = Math.min(size - 1, Math.max(0, (focused % size) + step[0]));
    const y = Math.min(size - 1, Math.max(0, Math.floor(focused / size) + step[1]));
    setFocus(y * size + x);
    buttons[focused].focus();
  });

  find('select').addEventListener('change', (event) => {
    size = Number(event.target.value);
    round = 1;
    deal();
  });
  find('[data-action="undo"]').addEventListener('click', () => {
    if (over() || !history.length) return;
    stroke = null;
    for (const [index, previous] of history.pop()) marks[index] = previous;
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
  id: 'nonograms',
  name: 'Nonograms',
  color: '#93abc9',
  icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2h6v6H2zM9 2h6v6H9zM9 9h6v6H9zM16 9h6v6h-6zM2 16h6v6H2zM16 16h6v6h-6z"/></svg>',
  description: 'Fill the squares that the numbers describe.',
  start,
  stop,
};
