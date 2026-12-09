import { terminalRows } from "herdr";

const BATCH = 32;
const wordClass = text => !text.trim() ? 0 : /[\p{L}\p{N}\p{M}_]/u.test(text) ? 1 : 2;

// Herdr omits the spacer cell after a wide grapheme. Map the remaining
// cells back to the terminal's column coordinates before selecting them.
function columns(row) {
  let col = 0;
  return (row?.cells ?? []).map(({ text, wide }) => {
    const cell = { col, type: wordClass(text) };
    col += wide ? 2 : 1;
    return cell;
  });
}

function cellIndex(cells, col) {
  const next = cells.findIndex(cell => cell.col > col);
  return next < 0 ? cells.length - 1 : Math.max(0, next - 1);
}

export class Grid {
  constructor(terminal, row) {
    this.terminal = terminal;
    this.load(Math.floor(row / BATCH) * BATCH);
  }

  load(from) {
    this.from = from;
    const grid = terminalRows(this.terminal, from, BATCH);
    this.total = grid?.total ?? 0;
    this.rows = grid?.rows ?? [];
  }

  row(row) {
    if (row < this.from || row >= this.from + BATCH) this.load(Math.floor(row / BATCH) * BATCH);
    return this.rows[row - this.from];
  }

  pos(row, col) {
    row = Math.min(Math.max(0, row), this.total - 1);
    const cells = columns(this.row(row));
    return { row, col: cells[cellIndex(cells, col)]?.col ?? 0 };
  }

  word(pos, motion) {
    const step = motion === "b" ? -1 : 1;
    let row = pos.row, data = this.row(row), cells = columns(data);
    let i = cellIndex(cells, pos.col);
    let previous = cells[i]?.type ?? 0;
    let last = pos;
    // Bound work for sparse scrollback; another keystroke picks up here.
    for (let n = 0; n < 8192; n++) {
      if (i + step >= 0 && i + step < cells.length) {
        i += step;
      } else {
        if (row + step < 0 || row + step >= this.total) return last;
        const wrapped = step > 0 ? data?.wrapped : this.row(row - 1)?.wrapped;
        if (!wrapped) {
          if (motion !== "w" && last !== pos && previous) return last;
          previous = 0;
        }
        row += step;
        data = this.row(row);
        cells = columns(data);
        i = step > 0 ? 0 : cells.length - 1;
      }
      const cell = cells[i] ?? { col: 0, type: 0 };
      if (motion === "w" && cell.type && cell.type !== previous) return { row, col: cell.col };
      if (motion !== "w" && last !== pos && previous && cell.type !== previous) return last;
      previous = cell.type;
      last = { row, col: cell.col };
    }
    return last;
  }
}

export function moveCursor(grid, at, motion, page, pageRows, goalCol) {
  if (page || motion === "j" || motion === "k") {
    const len = pageRows ?? grid.total;
    const delta = page ? Math.sign(page) * Math.max(1, Math.floor(Math.abs(page) * len)) : motion === "j" ? 1 : -1;
    return grid.pos(at.row + delta, goalCol);
  }
  if (motion === "g" || motion === "G") return grid.pos(motion === "g" ? 0 : grid.total - 1, 0);
  if (motion === "w" || motion === "b" || motion === "e") return grid.word(at, motion);
  const cells = columns(grid.row(at.row));
  if (motion === "h" || motion === "l") {
    const i = cellIndex(cells, at.col);
    return { row: at.row, col: cells[i + (motion === "h" ? -1 : 1)]?.col ?? at.col };
  }
  if (motion === "0" || motion === "home") return { row: at.row, col: 0 };
  if (motion === "^") return { row: at.row, col: cells.find(cell => cell.type)?.col ?? 0 };
  if (motion === "$" || motion === "end") {
    return { row: at.row, col: cells.findLast(cell => cell.type)?.col ?? 0 };
  }
  return at;
}
