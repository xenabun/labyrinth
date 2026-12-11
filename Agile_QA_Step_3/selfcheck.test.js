import assert from "node:assert/strict";
import { test } from "node:test";

test("сообщает об успехе после проверки кампании и 20 лабиринтов", async (t) => {
  const campaign = makeCampaign();
  const { run, createRuntime, generateMaze, log } = prepareSelfcheck(t, { campaign });

  await run();

  const checkedLevels = createRuntime.mock.calls
    .slice(0, campaign.length)
    .map(({ arguments: [level] }) => level.id);
  assert.deepEqual(checkedLevels, campaign.map((level) => level.id));
  assert.equal(generateMaze.mock.callCount(), 20);
  assert.deepEqual(log.mock.calls.map((call) => call.arguments), [["selfcheck ok"]]);
});

test("сообщает, если у учебного уровня строки разной длины", async (t) => {
  const campaign = makeCampaign();
  campaign[0].grid = [[{ kind: "PATH" }], [{ kind: "PATH" }, { kind: "FINISH" }]];
  const { run, createRuntime, log } = prepareSelfcheck(t, { campaign });

  await assert.rejects(run, /level-1 не прямоугольный/);

  assert.equal(createRuntime.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 0);
});

test("показывает номер уровня, если готовое решение доходит до ошибки", async (t) => {
  const { run, generateMaze, log } = prepareSelfcheck(t, { failedLevelId: "level-3" });

  await assert.rejects(run, /level-3: ERROR Тестовая ошибка/);

  assert.equal(generateMaze.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 0);
});

test("останавливается, если в случайном лабиринте финиш за стеной", async (t) => {
  const blockedMaze = {
    grid: [[{ kind: "PATH" }, { kind: "WALL" }, { kind: "FINISH" }]],
    start: { r: 0, c: 0 },
  };
  const { run, generateMaze, log } = prepareSelfcheck(t, { maze: blockedMaze });

  await assert.rejects(run, /случайный лабиринт 0 без пути/);

  assert.equal(generateMaze.mock.callCount(), 1);
  assert.equal(log.mock.callCount(), 0);
});

function makeRoute() {
  return {
    grid: [[{ kind: "PATH" }, { kind: "FINISH" }]],
    start: { r: 0, c: 0 },
  };
}

function makeCampaign() {
  return Array.from({ length: 8 }, (_, index) => ({
    id: `level-${index + 1}`,
    ...makeRoute(),
  }));
}

function prepareSelfcheck(t, { campaign = makeCampaign(), maze = makeRoute(), failedLevelId } = {}) {
  const engine = makeEngineStub(t, failedLevelId);
  const generateMaze = t.mock.fn(() => maze);
  const log = t.mock.method(console, "log", () => {});

  t.mock.module(new URL("./js/engine.js", import.meta.url), { namedExports: engine });
  t.mock.module(new URL("./js/levels.js", import.meta.url), { namedExports: { campaign, generateMaze } });

  // Скрипт выполняет проверки при импорте. Новый адрес запускает его заново для каждого теста.
  const selfcheckUrl = new URL("./js/selfcheck.js", import.meta.url);
  selfcheckUrl.searchParams.set("scenario", t.name);
  return { run: () => import(selfcheckUrl.href), createRuntime: engine.createRuntime, generateMaze, log };
}

// Подставляем готовые результаты движка, чтобы тестировать реакции selfcheck.js.
function makeEngineStub(t, failedLevelId) {
  const LIMITS = { depth: 100 };
  const createRuntime = t.mock.fn((level) => ({
    levelId: level.id,
    status: "IDLE",
    cursor: { r: 0, c: 1 },
  }));

  return {
    LIMITS,
    createRuntime,
    createProgram: () => ({ F1: [], F2: [], F3: [] }),
    begin(runtime, program) {
      if (program.F1.length === 0) return false;
      runtime.status = "RUNNING";
      return true;
    },
    step(runtime, program) {
      const { command, condition } = program.F1[0];
      if (command === "MOVE" && condition === "RED") {
        Object.assign(runtime, { skipped: true, steps: 1 });
        return;
      }
      if (command === "CALL_F1") {
        Object.assign(runtime, { status: "ERROR", stack: Array(LIMITS.depth) });
        return;
      }
      if (command === "TURN_RIGHT" && condition === "ANY") {
        Object.assign(runtime, { status: "ERROR", message: "Превышен лимит операций" });
        return;
      }
      if (command === "TURN_LEFT") {
        Object.assign(runtime, { status: "ERROR", message: "Путь заблокирован" });
        return;
      }
      if (command === "CALL_F2" && program.F2.length === 0) {
        if (runtime.message === "Функция пуста") runtime.cursor.c = 2;
        runtime.message = "Функция пуста";
        return;
      }
      if (runtime.levelId === failedLevelId) {
        Object.assign(runtime, { status: "ERROR", message: "Тестовая ошибка" });
        return;
      }
      runtime.status = "SUCCESS";
    },
  };
}
