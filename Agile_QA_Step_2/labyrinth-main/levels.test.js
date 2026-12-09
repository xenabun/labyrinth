import assert from "node:assert/strict";
import { test } from "node:test";
import { generateMaze, makeLevel } from "./js/levels.js";

const DIRECTIONS = {
  UP: [-1, 0],
  RIGHT: [0, 1],
  DOWN: [1, 0],
  LEFT: [0, -1],
};

test("makeLevel преобразует схему в клетки и находит старт по S", () => {
  const level = makeLevel({
    rows: ["#.S", "RGB", "F.."],
    start: { r: 0, c: 1, dir: "LEFT" },
  });

  assert.deepEqual(level.grid, [
    [{ kind: "WALL", color: null }, { kind: "PATH", color: null }, { kind: "PATH", color: null }],
    [{ kind: "PATH", color: "RED" }, { kind: "PATH", color: "GREEN" }, { kind: "PATH", color: "BLUE" }],
    [{ kind: "FINISH", color: null }, { kind: "PATH", color: null }, { kind: "PATH", color: null }],
  ]);
  assert.deepEqual(level.start, { r: 0, c: 2, dir: "LEFT" });
});

test("makeLevel берёт старт из настроек, если на схеме нет S", () => {
  const start = { r: 0, c: 1, dir: "RIGHT" };
  const level = makeLevel({ rows: ["#.F"], start });

  assert.deepEqual(level.start, start);
});

test("generateMaze создаёт поле 8×8 и направляет стрелку в проход", () => {
  const { grid, start } = generateMaze(() => 0);

  assert.equal(grid.length, 8);
  for (const row of grid) {
    assert.equal(row.length, 8);
  }
  assert.deepEqual([start.r, start.c], [1, 1]);
  assert.equal(grid[start.r][start.c].kind, "PATH");

  const direction = DIRECTIONS[start.dir];
  assert.ok(direction, "Стартовое направление должно быть одним из четырёх");
  const [rowOffset, columnOffset] = direction;
  const nextCell = grid[start.r + rowOffset]?.[start.c + columnOffset];
  assert.ok(nextCell && nextCell.kind !== "WALL", "Перед стрелкой должна быть доступная клетка");
});

test("generateMaze ставит один финиш на максимальном расстоянии от старта", () => {
  const { grid, start } = generateMaze(() => 0.99);
  const finishCells = [];
  for (const [row, cells] of grid.entries()) {
    for (const [column, cell] of cells.entries()) {
      if (cell.kind === "FINISH") finishCells.push([row, column]);
    }
  }

  assert.equal(finishCells.length, 1);
  const [[finishRow, finishColumn]] = finishCells;
  const distances = distancesFromStart(grid, start);
  const finishDistance = distances[finishRow][finishColumn];
  assert.ok(finishDistance > 0, "От старта до финиша должен быть путь");
  assert.equal(finishDistance, Math.max(...distances.flat()));
});

test("generateMaze окрашивает три разные клетки дорожки", () => {
  const { grid } = generateMaze(() => 0.5);
  const coloredCells = grid.flat().filter((cell) => cell.color !== null);

  assert.deepEqual(coloredCells.map((cell) => cell.color).sort(), ["BLUE", "GREEN", "RED"]);
  for (const cell of coloredCells) {
    assert.equal(cell.kind, "PATH");
  }
});

// Считаем минимальное число шагов от старта. Клетки со значением -1 недостижимы.
function distancesFromStart(grid, start) {
  const distances = grid.map((row) => row.map(() => -1));
  const queue = [[start.r, start.c]];
  distances[start.r][start.c] = 0;

  for (let index = 0; index < queue.length; index += 1) {
    const [row, column] = queue[index];
    for (const [rowOffset, columnOffset] of Object.values(DIRECTIONS)) {
      const nextRow = row + rowOffset;
      const nextColumn = column + columnOffset;
      const cell = grid[nextRow]?.[nextColumn];
      if (!cell || cell.kind === "WALL" || distances[nextRow][nextColumn] !== -1) continue;

      distances[nextRow][nextColumn] = distances[row][column] + 1;
      queue.push([nextRow, nextColumn]);
    }
  }
  return distances;
}
