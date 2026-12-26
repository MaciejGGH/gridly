import { createChoices } from '../../choices.js';
import { newBoard, neighbours, countAt, reveal } from './board.js';

const LEVELS = [['Easy', 8, 10], ['Medium', 10, 15], ['Hard', 12, 25]]; // name, size, mines
const HIDDEN = 0, OPEN = 1, FLAG = 2;
const HOLD_MS = 450;
const KEYS = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };
const FLAG_MARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="cloth" d="M8 3l11 4.500L8 12z"/><path d="M6 3h2v16h3v2H3v-2h3z"/></svg>';
const MINE_PATH = '<circle cx="12" cy="12" r="6"/><path d="M11 2h2v20h-2zM2 11h20v2H2zM4.200 5.600l1.400-1.400 14.200 14.200-1.400 1.400zM18.400 4.200l1.400 1.400L5.600 19.800l-1.400-1.400z"/>';
const MINE = `<svg viewBox="0 0 24 24" aria-hidden="true">${MINE_PATH}</svg>`;

let cleanup = null;

const formatTime = (ms) => `${(ms / 1000).toFixed(1)} s`;

function start(container, { scores }) {
  let [, size, count] = LEVELS[0];
  let round = 1;
  let mines, first, marks, buttons, focused, result, elapsed, since, ticker;
  let flagging = false; // Flag mode: taps place flags
  let press = null; // the pointer that is down, while it can still become a long press
  let held = false; // the last press already placed a flag

  container.innerHTML = `
    <div class="minesweeper">
      <p class="rules">Open every square without a mine. A number shows how many of the squares around it hold a mine, including diagonals. To place or remove a flag, turn on Flag mode and tap a square.</p>
      <div class="toolbar">
        <label>Size <select>${LEVELS.map(([name, s]) => `<option value="${s}">${name} ${s}×${s}</option>`).join('')}</select></label>
        <button type="button" data-action="flag" aria-pressed="false">Flag mode</button>
        <button type="button" data-action="restart">Restart</button>
        <button type="button" data-action="new">New game</button>
      </div>
      <p class="stats"><span data-stat="round"></span><span data-stat="mines"></span><span data-stat="time"></span></p>
      <div class="board" role="group" aria-label="Minesweeper board"></div>
      <p class="message" role="status"></p>
      <p class="best"></p>
    </div>`;
  const find = (selector) => container.querySelector(selector);
  const board = find('.board');
  const message = find('.message');
  const choices = createChoices(board, {
    newRound: () => {
      round++;
      deal();
    },
    restart: () => reset(),
  });
  message.after(choices.element);

  const time = () => elapsed + (since === null ? 0 : performance.now() - since);
  const showTime = () => { find('[data-stat="time"]').textContent = `Time: ${formatTime(time())}`; };
  const started = () => marks[first] === OPEN;

  function pause() {
    if (since !== null) elapsed = time();
    since = null;
    clearInterval(ticker);
  }

  function resume() {
    if (since !== null || result || !started() || document.hidden) return;
    since = performance.now();
    ticker = setInterval(showTime, 100);
  }

  function showBest() {
    const best = scores.best(size);
    find('.best').textContent = best.time === undefined
      ? `No best yet for ${size}×${size}.`
      : `Best for ${size}×${size}: ${formatTime(best.time)}.`;
  }

  /** What a square shows: [class, content, spoken name]. */
  function look(i) {
    if (result === 'lost' && mines.has(i) && marks[i] !== FLAG) {
      return [marks[i] === OPEN ? 'hit' : 'mine', MINE, 'mine'];
    }
    if (marks[i] === FLAG) {
      return result === 'lost' && !mines.has(i) ? ['flag wrong', FLAG_MARK, 'wrong flag'] : ['flag', FLAG_MARK, 'flagged'];
    }
    if (marks[i] === OPEN) {
      const near = countAt(i, mines, size);
      return [`open n${near}`, near || '', near ? `${near} mines near` : 'clear'];
    }
    return i === first && !started() ? ['start', '', 'safe starting square'] : ['', '', 'hidden'];
  }

  function paint() {
    buttons.forEach((button, i) => {
      const [name, content, spoken] = look(i);
      button.className = `cell ${name}`;
      button.innerHTML = content;
      button.setAttribute('aria-label', `Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}, ${spoken}`);
    });
    find('[data-stat="mines"]').textContent = `Mines: ${count - marks.filter((mark) => mark === FLAG).length}`;
  }

  function setFocus(index) {
    buttons[focused].tabIndex = -1;
    focused = index;
    buttons[focused].tabIndex = 0;
  }

  const cancelPress = () => {
    clearTimeout(press?.timer);
    press = null;
  };

  /** Hides every square and clears the timer, keeping the mines. */
  function reset() {
    pause();
    cancelPress();
    choices.hide();
    marks = new Array(size * size).fill(HIDDEN);
    result = null;
    elapsed = 0;
    message.textContent = 'Open the highlighted square to start.';
    find('[data-stat="round"]').textContent = `Round ${round}`;
    setFocus(first);
    paint();
    showTime();
    showBest();
  }

  function deal() {
    const hadFocus = board.contains(document.activeElement);
    ({ mines, start: first } = newBoard(size, count));
    focused = 0;
    board.style.setProperty('--size', size);
    board.innerHTML = Array.from({ length: size * size }, (_, i) =>
      `<button type="button" data-index="${i}" tabindex="${i ? -1 : 0}"></button>`).join('');
    buttons = [...board.children];
    reset();
    if (hadFocus) buttons[first].focus();
  }

  function end(outcome) {
    pause();
    cancelPress();
    result = outcome;
    if (outcome === 'won') {
      for (const mine of mines) marks[mine] = FLAG;
      scores.record(size, { time: Math.round(elapsed) });
      message.textContent = `Round ${round} cleared in ${formatTime(elapsed)}!`;
    } else {
      message.textContent = 'Boom! You hit a mine.';
    }
    paint();
    showTime();
    showBest();
    choices.show();
  }

  function open(cells) {
    let hit = false;
    for (const cell of cells) {
      if (marks[cell] !== HIDDEN) continue;
      if (mines.has(cell)) {
        marks[cell] = OPEN;
        hit = true;
      } else {
        for (const at of reveal(cell, mines, size, (next) => marks[next] === FLAG)) marks[at] = OPEN;
      }
    }
    if (hit) return end('lost');
    if (started()) message.textContent = '';
    resume();
    if (marks.filter((mark) => mark === OPEN).length === size * size - count) return end('won');
    paint();
  }

  // Until the starting square is open, nothing else responds.
  const blocked = (index) => result || (!started() && index !== first);

  function toggleFlag(index) {
    if (!flagging || blocked(index) || !started() || marks[index] === OPEN) return;
    marks[index] = marks[index] === FLAG ? HIDDEN : FLAG;
    paint();
  }

  function act(index) {
    if (blocked(index)) return;
    if (marks[index] === OPEN) {
      // A number with that many flags around it opens the rest.
      const around = neighbours(index, size);
      const number = countAt(index, mines, size);
      if (number && around.filter((next) => marks[next] === FLAG).length === number) open(around);
    } else if (flagging && started()) {
      toggleFlag(index);
    } else {
      open([index]);
    }
  }

  // In Flag mode a long touch and a right-click also flag. Some phones report a long touch both ways.
  // A long touch never opens a square, in either mode.
  function longPress(index) {
    cancelPress();
    if (held) return;
    held = true;
    setFocus(index);
    toggleFlag(index);
  }

  const indexOf = (event) => {
    const button = event.target.closest('.cell');
    return button ? Number(button.dataset.index) : null;
  };

  board.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    cancelPress();
    held = false;
    const index = indexOf(event);
    if (index === null || event.button !== 0 || event.pointerType === 'mouse') return;
    press = { x: event.clientX, y: event.clientY, timer: setTimeout(() => longPress(index), HOLD_MS) };
  });
  board.addEventListener('pointermove', (event) => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) cancelPress();
  });
  board.addEventListener('pointerup', cancelPress);
  board.addEventListener('pointercancel', cancelPress);

  board.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    const index = indexOf(event);
    if (index !== null) longPress(index);
  });

  board.addEventListener('click', (event) => {
    // The click that ends a long press does nothing. Keyboard clicks have no detail and always count.
    if (held && event.detail) return;
    const index = indexOf(event);
    if (index === null) return;
    setFocus(index);
    act(index);
  });

  board.addEventListener('keydown', (event) => {
    held = false;
    if (event.key.toLowerCase() === 'f') {
      toggleFlag(focused);
      return;
    }
    const step = KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    const x = Math.min(size - 1, Math.max(0, (focused % size) + step[0]));
    const y = Math.min(size - 1, Math.max(0, Math.floor(focused / size) + step[1]));
    setFocus(y * size + x);
    buttons[focused].focus();
  });

  find('select').addEventListener('change', (event) => {
    [, size, count] = LEVELS.find(([, s]) => s === Number(event.target.value));
    round = 1;
    deal();
  });
  find('[data-action="flag"]').addEventListener('click', (event) => {
    flagging = !flagging;
    event.currentTarget.setAttribute('aria-pressed', flagging);
  });
  find('[data-action="restart"]').addEventListener('click', reset);
  find('[data-action="new"]').addEventListener('click', deal);

  const onVisibility = () => (document.hidden ? pause() : resume());
  document.addEventListener('visibilitychange', onVisibility);
  cleanup = () => {
    pause();
    cancelPress();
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
  id: 'minesweeper',
  name: 'Minesweeper',
  color: '#b3a1cc',
  icon: `<svg viewBox="0 0 24 24" aria-hidden="true">${MINE_PATH}</svg>`,
  description: 'Open every square without hitting a mine.',
  start,
  stop,
};
