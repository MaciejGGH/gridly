// Minesweeper logic, with no page code.
// Cells are numbered row by row. `mines` is a set of cell numbers.

export function neighbours(cell, size) {
  const row = Math.floor(cell / size);
  const column = cell % size;
  const found = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(size - 1, row + 1); r++) {
    for (let c = Math.max(0, column - 1); c <= Math.min(size - 1, column + 1); c++) {
      if (r !== row || c !== column) found.push(r * size + c);
    }
  }
  return found;
}

export const countAt = (cell, mines, size) => neighbours(cell, size).filter((next) => mines.has(next)).length;

/** The cells that opening `cell` shows: it, and the area around every zero reached. Skips `closed`. */
export function reveal(cell, mines, size, closed = () => false) {
  const shown = new Set([cell]);
  for (const at of shown) {
    if (mines.has(at) || countAt(at, mines, size)) continue;
    for (const next of neighbours(at, size)) if (!closed(next)) shown.add(next);
  }
  return shown;
}

/** True when the board can be cleared from `start` by logic, without guessing. */
export function solvable(mines, size, start) {
  const open = new Set();
  const marked = new Set(); // cells proven to be mines
  const unknown = (cell) => !open.has(cell) && !marked.has(cell);
  const show = (cell) => reveal(cell, mines, size).forEach((at) => open.add(at));
  show(start);

  while (open.size < size * size - mines.size) {
    // Each rule says: `count` of these unknown cells are mines.
    const rules = [...open].map((cell) => ({
      cells: neighbours(cell, size).filter(unknown),
      count: neighbours(cell, size).filter((next) => mines.has(next) && marked.has(next)).length,
      total: countAt(cell, mines, size),
    })).filter((rule) => rule.cells.length).map(({ cells, count, total }) => ({ cells, count: total - count }));
    // The number of mines left is a rule too.
    rules.push({ cells: [...Array(size * size).keys()].filter(unknown), count: mines.size - marked.size });

    // When one rule's cells are all inside another's, the rest of the other is a rule as well.
    const basic = rules.slice(); // only these are compared, so the list cannot snowball
    for (const small of basic) {
      for (const big of basic) {
        if (small.cells.length >= big.cells.length || !small.cells.every((c) => big.cells.includes(c))) continue;
        rules.push({ cells: big.cells.filter((c) => !small.cells.includes(c)), count: big.count - small.count });
      }
    }

    let progress = false;
    for (const { cells, count } of rules) {
      if (count !== 0 && count !== cells.length) continue;
      for (const cell of cells.filter(unknown)) {
        if (count) marked.add(cell);
        else show(cell);
        progress = true;
      }
    }
    if (!progress) return false;
  }
  return true;
}

/** A new board: its mines, and a safe starting cell from which logic clears it. */
export function newBoard(size, count, random = Math.random) {
  const pick = (length) => Math.floor(random() * length);
  for (;;) {
    const start = pick(size * size);
    const safe = new Set([start, ...neighbours(start, size)]); // so the start opens an area
    const free = [...Array(size * size).keys()].filter((cell) => !safe.has(cell));
    const mines = new Set();
    while (mines.size < count) mines.add(free.splice(pick(free.length), 1)[0]);
    if (solvable(mines, size, start)) return { mines, start };
  }
}
