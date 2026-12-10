import { campaign, generateMaze } from "./levels.js";
import { LIMITS, begin, createProgram, createRuntime, step } from "./engine.js";

function fill(program, fn, commands) {
  commands.forEach((command, index) => {
    program[fn][index] = typeof command === "string"
      ? { condition: "ANY", command }
      : command;
  });
}

function play(level, program) {
  const runtime = createRuntime(level);
  if (!begin(runtime, program)) return runtime;
  let guard = 0;
  while (runtime.status === "RUNNING" && guard++ < 2000) step(runtime, program);
  return runtime;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const solutions = [
  () => {
    const program = createProgram();
    fill(program, "F1", ["MOVE", "MOVE", "MOVE", "MOVE", "MOVE", "CALL_F2"]);
    fill(program, "F2", ["TURN_RIGHT", "MOVE", "MOVE", "MOVE"]);
    return program;
  },
  () => {
    const program = createProgram();
    fill(program, "F1", ["MOVE", "MOVE", "MOVE", "TURN_RIGHT", "MOVE", "MOVE", "MOVE"]);
    return program;
  },
  () => {
    const program = createProgram();
    fill(program, "F1", [
      { condition: "RED", command: "TURN_RIGHT" },
      { condition: "ANY", command: "MOVE" },
      "CALL_F1",
    ]);
    return program;
  },
  () => {
    const program = createProgram();
    fill(program, "F1", ["MOVE", "MOVE", "MOVE", "PAINT_RED", { condition: "RED", command: "TURN_RIGHT" }, "MOVE", "MOVE"]);
    return program;
  },
  () => {
    const program = createProgram();
    fill(program, "F1", ["CALL_F2", "CALL_F2", "CALL_F2"]);
    fill(program, "F2", ["MOVE", "MOVE", "MOVE", "TURN_RIGHT"]);
    return program;
  },
  () => {
    const program = createProgram();
    fill(program, "F1", ["CALL_F2", "CALL_F2", "CALL_F2"]);
    fill(program, "F2", ["CALL_F3", "TURN_RIGHT"]);
    fill(program, "F3", ["MOVE", "MOVE"]);
    return program;
  },
  () => {
    const program = createProgram();
    fill(program, "F1", ["CALL_F2", "CALL_F2", "TURN_RIGHT", "CALL_F2", "MOVE"]);
    fill(program, "F2", ["MOVE", "MOVE"]);
    return program;
  },
  () => {
    const program = createProgram();
    fill(program, "F1", ["MOVE", "MOVE", "MOVE", "MOVE", "CALL_F2"]);
    fill(program, "F2", ["PAINT_RED", { condition: "RED", command: "TURN_RIGHT" }, "CALL_F3"]);
    fill(program, "F3", ["MOVE", "MOVE"]);
    return program;
  },
];

campaign.forEach((level, index) => {
  level.rows ||= [];
  assert(level.grid.length >= 1 && level.grid.every((row) => row.length === level.grid[0].length), `${level.id} не прямоугольный`);
  const runtime = play(level, solutions[index]());
  assert(runtime.status === "SUCCESS", `${level.id}: ${runtime.status} ${runtime.message} @ ${runtime.cursor.r},${runtime.cursor.c}`);
});

const skipLevel = campaign[2];
const skipProgram = createProgram();
fill(skipProgram, "F1", [{ condition: "RED", command: "MOVE" }, { condition: "ANY", command: "MOVE" }]);
const skipped = createRuntime(skipLevel);
begin(skipped, skipProgram);
step(skipped, skipProgram);
assert(skipped.skipped && skipped.steps === 1 && skipped.cursor.c === 1, "пропуск условия не сдвинул курсор");

const empty = createRuntime(campaign[0]);
assert(begin(empty, createProgram()) === false, "пустая F1 не стартует");

const depthProgram = createProgram();
fill(depthProgram, "F1", ["TURN_RIGHT", "TURN_RIGHT", "TURN_RIGHT", "TURN_RIGHT", "TURN_RIGHT", "CALL_F1"]);
const depthRuntime = play(campaign[3], depthProgram);
assert(depthRuntime.status === "ERROR" && depthRuntime.message.includes("лимит операций"), depthRuntime.message);

const recurse = createProgram();
fill(recurse, "F1", ["CALL_F1"]);
const recurseRuntime = play(campaign[3], recurse);
assert(recurseRuntime.status === "ERROR" && recurseRuntime.stack.length === LIMITS.depth, "лимит глубины");

const blocked = createProgram();
fill(blocked, "F1", ["TURN_LEFT", "MOVE"]);
const blockedRuntime = play(campaign[1], blocked);
assert(blockedRuntime.status === "ERROR" && blockedRuntime.message.startsWith("Путь заблокирован"), blockedRuntime.message);

const emptyCall = createProgram();
fill(emptyCall, "F1", ["CALL_F2", "MOVE"]);
const emptyRuntime = createRuntime(campaign[1]);
begin(emptyRuntime, emptyCall);
step(emptyRuntime, emptyCall);
assert(emptyRuntime.message.includes("пуста") && emptyRuntime.cursor.c === 1, emptyRuntime.message);
step(emptyRuntime, emptyCall);
assert(emptyRuntime.cursor.c === 2, "после пустой функции выполнение продолжилось");

for (let index = 0; index < 20; index += 1) {
  const maze = generateMaze(() => (index * 17 + 3) % 100 / 100);
  const queue = [[maze.start.r, maze.start.c]];
  const seen = new Set([`${maze.start.r},${maze.start.c}`]);
  let finish = false;
  while (queue.length) {
    const [r, c] = queue.shift();
    if (maze.grid[r][c].kind === "FINISH") finish = true;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
      const nr = r + dr;
      const nc = c + dc;
      const id = `${nr},${nc}`;
      if (!maze.grid[nr] || !maze.grid[nr][nc] || maze.grid[nr][nc].kind === "WALL" || seen.has(id)) return;
      seen.add(id);
      queue.push([nr, nc]);
    });
  }
  assert(finish, `случайный лабиринт ${index} без пути`);
}

console.log("selfcheck ok");
