// Sudoku logic, with no page code.
// A grid is 81 numbers, row by row. 0 is an empty square.

const CELLS = [...Array(81).keys()];
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** The rows, columns and boxes: 27 lists of nine squares. */
export const UNITS = [...Array(9).keys()].flatMap((n) => [
  CELLS.filter((i) => Math.floor(i / 9) === n),
  CELLS.filter((i) => i % 9 === n),
  CELLS.filter((i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3) === n),
]);

/** For each square, the others that share a row, column or box with it. */
const PEERS = CELLS.map((i) => [...new Set(UNITS.filter((unit) => unit.includes(i)).flat())].filter((j) => j !== i));

/** Squares whose number appears again in their row, column or box. */
export const conflicts = (grid) => new Set(CELLS.filter((i) => grid[i] && PEERS[i].some((j) => grid[j] === grid[i])));

export const isSolved = (grid) => grid.every(Boolean) && conflicts(grid).size === 0;

/** Fills every square that follows without guessing. The rest stay 0. */
export function solve(puzzle) {
  const grid = [...puzzle];
  const fits = (i) => DIGITS.filter((digit) => !PEERS[i].some((j) => grid[j] === digit));
  for (let changed = true; changed;) {
    changed = false;
    // A square with only one number that fits.
    for (const i of CELLS) {
      if (grid[i]) continue;
      const options = fits(i);
      if (options.length !== 1) continue;
      grid[i] = options[0];
      changed = true;
    }
    // A number with only one square left in a row, column or box.
    for (const unit of UNITS) {
      for (const digit of DIGITS) {
        if (unit.some((i) => grid[i] === digit)) continue;
        const places = unit.filter((i) => !grid[i] && fits(i).includes(digit));
        if (places.length !== 1) continue;
        grid[places[0]] = digit;
        changed = true;
      }
    }
  }
  return grid;
}

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** A full grid: a fixed valid pattern with its digits, rows and columns shuffled. */
function fullGrid(random) {
  // Lines only move within their band of three, and bands move whole, so the grid stays valid.
  const order = () => shuffle([0, 1, 2], random).flatMap((band) => shuffle([0, 1, 2], random).map((line) => band * 3 + line));
  const rows = order();
  const columns = order();
  const digits = shuffle([...DIGITS], random);
  return rows.flatMap((r) => columns.map((c) => digits[(3 * (r % 3) + Math.floor(r / 3) + c) % 9]));
}

/**
 * A puzzle with one answer, reachable without guessing. Numbers are removed until
 * `givens` are left, or until no more can go without forcing a guess.
 */
export function newPuzzle(givens, random = Math.random) {
  const grid = fullGrid(random);
  let left = 81;
  for (const i of shuffle([...CELLS], random)) {
    if (left <= givens) break;
    const digit = grid[i];
    grid[i] = 0;
    if (solve(grid).includes(0)) grid[i] = digit;
    else left--;
  }
  return grid;
}
