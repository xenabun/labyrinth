// Запуск из корня проекта: node .\maze-engine-qa.mjs
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const enginePath = resolve(process.argv[2] ?? "js/engine.js");
const { begin, createProgram, createRuntime, step } = await import(pathToFileURL(enginePath));

const start = { kind: "START", color: null };
const path = { kind: "PATH", color: null };
const finish = { kind: "FINISH", color: null };
const wall = { kind: "WALL", color: null };

function prepare(functions, cells = [start, path, finish]) {
  const runtime = createRuntime({
    grid: [cells],
    start: { r: 0, c: 0, dir: "RIGHT" },
  });
  const program = createProgram();
  for (const [name, instructions] of Object.entries(functions)) {
    instructions.forEach((instruction, index) => {
      program[name][index] = typeof instruction === "string"
        ? { command: instruction, condition: "ANY" }
        : instruction;
    });
  }
  return { runtime, program, started: begin(runtime, program) };
}

function run({ runtime, program }) {
  for (let turn = 0; turn < 600 && runtime.status === "RUNNING"; turn++) {
    step(runtime, program);
  }
  assert.notEqual(runtime.status, "RUNNING", "Программа не завершилась");
  return runtime;
}

const summary = { PASS: 0, FAIL: 0, OBSERVED: 0 };

function check(id, name, scenario, expectedStatus = "PASS") {
  try {
    const result = scenario();
    summary[expectedStatus]++;
    console.log(JSON.stringify({ id, name, status: expectedStatus, result }));
  } catch (error) {
    summary.FAIL++;
    console.log(JSON.stringify({ id, name, status: "FAIL", result: error.message }));
  }
}

check("E01", "Пустая основная функция", () => {
  const { runtime, started } = prepare({ F2: ["MOVE_FORWARD"] });
  assert.equal(started, false);
  assert.equal(runtime.status, "IDLE");
  assert.equal(runtime.steps, 0);
});

check("E02", "Движение, повороты и пустые места", () => {
  const { runtime, program } = prepare({ F1: [null, "TURN_LEFT", "TURN_RIGHT", null, "MOVE_FORWARD"] });
  step(runtime, program);
  assert.deepEqual(runtime.cursor, { r: 0, c: 0, dir: "UP" });
  step(runtime, program);
  assert.deepEqual(runtime.cursor, { r: 0, c: 0, dir: "RIGHT" });
  step(runtime, program);
  assert.deepEqual(runtime.cursor, { r: 0, c: 1, dir: "RIGHT" });
  assert.equal(runtime.steps, 3);
});

check("E03", "Покраска и условие по цвету", () => {
  const { runtime, program } = prepare({
    F1: [
      "PAINT_RED",
      { command: "MOVE_FORWARD", condition: "BLUE" },
      { command: "MOVE_FORWARD", condition: "RED" },
    ],
  });
  step(runtime, program);
  assert.equal(runtime.grid[0][0].color, "RED");
  step(runtime, program);
  assert.equal(runtime.skipped, true);
  assert.equal(runtime.cursor.c, 0);
  step(runtime, program);
  assert.equal(runtime.skipped, false);
  assert.equal(runtime.cursor.c, 1);
});

check("E04", "Стена и край поля", () => {
  for (const [cells, message] of [
    [[start, wall], /стеной/],
    [[start], /за границей поля/],
  ]) {
    const runtime = run(prepare({ F1: ["MOVE_FORWARD", "PAINT_RED"] }, cells));
    assert.equal(runtime.status, "ERROR");
    assert.equal(runtime.cursor.c, 0);
    assert.equal(runtime.grid[0][0].color, null);
    assert.equal(runtime.shake, true);
    assert.deepEqual(runtime.errorSlot, { fn: "F1", index: 0 });
    assert.match(runtime.message, message);
  }
});

check("E05", "Вложенный вызов пустой функции и возврат", () => {
  const runtime = run(prepare({
    F1: ["CALL_F2", "MOVE_FORWARD"],
    F2: ["CALL_F3", "PAINT_RED"],
  }));
  assert.deepEqual(runtime.done, ["F1:0", "F2:0", "F2:1", "F1:1"]);
  assert.equal(runtime.grid[0][0].color, "RED");
  assert.equal(runtime.cursor.c, 1);
  assert.equal(runtime.status, "DONE");
});

check("E06", "Ограничение повторных вызовов", () => {
  const runtime = run(prepare({ F1: ["CALL_F1"] }));
  assert.equal(runtime.status, "ERROR");
  assert.equal(runtime.stack.length, 100);
  assert.match(runtime.message, /лимит вызовов/);
  return runtime.message;
});

check("E07", "Предупреждение и ограничение числа операций", () => {
  const { runtime, program } = prepare({ F1: [...Array(5).fill("TURN_RIGHT"), "CALL_F1"] });
  for (let index = 0; index < 399; index++) step(runtime, program);
  assert.equal(runtime.warning, "");
  step(runtime, program);
  assert.match(runtime.warning, /зациклилась/);
  const result = run({ runtime, program });
  assert.equal(result.status, "ERROR");
  assert.equal(result.steps, 500);
  assert.match(result.message, /лимит операций/);
  return result.steps;
});

check("E08", "Финиш сразу завершает выполнение", () => {
  const runtime = run(prepare({
    F1: ["CALL_F2", "TURN_LEFT"],
    F2: ["MOVE_FORWARD", "PAINT_RED"],
  }, [start, finish]));
  assert.equal(runtime.status, "SUCCESS");
  assert.equal(runtime.steps, 2);
  assert.equal(runtime.grid[0][1].color, null);
  assert.equal(runtime.cursor.dir, "RIGHT");
});

check("E09", "Покраска сохраняет роль старта и финиша", () => {
  for (const cell of [start, finish]) {
    const { runtime, program } = prepare({ F1: ["PAINT_GREEN"] }, [cell]);
    step(runtime, program);
    assert.deepEqual(runtime.grid[0][0], { kind: cell.kind, color: "GREEN" });
  }
});

check("E10", "Завершение без победы", () => {
  const test = prepare({ F1: ["TURN_LEFT"] });
  const runtime = run(test);
  assert.equal(runtime.status, "DONE");
  assert.match(runtime.message, /финиш не достигнут/);
  step(runtime, test.program);
  assert.deepEqual(runtime.cursor, { r: 0, c: 0, dir: "UP" });
});

check("E11", "Новый запуск начинается с исходного поля", () => {
  const cells = [start, path, finish];
  const previous = run(prepare({ F1: ["PAINT_RED", "MOVE_FORWARD"] }, cells));
  assert.equal(previous.grid[0][0].color, "RED");
  assert.equal(previous.cursor.c, 1);
  const { runtime: fresh } = prepare({}, cells);
  assert.equal(fresh.grid[0][0].color, null);
  assert.deepEqual(fresh.cursor, { r: 0, c: 0, dir: "RIGHT" });
});

check("E12", "Неизвестная команда", () => {
  const runtime = run(prepare({ F1: ["TYPO"] }));
  return { cell: runtime.cursor.c + 1, steps: runtime.steps, status: runtime.status };
}, "OBSERVED");

console.log(JSON.stringify(summary));
if (summary.FAIL > 0) process.exitCode = 1;
