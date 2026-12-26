import { createChoices } from '../../choices.js';
import { N, E, S, W, rotate, sourceIndex, powered, newBoard } from './board.js';

const SIZES = [4, 5, 7];
const ENDS = [[N, 50, 0, 'up'], [E, 100, 50, 'right'], [S, 50, 100, 'down'], [W, 0, 50, 'left']];
const KEYS = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };

let cleanup = null;

const formatTime = (ms) => `${(ms / 1000).toFixed(1)} s`;

function wires(mask, isSource) {
  const lines = ENDS.filter(([bit]) => mask & bit).map(([, x, y]) => `M50 50L${x} ${y}`);
  const hub = isSource ? '<rect x="30" y="30" width="40" height="40" rx="8"/>' : '<circle cx="50" cy="50" r="11"/>';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${lines.join('')}"/>${hub}</svg>`;
}

function start(container, { scores }) {
  let size = SIZES[0];
  let initial, tiles, turns, buttons, focused, moves, solved, elapsed, since, ticker;

  container.innerHTML = `
    <div class="circuit">
      <div class="toolbar">
        <label>Size <select>${SIZES.map((s) => `<option value="${s}">${s}×${s}</option>`).join('')}</select></label>
        <button type="button" data-action="new">New game</button>
        <button type="button" data-action="restart">Restart</button>
      </div>
      <p class="stats"><span data-stat="moves"></span><span data-stat="time"></span></p>
      <div class="board" role="group" aria-label="Circuit board"></div>
      <p class="message" role="status"></p>
      <p class="best"></p>
    </div>`;
  const find = (selector) => container.querySelector(selector);
  const board = find('.board');
  const choices = createChoices(board, {
    newRound: () => deal(newBoard(size)),
    restart: () => deal(initial),
  });
  find('.message').after(choices.element);

  const time = () => elapsed + (since === null ? 0 : performance.now() - since);

  function pause() {
    if (since !== null) elapsed = time();
    since = null;
    clearInterval(ticker);
  }

  function resume() {
    if (since !== null || solved || moves === 0 || document.hidden) return;
    since = performance.now();
    ticker = setInterval(showStats, 100);
  }

  function showStats() {
    find('[data-stat="moves"]').textContent = `Moves: ${moves}`;
    find('[data-stat="time"]').textContent = `Time: ${formatTime(time())}`;
  }

  function showBest() {
    const best = scores.best(size);
    find('.best').textContent = best.time === undefined
      ? `No best yet for ${size}×${size}.`
      : `Best for ${size}×${size}: ${formatTime(best.time)}, fewest moves ${best.moves}.`;
  }

  function paint() {
    const lit = powered(tiles, size);
    buttons.forEach((button, i) => {
      const sides = ENDS.filter(([bit]) => tiles[i] & bit).map(([, , , name]) => name);
      const source = i === sourceIndex(size) ? 'power source, ' : '';
      button.classList.toggle('lit', lit.has(i));
      button.setAttribute('aria-label',
        `Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}: ${source}wire ${sides.join(' and ')}, ${lit.has(i) ? 'powered' : 'not powered'}`);
    });
    return lit.size === tiles.length;
  }

  function setFocus(index) {
    buttons[focused].tabIndex = -1;
    focused = index;
    buttons[focused].tabIndex = 0;
  }

  function turn(index) {
    setFocus(index);
    if (solved) return;
    tiles[index] = rotate(tiles[index]);
    moves++;
    // The drawing keeps its first shape and is turned with CSS, so the turn animates.
    turns[index]++;
    buttons[index].firstChild.style.transform = `rotate(${turns[index] * 90}deg)`;
    resume();
    if (paint()) {
      pause();
      solved = true;
      board.classList.add('solved');
      scores.record(size, { time: Math.round(elapsed), moves });
      find('.message').textContent = `Solved in ${formatTime(elapsed)} with ${moves} moves!`;
      showBest();
      choices.show();
    }
    showStats();
  }

  function deal(layout) {
    pause();
    initial = layout;
    tiles = [...layout];
    turns = tiles.map(() => 0);
    moves = 0;
    elapsed = 0;
    solved = false;
    focused = 0;
    board.classList.remove('solved');
    choices.hide();
    board.style.setProperty('--size', size);
    board.innerHTML = tiles.map((mask, i) =>
      `<button type="button" class="tile${i === sourceIndex(size) ? ' source' : ''}" data-index="${i}" tabindex="${i ? -1 : 0}">${wires(mask, i === sourceIndex(size))}</button>`).join('');
    buttons = [...board.children];
    find('.message').textContent = '';
    paint();
    showStats();
    showBest();
  }

  board.addEventListener('click', (event) => {
    const button = event.target.closest('.tile');
    if (button) turn(Number(button.dataset.index));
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
    deal(newBoard(size));
  });
  find('[data-action="new"]').addEventListener('click', () => deal(newBoard(size)));
  find('[data-action="restart"]').addEventListener('click', () => deal(initial));

  const onVisibility = () => (document.hidden ? pause() : resume());
  document.addEventListener('visibilitychange', onVisibility);
  cleanup = () => {
    pause();
    document.removeEventListener('visibilitychange', onVisibility);
  };

  since = null;
  deal(newBoard(size));
}

function stop() {
  cleanup?.();
  cleanup = null;
}

export default {
  id: 'circuit',
  name: 'Circuit',
  color: '#d1bc77',
  icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h6l-1 8 9-12h-6z"/></svg>',
  description: 'Rotate the tiles until every one is connected to the power.',
  start,
  stop,
};
