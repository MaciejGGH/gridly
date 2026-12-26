// The game list. Adding a game takes one import and one entry here.
import queens from './queens/index.js';
import circuit from './circuit/index.js';
import clues from './clues/index.js';
import nonograms from './nonograms/index.js';
import minesweeper from './minesweeper/index.js';
import sudoku from './sudoku/index.js';

export const games = [queens, circuit, clues, nonograms, minesweeper, sudoku];
