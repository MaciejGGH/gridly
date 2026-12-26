// Nonogram logic, with no page code.
// A grid is a flat list of cells, row by row: 1 filled, 0 empty, -1 not known yet.

/** The lengths of the filled runs in a line. */
export function clue(line) {
  const runs = [];
  let run = 0;
  for (const cell of [...line, 0]) {
    if (cell === 1) run++;
    else if (run) {
      runs.push(run);
      run = 0;
    }
  }
  return runs;
}

export const rowOf = (grid, size, row) => grid.slice(row * size, (row + 1) * size);
export const columnOf = (grid, size, column) => Array.from({ length: size }, (_, row) => grid[row * size + column]);

/** Fills in every cell of a line that is the same in all the ways its clue still fits. */
export function solveLine(line, runs) {
  const canFill = new Array(line.length).fill(false);
  const canEmpty = new Array(line.length).fill(false);
  const memo = new Map();

  // True when runs from `r` on fit in the line from `at` on. Records what each fit uses.
  function fits(at, r) {
    if (at >= line.length) return r === runs.length;
    const key = at * (runs.length + 1) + r;
    if (memo.has(key)) return memo.get(key);
    let ok = false;
    if (line[at] !== 1 && fits(at + 1, r)) {
      canEmpty[at] = ok = true;
    }
    const end = at + runs[r];
    if (r < runs.length && end <= line.length && !line.slice(at, end).includes(0) && line[end] !== 1
      && fits(end + 1, r + 1)) {
      canFill.fill(true, at, end);
      if (end < line.length) canEmpty[end] = true;
      ok = true;
    }
    memo.set(key, ok);
    return ok;
  }

  fits(0, 0);
  return line.map((cell, i) => (canFill[i] === canEmpty[i] ? cell : Number(canFill[i])));
}

/** Solves line by line, without guessing. Cells that need a guess stay -1. */
export function solve(rows, columns) {
  const size = rows.length;
  const grid = new Array(size * size).fill(-1);
  for (let changed = true; changed;) {
    changed = false;
    for (let n = 0; n < size; n++) {
      for (const [runs, at] of [[rows[n], (i) => n * size + i], [columns[n], (i) => i * size + n]]) {
        solveLine(Array.from({ length: size }, (_, i) => grid[at(i)]), runs).forEach((cell, i) => {
          if (grid[at(i)] === cell) return;
          grid[at(i)] = cell;
          changed = true;
        });
      }
    }
  }
  return grid;
}

export function cluesFor(grid, size) {
  const lines = [...Array(size).keys()];
  return {
    rows: lines.map((n) => clue(rowOf(grid, size, n))),
    columns: lines.map((n) => clue(columnOf(grid, size, n))),
  };
}

/** A random puzzle with one answer, reachable by logic. */
export function newPuzzle(size, random = Math.random) {
  for (;;) {
    const answer = Array.from({ length: size * size }, () => Number(random() < 0.6));
    const clues = cluesFor(answer, size);
    if (!solve(clues.rows, clues.columns).includes(-1)) return clues;
  }
}

/** True when the filled cells of `grid` match every clue. */
export function isSolved(grid, { rows, columns }) {
  const found = cluesFor(grid, rows.length);
  // JSON keeps the line boundaries, so [1, 1] in one line differs from [1] in two.
  return JSON.stringify(found) === JSON.stringify({ rows, columns });
}
