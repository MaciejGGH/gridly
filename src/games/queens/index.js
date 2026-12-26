import { createChoices } from '../../choices.js';
import { newBoard, conflicts, isSolved } from './board.js';

const SIZES = [6, 7, 8];
const EMPTY = 0, CROSS = 1, QUEEN = 2;
const NAMES = ['empty', 'ruled out', 'queen'];
const COLORS = ['blue', 'orange', 'green', 'pink', 'purple', 'yellow', 'teal', 'gray'];
const KEYS = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };
const CROWN = '<svg class="crown" viewBox="0 0 100 100" aria-hidden="true"><path d="M16 70L10 28L32 46L50 18L68 46L90 28L84 70ZM16 76H84V86H16Z"/></svg>';
const CROSS_MARK = '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="cross" d="M36 36L64 64M64 36L36 64"/></svg>';

let cleanup = null;

const formatTime = (ms) => `${(ms / 1000).toFixed(1)} s`;

function start(container, { scores }) {
  let size = SIZES[0];
  let round = 1;
  let regions, marks, history, buttons, focused, solved, elapsed, since, ticker;
  let stroke = null; // the pointer that is down on the board
  let dragged = false;

  container.innerHTML = `
    <div class="queens">
      <p class="rules">One queen in every row, column and color. Queens may not touch.</p>
      <div class="toolbar">
        <label>Size <select>${SIZES.map((s) => `<option value="${s}">${s}×${s}</option>`).join('')}</select></label>
        <button type="button" data-action="undo">Undo</button>
        <button type="button" data-action="restart">Restart</button>
        <button type="button" data-action="new">New game</button>
      </div>
      <p class="stats"><span data-stat="round"></span><span data-stat="time"></span></p>
      <div class="board" role="group" aria-label="Courts board"></div>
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
    const best = scores.best(size);
    find('.best').textContent = best.time === undefined
      ? `No best yet for ${size}×${size}.`
      : `Best for ${size}×${size}: ${formatTime(best.time)}.`;
  }

  const queens = () => marks.flatMap((mark, i) => (mark === QUEEN ? [i] : []));

  function paint() {
    const bad = conflicts(queens(), regions, size);
    buttons.forEach((button, i) => {
      button.innerHTML = marks[i] === QUEEN ? CROWN : marks[i] === CROSS ? CROSS_MARK : '';
      button.classList.toggle('conflict', bad.has(i));
      button.setAttribute('aria-label',
        `Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}, ${COLORS[regions[i]]} region, ${NAMES[marks[i]]}${bad.has(i) ? ', breaks a rule' : ''}`);
    });
  }

  function setFocus(index) {
    buttons[focused].tabIndex = -1;
    focused = index;
    buttons[focused].tabIndex = 0;
  }

  // Thick lines where the region changes, so color is not the only cue.
  function edges(i) {
    const row = Math.floor(i / size);
    const column = i % size;
    return [
      row === 0 || regions[i - size] !== regions[i] ? 'top' : '',
      column === size - 1 || regions[i + 1] !== regions[i] ? 'right' : '',
      row === size - 1 || regions[i + size] !== regions[i] ? 'bottom' : '',
      column === 0 || regions[i - 1] !== regions[i] ? 'left' : '',
    ].join(' ');
  }

  /** Clears the marks and timer, keeping the current board. */
  function reset() {
    pause();
    stroke = null;
    choices.hide();
    marks = regions.map(() => EMPTY);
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
    regions = newBoard(size);
    focused = 0;
    board.style.setProperty('--size', size);
    board.innerHTML = regions.map((region, i) =>
      `<button type="button" class="cell region-${region} ${edges(i)}" data-index="${i}" tabindex="${i ? -1 : 0}"></button>`).join('');
    buttons = [...board.children];
    reset();
    if (hadFocus) buttons[0].focus();
  }

  function finish() {
    pause();
    solved = true;
    board.classList.add('solved');
    scores.record(size, { time: Math.round(elapsed) });
    find('.message').textContent = `Round ${round} solved in ${formatTime(elapsed)}!`;
    showTime();
    showBest();
    choices.show();
  }

  const cellAt = (x, y) => {
    const button = document.elementFromPoint(x, y)?.closest('.cell');
    return board.contains(button) ? Number(button.dataset.index) : null;
  };

  // A drag draws Xs, or erases them if it starts on one. Queens stay.
  // The whole drag is one undo step, added once it has changed something.
  function mark(index) {
    const from = stroke.erase ? CROSS : EMPTY;
    if (index === null || marks[index] !== from) return;
    if (!stroke.step.length) history.push(stroke.step);
    stroke.step.push([index, from]);
    marks[index] = stroke.erase ? EMPTY : CROSS;
    paint();
  }

  board.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    const start = cellAt(event.clientX, event.clientY);
    stroke = solved || start === null
      ? null
      : { id: event.pointerId, start, erase: marks[start] === CROSS,
          x: event.clientX, y: event.clientY, moved: false, step: [] };
  });

  board.addEventListener('pointermove', (event) => {
    if (event.pointerId !== stroke?.id) return;
    if (!(event.buttons & 1)) { // released outside the board
      stroke = null;
      return;
    }
    const dx = event.clientX - stroke.x;
    const dy = event.clientY - stroke.y;
    // A fast swipe jumps over cells, so check points along the way.
    const steps = Math.ceil(Math.hypot(dx, dy) / (buttons[0].offsetWidth / 4)) || 1;
    for (let n = 1; n <= steps; n++) {
      const index = cellAt(stroke.x + (dx * n) / steps, stroke.y + (dy * n) / steps);
      if (!stroke.moved) {
        if (index === null || index === stroke.start) continue;
        stroke.moved = dragged = true;
        board.setPointerCapture(event.pointerId);
        setFocus(stroke.start);
        mark(stroke.start);
      }
      mark(index);
    }
    stroke.x = event.clientX;
    stroke.y = event.clientY;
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
    if (solved) return;
    history.push([[index, marks[index]]]);
    marks[index] = (marks[index] + 1) % 3;
    paint();
    if (isSolved(queens(), regions, size)) finish();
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
    if (solved || !history.length) return;
    stroke = null;
    for (const [index, mark] of history.pop()) marks[index] = mark;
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
  id: 'queens',
  name: 'Courts',
  color: '#d4a0ab',
  icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17L2 6l5.500 5L12 3l4.500 8L22 6l-1 11zM3 19h18v2H3z"/></svg>',
  description: 'Place one queen in every row, column and color.',
  start,
  stop,
};
