// Queens-puzzle board logic, with no page code.
// A board is `regions`: one region number per cell, row by row.

/** True when two different cells touch, diagonals included. */
const touching = (a, b, size) =>
  Math.abs((a % size) - (b % size)) <= 1 && Math.abs(Math.floor(a / size) - Math.floor(b / size)) <= 1;

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const sides = (cell, size) => [
  cell >= size ? cell - size : -1,
  cell < size * (size - 1) ? cell + size : -1,
  cell % size ? cell - 1 : -1,
  cell % size < size - 1 ? cell + 1 : -1,
].filter((next) => next >= 0);

/** Up to `limit` solutions, each a list of queen cells. */
export function solve(regions, size, limit = 2) {
  const found = [];
  const queens = [];
  const columns = new Set();
  const used = new Set();
  (function place(row) {
    if (row === size) {
      found.push([...queens]);
      return;
    }
    for (let column = 0; column < size && found.length < limit; column++) {
      const cell = row * size + column;
      if (columns.has(column) || used.has(regions[cell])) continue;
      if (row && touching(cell, queens[row - 1], size)) continue;
      columns.add(column);
      used.add(regions[cell]);
      queens.push(cell);
      place(row + 1);
      queens.pop();
      used.delete(regions[cell]);
      columns.delete(column);
    }
  })(0);
  return found;
}

/** Queen cells that share a row, column or region with another queen, or touch one. */
export function conflicts(queens, regions, size) {
  const bad = new Set();
  queens.forEach((a, i) => {
    for (const b of queens.slice(i + 1)) {
      if (Math.floor(a / size) === Math.floor(b / size) || a % size === b % size
        || regions[a] === regions[b] || touching(a, b, size)) {
        bad.add(a).add(b);
      }
    }
  });
  return bad;
}

export const isSolved = (queens, regions, size) =>
  queens.length === size && conflicts(queens, regions, size).size === 0;

function randomQueens(size, random) {
  const queens = [];
  return (function place(row) {
    if (row === size) return true;
    for (const column of shuffle([...Array(size).keys()], random)) {
      const cell = row * size + column;
      if (queens.some((q) => q % size === column) || (row && touching(cell, queens[row - 1], size))) continue;
      queens.push(cell);
      if (place(row + 1)) return true;
      queens.pop();
    }
    return false;
  })(0) ? queens : null;
}

/** True when `region` is still one piece without `cell`. */
function staysConnected(regions, size, region, cell) {
  const rest = regions.flatMap((r, i) => (r === region && i !== cell ? [i] : []));
  const seen = new Set(rest.slice(0, 1));
  for (const at of seen) {
    for (const next of sides(at, size)) if (next !== cell && regions[next] === region) seen.add(next);
  }
  return rest.length > 0 && seen.size === rest.length;
}

/** A new board with exactly one solution. */
export function newBoard(size, random = Math.random) {
  for (;;) {
    const queens = randomQueens(size, random);
    const regions = new Array(size * size).fill(-1);
    queens.forEach((cell, region) => { regions[cell] = region; });

    // Grow the regions outward from the queens until the board is full.
    for (let left = size * size - size; left > 0; left--) {
      const moves = regions.flatMap((region, cell) => (region < 0 ? [] :
        sides(cell, size).filter((next) => regions[next] < 0).map((next) => [next, region])));
      const [cell, region] = moves[Math.floor(random() * moves.length)];
      regions[cell] = region;
    }

    // While there is a second solution, give one of its cells to a neighboring region.
    // That region then holds two of its queens, so it stops being a solution.
    for (let attempt = 0; attempt < 100; attempt++) {
      const other = solve(regions, size).find((s) => s.some((cell, row) => cell !== queens[row]));
      if (!other) return regions;
      const moves = other.filter((cell) => !queens.includes(cell)).flatMap((cell) =>
        sides(cell, size)
          .filter((next) => regions[next] !== regions[cell] && staysConnected(regions, size, regions[cell], cell))
          .map((next) => [cell, regions[next]]));
      if (!moves.length) break;
      const [cell, region] = moves[Math.floor(random() * moves.length)];
      regions[cell] = region;
    }
  }
}
