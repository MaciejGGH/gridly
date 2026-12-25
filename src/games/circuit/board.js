// Circuit board logic, with no page code.
// A tile is a bit mask of the sides it has wire on.
export const N = 1, E = 2, S = 4, W = 8;

const SIDES = [
  { bit: N, opposite: S, dx: 0, dy: -1 },
  { bit: E, opposite: W, dx: 1, dy: 0 },
  { bit: S, opposite: N, dx: 0, dy: 1 },
  { bit: W, opposite: E, dx: -1, dy: 0 },
];

/** Turn a tile a quarter clockwise. */
export const rotate = (mask) => ((mask << 1) | (mask >> 3)) & 15;

export const sourceIndex = (size) => Math.floor(size / 2) * size + Math.floor(size / 2);

function neighbor(index, side, size) {
  const x = (index % size) + side.dx;
  const y = Math.floor(index / size) + side.dy;
  return x >= 0 && x < size && y >= 0 && y < size ? y * size + x : -1;
}

/** A solved board: a random spanning tree, so every tile can be powered. */
export function solvedBoard(size, random = Math.random) {
  const tiles = new Array(size * size).fill(0);
  const visited = new Set([sourceIndex(size)]);
  const frontier = [];
  const grow = (from) => {
    for (const side of SIDES) {
      const to = neighbor(from, side, size);
      if (to >= 0 && !visited.has(to)) frontier.push({ from, to, side });
    }
  };
  grow(sourceIndex(size));
  while (frontier.length) {
    const [{ from, to, side }] = frontier.splice(Math.floor(random() * frontier.length), 1);
    if (visited.has(to)) continue;
    visited.add(to);
    tiles[from] |= side.bit;
    tiles[to] |= side.opposite;
    grow(to);
  }
  return tiles;
}

/** Indexes of the tiles connected to the source. */
export function powered(tiles, size) {
  const lit = new Set([sourceIndex(size)]);
  for (const index of lit) { // a Set also visits entries added during the loop
    for (const side of SIDES) {
      const next = neighbor(index, side, size);
      if (next >= 0 && tiles[index] & side.bit && tiles[next] & side.opposite) lit.add(next);
    }
  }
  return lit;
}

export const isSolved = (tiles, size) => powered(tiles, size).size === size * size;

/** A scrambled board that can be solved and is not solved already. */
export function newBoard(size, random = Math.random) {
  const solved = solvedBoard(size, random);
  let tiles;
  do {
    tiles = solved.map((mask) => {
      for (let turns = Math.floor(random() * 4); turns > 0; turns--) mask = rotate(mask);
      return mask;
    });
  } while (isSolved(tiles, size));
  return tiles;
}
